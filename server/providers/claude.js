/**
 * Claude provider — Anthropic Messages API
 * Model: claude-sonnet-4-6 (best quality for financial reasoning + vision)
 * Docs: https://docs.anthropic.com/en/api/messages
 */

const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages'
const MODEL         = 'claude-sonnet-4-6'

export async function callClaude({ systemPrompt, userMessage, imageBase64 }) {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey || apiKey.startsWith('sk-ant-REPLACE')) {
    throw Object.assign(new Error('Anthropic API key not configured'), { status: 503 })
  }

  const content = []

  if (imageBase64) {
    content.push({
      type:   'image',
      source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 },
    })
  }

  content.push({ type: 'text', text: userMessage })

  const body = {
    model:      MODEL,
    max_tokens: 1024,
    system:     systemPrompt,
    messages:   [{ role: 'user', content }],
  }

  const res = await fetch(ANTHROPIC_API, {
    method:  'POST',
    headers: {
      'x-api-key':         apiKey,
      'anthropic-version': '2023-06-01',
      'content-type':      'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw Object.assign(
      new Error(`Anthropic API error ${res.status}: ${text.slice(0, 200)}`),
      { status: res.status === 429 ? 429 : 502 }
    )
  }

  const data = await res.json()
  const raw  = data.content?.[0]?.text
  if (!raw) throw new Error('Empty response from Claude')

  return parseAIResponse(raw)
}

export async function isClaudeAvailable() {
  const key = process.env.ANTHROPIC_API_KEY
  return !!(key && !key.startsWith('sk-ant-REPLACE'))
}

function parseAIResponse(text) {
  // Claude returns JSON inside a markdown code block sometimes
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
  const jsonStr = match ? match[1] : text.trim()
  try {
    return JSON.parse(jsonStr)
  } catch {
    // If JSON parse fails, return a safe fallback with the raw text
    return {
      scene: { type: 'UNKNOWN', description: 'Analysis complete', confidence: 0.5 },
      risk:  { level: 'LOW', reason: 'Unable to parse structured response' },
      overlayHints: [],
      recommendedActions: [],
      voiceResponse: text.slice(0, 300),
      insight: '',
    }
  }
}
