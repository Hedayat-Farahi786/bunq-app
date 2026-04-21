import { Router } from 'express'
import { dispatchAI, getProviderStatus } from '../providers/index.js'

export const aiRouter = Router()

/**
 * POST /api/ai/analyse
 * Body: { provider?, userMessage, imageBase64?, financialContext? }
 * Returns structured Aether AI response
 */
aiRouter.post('/analyse', async (req, res, next) => {
  try {
    const { provider, userMessage, imageBase64, financialContext } = req.body

    if (!userMessage && !imageBase64) {
      return res.status(400).json({ error: 'Either userMessage or imageBase64 is required' })
    }

    // Build a rich user message including financial context
    const enrichedMessage = buildEnrichedMessage(userMessage, financialContext)

    const result = await dispatchAI({
      provider:     provider || undefined,
      userMessage:  enrichedMessage,
      imageBase64:  imageBase64 || null,
    })

    res.json({ ok: true, provider: provider || process.env.DEFAULT_AI_PROVIDER || 'claude', result })
  } catch (err) {
    next(err)
  }
})

/**
 * GET /api/ai/providers
 * Returns status of all configured AI providers
 */
aiRouter.get('/providers', async (req, res, next) => {
  try {
    const status = await getProviderStatus()
    res.json(status)
  } catch (err) {
    next(err)
  }
})

/**
 * POST /api/ai/transcribe
 * Placeholder for Whisper-based voice transcription.
 * Currently returns the text from the frontend Web Speech API.
 * Replace with: OpenAI Whisper, Deepgram, or AssemblyAI.
 */
aiRouter.post('/transcribe', async (req, res) => {
  // The frontend uses Web Speech API directly for now.
  // This endpoint is here for when you want server-side transcription.
  res.json({ ok: true, text: req.body.text || '', source: 'passthrough' })
})

// ── Helpers ───────────────────────────────────────────────────

function buildEnrichedMessage(voiceText, ctx) {
  if (!ctx) return voiceText || 'Analyse the current scene.'

  const lines = []

  if (voiceText) {
    const tone = ctx.emotionalTone || 'neutral'
    lines.push(`User said (emotional tone: ${tone}): "${voiceText}"`)
  } else {
    lines.push('No voice input — analyse the camera scene.')
  }

  lines.push('')
  lines.push('=== USER FINANCIAL CONTEXT ===')

  if (ctx.user?.name)    lines.push(`User: ${ctx.user.name}`)
  if (ctx.totalBalance != null) lines.push(`Total balance: €${Number(ctx.totalBalance).toFixed(2)}`)
  if (ctx.cardBlocked)   lines.push('Card status: BLOCKED')

  if (ctx.accounts?.length) {
    lines.push('Accounts:')
    ctx.accounts.forEach(a => lines.push(`  - ${a.label}: €${Number(a.balance).toFixed(2)}`))
  }

  if (ctx.goals?.length) {
    lines.push('Savings goals:')
    ctx.goals.forEach(g =>
      lines.push(`  - ${g.name}: €${g.current}/${g.target} (${Math.round(g.current/g.target*100)}%)`)
    )
  }

  if (ctx.spendingPatterns?.weekly) {
    const w = ctx.spendingPatterns.weekly
    lines.push(`Weekly spending: €${w.current} (avg €${w.avg}, trend ${w.trend > 0 ? '+' : ''}${w.trend}%)`)
  }

  if (ctx.spendingPatterns?.categories?.length) {
    const top3 = ctx.spendingPatterns.categories.slice(0, 3)
    lines.push(`Top categories: ${top3.map(c => `${c.name} €${c.amount}`).join(', ')}`)
  }

  lines.push('=== END CONTEXT ===')

  return lines.join('\n')
}
