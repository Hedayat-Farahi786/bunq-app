/**
 * Gemini provider — Google Generative Language API
 * Model: gemini-2.0-flash-lite  (cheapest Gemini model with vision support)
 * Docs: https://ai.google.dev/api/generate-content
 *
 * Pricing (as of 2025): ~$0.075 per 1M input tokens (very cheap)
 */

const GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta/models'
const MODEL      = 'gemini-2.0-flash-lite'

export async function callGemini({ systemPrompt, userMessage, imageBase64 }) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey || apiKey.startsWith('AIza_REPLACE')) {
    throw Object.assign(new Error('Gemini API key not configured'), { status: 503 })
  }

  const parts = []

  if (imageBase64) {
    parts.push({
      inlineData: { mimeType: 'image/jpeg', data: imageBase64 },
    })
  }

  parts.push({ text: userMessage })

  const body = {
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      maxOutputTokens: 1024,
      temperature:     0.4,
      responseMimeType: 'application/json',
    },
  }

  const url = `${GEMINI_API}/${MODEL}:generateContent?key=${apiKey}`

  const res = await fetch(url, {
    method:  'POST',
    headers: { 'content-type': 'application/json' },
    body:    JSON.stringify(body),
    signal:  AbortSignal.timeout(30_000),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw Object.assign(
      new Error(`Gemini API error ${res.status}: ${text.slice(0, 200)}`),
      { status: res.status === 429 ? 429 : 502 }
    )
  }

  const data    = await res.json()
  const raw     = data.candidates?.[0]?.content?.parts?.[0]?.text
  if (!raw) throw new Error('Empty response from Gemini')

  return parseGeminiResponse(raw)
}

export async function isGeminiAvailable() {
  const key = process.env.GEMINI_API_KEY
  return !!(key && !key.startsWith('AIza_REPLACE'))
}

function parseGeminiResponse(text) {
  // Gemini with responseMimeType=application/json returns raw JSON
  // but occasionally wraps in markdown — handle both
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
  const jsonStr = match ? match[1] : text.trim()
  try {
    return JSON.parse(jsonStr)
  } catch {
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
