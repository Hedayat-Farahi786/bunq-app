/**
 * bunq API Proxy
 *
 * All bunq calls go through this proxy so the API key never reaches the browser.
 * Replace the mock handlers with real fetch calls to BUNQ_API_BASE.
 *
 * Docs: https://doc.bunq.com/
 */

import { Router } from 'express'

export const bunqRouter = Router()

const BASE  = process.env.BUNQ_API_BASE || 'https://public-api.sandbox.bunq.com/v1'
const TOKEN = process.env.BUNQ_API_KEY  || ''

function bunqHeaders(userToken) {
  return {
    'Content-Type':              'application/json',
    'Authorization':             `Bearer ${userToken || TOKEN}`,
    'X-Bunq-Client-Request-Id':  crypto.randomUUID(),
    'X-Bunq-Geolocation':        '0 0 0 0 NL',
    'X-Bunq-Language':           'en_US',
    'X-Bunq-Region':             'en_US',
  }
}

async function bunqProxy(method, path, body, userToken) {
  const isMocked = !TOKEN || TOKEN === 'REPLACE_WITH_YOUR_BUNQ_KEY'
  if (isMocked) {
    // Simulated network latency
    await new Promise(r => setTimeout(r, 300 + Math.random() * 200))
    return {
      Response: [{ Id: { id: Math.floor(Math.random() * 100000) } }],
      _mock: true,
    }
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: bunqHeaders(userToken),
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw Object.assign(new Error(`bunq API ${res.status}: ${text.slice(0, 200)}`), { status: 502 })
  }

  return res.json()
}

// ── Accounts ──────────────────────────────────────────────────
bunqRouter.get('/accounts/:userId', async (req, res, next) => {
  try {
    const data = await bunqProxy('GET', `/user/${req.params.userId}/monetary-account`, null, req.headers['x-bunq-token'])
    res.json(data)
  } catch (err) { next(err) }
})

// ── Cards ─────────────────────────────────────────────────────
bunqRouter.put('/cards/:userId/:cardId/block', async (req, res, next) => {
  try {
    const data = await bunqProxy('PUT', `/user/${req.params.userId}/card/${req.params.cardId}`,
      { status: 'BLOCKED' }, req.headers['x-bunq-token'])
    res.json(data)
  } catch (err) { next(err) }
})

bunqRouter.put('/cards/:userId/:cardId/unblock', async (req, res, next) => {
  try {
    const data = await bunqProxy('PUT', `/user/${req.params.userId}/card/${req.params.cardId}`,
      { status: 'ACTIVE' }, req.headers['x-bunq-token'])
    res.json(data)
  } catch (err) { next(err) }
})

// ── Payments ──────────────────────────────────────────────────
bunqRouter.post('/payments/:userId/:accountId/transfer', async (req, res, next) => {
  try {
    const { toIban, amount, description } = req.body
    const data = await bunqProxy(
      'POST',
      `/user/${req.params.userId}/monetary-account/${req.params.accountId}/payment`,
      {
        amount:               { value: Number(amount).toFixed(2), currency: 'EUR' },
        counterparty_alias:   { type: 'IBAN', value: toIban },
        description:          description || 'Aether Transfer',
      },
      req.headers['x-bunq-token']
    )
    res.json(data)
  } catch (err) { next(err) }
})

// ── Payment requests (split) ───────────────────────────────────
bunqRouter.post('/requests/:userId/:accountId/send', async (req, res, next) => {
  try {
    const { contactAlias, amount, description } = req.body
    const data = await bunqProxy(
      'POST',
      `/user/${req.params.userId}/monetary-account/${req.params.accountId}/request-inquiry`,
      {
        amount_inquired:    { value: Number(amount).toFixed(2), currency: 'EUR' },
        counterparty_alias: { type: 'EMAIL', value: contactAlias },
        description:        description || 'Aether Split',
        allow_bunqme:       true,
      },
      req.headers['x-bunq-token']
    )
    res.json(data)
  } catch (err) { next(err) }
})

// ── Transactions ──────────────────────────────────────────────
bunqRouter.get('/transactions/:userId/:accountId', async (req, res, next) => {
  try {
    const count = req.query.count || 50
    const data  = await bunqProxy('GET',
      `/user/${req.params.userId}/monetary-account/${req.params.accountId}/payment?count=${count}`,
      null, req.headers['x-bunq-token'])
    res.json(data)
  } catch (err) { next(err) }
})

// ── OAuth token exchange (called after redirect) ──────────────
bunqRouter.post('/oauth/token', async (req, res, next) => {
  try {
    const { code, redirectUri } = req.body
    if (!code) return res.status(400).json({ error: 'code is required' })

    const params = new URLSearchParams({
      grant_type:    'authorization_code',
      code,
      redirect_uri:  redirectUri || process.env.BUNQ_REDIRECT_URI,
      client_id:     process.env.BUNQ_OAUTH_CLIENT_ID,
      client_secret: process.env.BUNQ_OAUTH_CLIENT_SECRET,
    })

    const tokenRes = await fetch('https://api.oauth.bunq.com/v1/token', {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:    params.toString(),
      signal:  AbortSignal.timeout(10_000),
    })

    const data = await tokenRes.json()
    if (!tokenRes.ok) return res.status(502).json({ error: 'bunq OAuth failed', detail: data })

    // Only send the access_token, never the client_secret
    res.json({ access_token: data.access_token, token_type: data.token_type })
  } catch (err) { next(err) }
})
