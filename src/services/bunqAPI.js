/**
 * bunq API Service Layer
 *
 * All methods are ready to swap with real bunq OAuth API calls.
 * Replace BASE_URL and attach Authorization: Bearer <token> headers.
 *
 * bunq API Docs: https://doc.bunq.com/
 * OAuth flow: https://doc.bunq.com/#/oauth
 */

const BASE_URL = 'https://public-api.sandbox.bunq.com/v1'
const MOCK_DELAY = () => new Promise(r => setTimeout(r, 400 + Math.random() * 300))

// Replace with real OAuth token after bunq login
let accessToken = 'BUNQ_ACCESS_TOKEN_PLACEHOLDER'

async function apiCall(method, path, body = null) {
  await MOCK_DELAY()

  // Real implementation:
  // const res = await fetch(`${BASE_URL}${path}`, {
  //   method,
  //   headers: {
  //     'Content-Type': 'application/json',
  //     'Authorization': `Bearer ${accessToken}`,
  //     'X-Bunq-Client-Request-Id': crypto.randomUUID(),
  //     'X-Bunq-Geolocation': '0 0 0 0 NL',
  //     'X-Bunq-Language': 'en_US',
  //     'X-Bunq-Region': 'en_US',
  //   },
  //   ...(body ? { body: JSON.stringify(body) } : {})
  // })
  // if (!res.ok) throw new Error(`bunq API error: ${res.status}`)
  // return res.json()

  console.log(`[bunq API] ${method} ${path}`, body || '')
  return { Response: [{ Id: { id: Math.floor(Math.random() * 100000) } }] }
}

export const bunqAPI = {
  setAccessToken: (token) => { accessToken = token },

  // --- Accounts ---
  getAccounts: (userId) =>
    apiCall('GET', `/user/${userId}/monetary-account`),

  getAccountBalance: (userId, accountId) =>
    apiCall('GET', `/user/${userId}/monetary-account/${accountId}`),

  // --- Cards ---
  getCards: (userId) =>
    apiCall('GET', `/user/${userId}/card`),

  blockCard: (userId, cardId) =>
    apiCall('PUT', `/user/${userId}/card/${cardId}`, { status: 'BLOCKED' }),

  unblockCard: (userId, cardId) =>
    apiCall('PUT', `/user/${userId}/card/${cardId}`, { status: 'ACTIVE' }),

  // --- Payments & Transfers ---
  transfer: async (fromAccountId, toAccountId, amount, description = 'Aether Transfer') => {
    return apiCall('POST', `/user/me/monetary-account/${fromAccountId}/payment`, {
      amount: { value: amount.toFixed(2), currency: 'EUR' },
      counterparty_alias: { type: 'IBAN', value: toAccountId },
      description,
    })
  },

  // --- Payment Requests (Split bills) ---
  sendPaymentRequest: (userId, accountId, contactAlias, amount, description) =>
    apiCall('POST', `/user/${userId}/monetary-account/${accountId}/request-inquiry`, {
      amount_inquired: { value: amount.toFixed(2), currency: 'EUR' },
      counterparty_alias: { type: 'EMAIL', value: contactAlias },
      description,
      allow_bunqme: true,
    }),

  sendBulkPaymentRequest: async (userId, accountId, contacts, amounts, description) => {
    const requests = contacts.map((contact, i) =>
      bunqAPI.sendPaymentRequest(userId, accountId, contact.alias, amounts[i], description)
    )
    return Promise.all(requests)
  },

  // --- Spending Limits ---
  setSpendingLimit: (userId, cardId, limitAmount, period) =>
    apiCall('POST', `/user/${userId}/card/${cardId}/limit`, {
      daily_limit: { value: limitAmount.toFixed(2), currency: 'EUR' },
    }),

  // --- Transactions ---
  getTransactions: (userId, accountId, count = 50) =>
    apiCall('GET', `/user/${userId}/monetary-account/${accountId}/payment?count=${count}`),

  // --- Savings Goals (bunq Savings Jar) ---
  createSavingsGoal: (userId, accountId, goalAmount, goalName) =>
    apiCall('POST', `/user/${userId}/monetary-account`, {
      currency: 'EUR',
      description: goalName,
      savings_goal: { value: goalAmount.toFixed(2), currency: 'EUR' },
      account_type: 'SAVINGS',
    }),

  // --- Notifications (bunq Connect) ---
  createNotificationFilter: (userId) =>
    apiCall('POST', `/user/${userId}/notification-filter-push`, {
      notification_filters: [
        { notification_delivery_method: 'PUSH', notification_target: 'BUNQ_CONNECT', category: 'PAYMENT' },
        { notification_delivery_method: 'PUSH', notification_target: 'BUNQ_CONNECT', category: 'REQUEST' },
      ]
    }),

  // --- OAuth ---
  getOAuthUrl: (clientId, redirectUri) =>
    `https://oauth.bunq.com/auth?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${crypto.randomUUID()}`,

  exchangeCode: (code, clientId, clientSecret, redirectUri) =>
    fetch('https://api.oauth.bunq.com/v1/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri }),
    }).then(r => r.json()),
}
