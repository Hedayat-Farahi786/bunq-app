/**
 * AI Provider Registry
 * Selects and routes to the correct AI backend based on:
 *  1. Explicit `provider` field in request body
 *  2. DEFAULT_AI_PROVIDER env var
 *  3. Auto-detection: first available provider
 */

import { callClaude,  isClaudeAvailable  } from './claude.js'
import { callGemini,  isGeminiAvailable  } from './gemini.js'
import { callOllama,  isOllamaAvailable, getOllamaModels } from './ollama.js'
import { SYSTEM_PROMPT } from '../prompts/financial.js'

export const PROVIDERS = {
  claude: { call: callClaude, check: isClaudeAvailable, label: 'Claude (Anthropic)' },
  gemini: { call: callGemini, check: isGeminiAvailable, label: 'Gemini Flash (Google)' },
  ollama: { call: callOllama, check: isOllamaAvailable, label: 'Ollama (Local)' },
}

/**
 * Main dispatch function.
 * @param {object} params
 * @param {string} [params.provider] - 'claude' | 'gemini' | 'ollama' | 'auto'
 * @param {string} params.userMessage
 * @param {string|null} [params.imageBase64]
 * @returns {Promise<object>} Structured AI response
 */
export async function dispatchAI({ provider, userMessage, imageBase64 }) {
  const requested = provider || process.env.DEFAULT_AI_PROVIDER || 'claude'

  if (requested === 'auto') {
    return autoDispatch({ userMessage, imageBase64 })
  }

  const p = PROVIDERS[requested]
  if (!p) {
    throw Object.assign(new Error(`Unknown provider: ${requested}`), { status: 400 })
  }

  return p.call({ systemPrompt: SYSTEM_PROMPT, userMessage, imageBase64: imageBase64 || null })
}

async function autoDispatch(params) {
  const order = ['claude', 'gemini', 'ollama']
  for (const name of order) {
    const available = await PROVIDERS[name].check()
    if (available) {
      return PROVIDERS[name].call({
        systemPrompt: SYSTEM_PROMPT,
        ...params,
        imageBase64: params.imageBase64 || null,
      })
    }
  }
  // All providers unavailable — return mock so the app still demos
  return getMockResponse(params.userMessage)
}

export async function getProviderStatus() {
  const [claudeOk, geminiOk, ollamaOk] = await Promise.all([
    isClaudeAvailable(),
    isGeminiAvailable(),
    isOllamaAvailable(),
  ])

  const ollamaModels = ollamaOk ? await getOllamaModels() : []

  return {
    claude: {
      available:   claudeOk,
      label:       'Claude (Anthropic)',
      model:       'claude-sonnet-4-6',
      configured:  !!(process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY.startsWith('sk-ant-REPLACE')),
    },
    gemini: {
      available:   geminiOk,
      label:       'Gemini Flash (Google)',
      model:       'gemini-2.0-flash-lite',
      configured:  !!(process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.startsWith('AIza_REPLACE')),
    },
    ollama: {
      available:   ollamaOk,
      label:       'Ollama (Local)',
      model:       process.env.OLLAMA_MODEL || 'llama3.2',
      url:         process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      models:      ollamaModels,
      configured:  true, // no key needed
    },
    default: process.env.DEFAULT_AI_PROVIDER || 'claude',
  }
}

// Fallback mock when no provider is configured (allows demo without any keys)
function getMockResponse(userMessage = '') {
  const lower = userMessage.toLowerCase()
  if (lower.includes('receipt') || lower.includes('split')) {
    return {
      scene: { type: 'RECEIPT', description: 'Receipt detected — €127.40 for 4 people', confidence: 0.9 },
      risk: { level: 'LOW', reason: 'Normal dining — splitting is smart' },
      overlayHints: [
        { label: 'Total', value: '€127.40', type: 'info', x: 50, y: 30 },
        { label: 'Per person', value: '€31.85', type: 'protect', x: 50, y: 55 },
      ],
      recommendedActions: [{ type: 'PAYMENT_REQUEST', label: 'Split €127.40 (4 people)', urgency: 'MEDIUM', params: { amount: 127.40, perPerson: 31.85, description: 'Dinner split' } }],
      voiceResponse: 'Demo mode: I see a receipt for €127.40. That\'s €31.85 per person. Connect an AI provider to get real analysis.',
      insight: 'Add your API key in Settings to enable real AI analysis.',
    }
  }
  if (lower.includes('shop') || lower.includes('buy') || lower.includes('expensive')) {
    return {
      scene: { type: 'SHOPPING', description: 'Shopping scenario detected', confidence: 0.8 },
      risk: { level: 'HIGH', reason: 'Demo: potential impulse purchase detected' },
      overlayHints: [
        { label: 'Budget alert', value: '+34%', type: 'warning', x: 35, y: 30 },
        { label: 'Goal impact', value: '-9 days', type: 'warning', x: 65, y: 45 },
      ],
      recommendedActions: [
        { type: 'BLOCK_CARD', label: 'Block card temporarily', urgency: 'HIGH', params: { accountId: 'acc_001' } },
        { type: 'SAVINGS_BOOST', label: 'Move €47 to Japan fund', urgency: 'MEDIUM', params: { fromAccount: 'acc_001', toAccount: 'acc_004', amount: 47, goalId: 'goal_001', goalLabel: 'Trip to Japan' } },
      ],
      voiceResponse: 'Demo mode: High-risk shopping detected. Connect an AI provider for real financial intelligence.',
      insight: 'Add your API key in Settings to enable real AI analysis.',
    }
  }
  return {
    scene: { type: 'UNKNOWN', description: 'Demo mode — no AI provider connected', confidence: 0.1 },
    risk: { level: 'LOW', reason: 'No analysis performed' },
    overlayHints: [{ label: 'Demo mode', value: 'Add API key', type: 'info', x: 50, y: 20 }],
    recommendedActions: [],
    voiceResponse: 'I\'m running in demo mode. Go to Settings and add your Anthropic, Gemini, or start Ollama to enable real AI.',
    insight: 'Connect an AI provider in Settings to unlock full Aether intelligence.',
  }
}
