import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Mic, MicOff, Square, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'

const SR = typeof window !== 'undefined'
  ? (window.SpeechRecognition || window.webkitSpeechRecognition)
  : null

// Auto-submit if the user has spoken AND then been silent for this long.
const SILENCE_MS = 1800

const buildTranscript = (results) => (
  Array.from(results || [])
    .map(result => result?.[0]?.transcript?.trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
)

const permissionError = (err) => {
  const name = err?.name || ''
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'No microphone detected.'
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Microphone permission denied — enable it in your browser settings.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Microphone is busy in another app.'
  }
  return 'Could not open the microphone.'
}

const recognitionError = (error) => {
  if (error === 'not-allowed' || error === 'service-not-allowed') return 'Microphone permission denied.'
  if (error === 'audio-capture') return 'No microphone detected.'
  if (error === 'network') return 'Voice needs an internet connection.'
  if (error === 'language-not-supported') return 'This browser can\'t do English voice.'
  return 'Voice error — try again.'
}

/**
 * VoiceInput — hold-to-talk button.
 *
 *  Tap  → toggle listening on / off.
 *  Hold → listen while held, submit on release (like Siri on an AirPod stem).
 *  Space → push-to-talk (desktop).
 *
 * Design notes:
 *   - We do NOT call getUserMedia() ourselves before starting the recognizer.
 *     A pre-flight getUserMedia → stop → start(SR) race causes "aborted" /
 *     "not-allowed" errors on several Chromium builds. The SpeechRecognition
 *     engine opens its own track and manages the permission prompt.
 *   - All state transitions run through a small FSM to avoid double-starts
 *     and double-stops during the async start() handshake.
 *   - The "submit on end" flag is set before calling stop(), so the `onend`
 *     handler can tell the difference between "user released" (submit) and
 *     "something aborted us" (don't submit stale text).
 */
export default function VoiceInput({ onResult, onTranscript, compact = false }) {
  const [state, setState] = useState('idle') // idle | starting | listening | unsupported

  // Keep the latest prop callbacks around without re-creating the recognizer.
  const onResultRef     = useRef(onResult)
  const onTranscriptRef = useRef(onTranscript)
  useEffect(() => { onResultRef.current     = onResult },     [onResult])
  useEffect(() => { onTranscriptRef.current = onTranscript }, [onTranscript])

  const recRef          = useRef(null)
  const stateRef        = useRef('idle')
  const mountedRef      = useRef(true)
  const transcriptRef   = useRef('')
  const silenceRef      = useRef(null)
  const submitOnEndRef  = useRef(false)
  const hasSpeechRef    = useRef(false)
  const holdActiveRef   = useRef(false)     // true while a physical hold is active
  const holdStartedAt   = useRef(0)
  const tapTimerRef     = useRef(null)       // distinguishes quick tap vs hold
  const stopAfterStartRef = useRef(false)

  useEffect(() => { if (!SR) setState('unsupported') }, [])
  useEffect(() => { stateRef.current = state }, [state])

  const clearSilence = useCallback(() => {
    if (silenceRef.current) { clearTimeout(silenceRef.current); silenceRef.current = null }
  }, [])

  const cleanup = useCallback(() => {
    clearSilence()
    recRef.current = null
    transcriptRef.current = ''
    submitOnEndRef.current = false
    hasSpeechRef.current = false
    holdActiveRef.current = false
    stopAfterStartRef.current = false
    onTranscriptRef.current?.('')
    if (mountedRef.current) {
      setState(prev => prev === 'unsupported' ? 'unsupported' : 'idle')
    }
  }, [clearSilence])

  const stopRec = useCallback(({ submit = true } = {}) => {
    submitOnEndRef.current = submit
    clearSilence()
    const rec = recRef.current
    if (!rec) { cleanup(); return }
    if (stateRef.current === 'starting') {
      // start() is still mid-handshake — defer to onstart.
      stopAfterStartRef.current = true
      return
    }
    try { rec.stop() } catch { cleanup() }
  }, [clearSilence, cleanup])

  const armSilenceTimer = useCallback(() => {
    clearSilence()
    silenceRef.current = setTimeout(() => {
      if (hasSpeechRef.current) stopRec({ submit: true })
    }, SILENCE_MS)
  }, [clearSilence, stopRec])

  const start = useCallback(() => {
    if (!SR || stateRef.current !== 'idle' || recRef.current) return

    setState('starting')
    transcriptRef.current = ''
    submitOnEndRef.current = false
    hasSpeechRef.current = false
    stopAfterStartRef.current = false
    onTranscriptRef.current?.('')

    const rec = new SR()
    rec.continuous     = true
    rec.interimResults = true
    rec.lang           = 'en-US'
    rec.maxAlternatives = 1

    rec.onstart = () => {
      if (!mountedRef.current) return
      setState('listening')
      stateRef.current = 'listening'
      armSilenceTimer()
      if (stopAfterStartRef.current) {
        stopAfterStartRef.current = false
        stopRec({ submit: true })
      }
    }

    rec.onresult = (e) => {
      const text = buildTranscript(e.results)
      transcriptRef.current = text
      if (text) hasSpeechRef.current = true
      onTranscriptRef.current?.(text)
      armSilenceTimer()
    }

    rec.onerror = (e) => {
      const err = e?.error || ''
      // 'no-speech' + 'aborted' fire during normal flow (silence / us calling stop),
      // so we swallow them. Real errors surface as a toast.
      if (err === 'no-speech' || err === 'aborted') return
      toast.error(recognitionError(err))
    }

    rec.onend = () => {
      const text = transcriptRef.current.trim()
      const shouldSubmit = !!text && submitOnEndRef.current
      if (shouldSubmit) onResultRef.current?.(text)
      cleanup()
    }

    recRef.current = rec
    try { rec.start() } catch (err) {
      // Chrome throws InvalidStateError if you try to start() twice in quick
      // succession. Fall back to clean idle state and let the user retry.
      console.warn('[voice] start failed:', err?.message)
      toast.error(permissionError(err))
      cleanup()
    }
  }, [armSilenceTimer, cleanup, stopRec])

  // Unmount hard-stop.
  useEffect(() => () => {
    mountedRef.current = false
    clearSilence()
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current)
    try { recRef.current?.abort?.() } catch {}
  }, [clearSilence])

  // ── Interaction model ────────────────────────────────────────
  //
  // Pointer events unify mouse + touch + pen. We distinguish a "tap" (release
  // within 220ms before any speech arrives) from a "hold" by the release
  // timing — short releases latch the mic open (tap-to-toggle), longer holds
  // submit on release.
  //
  // We also consume the synthetic `click` event the browser fires after a
  // pointerdown/up pair — otherwise pointerdown starts recording and the
  // trailing click would immediately stop it again.
  const HOLD_THRESHOLD_MS = 220

  const onPointerDown = useCallback((e) => {
    if (state === 'unsupported') {
      toast('Voice not supported — try Chrome or Edge.', { icon: '🎤', duration: 4000 })
      return
    }
    // Only primary button on mouse; any touch / pen interaction is fine.
    if (e.pointerType === 'mouse' && e.button !== 0) return
    // If already listening, this press is a "stop" gesture — submit what we have.
    if (stateRef.current === 'listening' || stateRef.current === 'starting') {
      holdActiveRef.current = false
      stopRec({ submit: true })
      return
    }
    holdActiveRef.current = true
    holdStartedAt.current = Date.now()
    start()
  }, [start, state, stopRec])

  const endHold = useCallback(() => {
    if (!holdActiveRef.current) return
    const heldFor = Date.now() - holdStartedAt.current
    holdActiveRef.current = false
    // Fast tap with no speech yet → latch listening ON so the user can speak.
    if (heldFor < HOLD_THRESHOLD_MS && !hasSpeechRef.current) return
    if (stateRef.current === 'listening' || stateRef.current === 'starting') {
      stopRec({ submit: true })
    }
  }, [stopRec])

  const onPointerUp     = useCallback(() => endHold(), [endHold])
  const onPointerCancel = useCallback(() => endHold(), [endHold])
  const onPointerLeave  = useCallback((e) => {
    // Only "leaving" if the button is actually pressed (pointer drag-off).
    if (e.buttons === 0) return
    endHold()
  }, [endHold])

  useEffect(() => {
    const onWindowPointerUp = () => endHold()
    const onWindowBlur = () => endHold()
    window.addEventListener('pointerup', onWindowPointerUp)
    window.addEventListener('blur', onWindowBlur)
    return () => {
      window.removeEventListener('pointerup', onWindowPointerUp)
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [endHold])

  // Space = push-to-talk (desktop).
  useEffect(() => {
    if (!SR) return
    let held = false
    const down = (e) => {
      if (e.code !== 'Space' || held) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return
      e.preventDefault()
      held = true
      if (stateRef.current === 'idle') start()
    }
    const up = (e) => {
      if (e.code !== 'Space' || !held) return
      held = false
      if (stateRef.current === 'listening' || stateRef.current === 'starting') {
        stopRec({ submit: true })
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [start, stopRec])

  const isListening   = state === 'listening'
  const isStarting    = state === 'starting'
  const isUnsupported = state === 'unsupported'

  const label = isUnsupported ? 'Voice not supported'
              : isStarting    ? 'Opening mic…'
              : isListening   ? 'Listening — release to send'
              : 'Hold or tap to speak'

  const Icon = isUnsupported ? MicOff : isStarting ? Loader2 : isListening ? Square : Mic

  // Keyboard activation (Enter / Space when button is focused) → toggle mic.
  // Pointer-based interactions are handled above; this only fires when the
  // user navigates with Tab and then presses Enter/Space.
  const onKeyDown = useCallback((e) => {
    if (e.key !== 'Enter') return   // Space is handled globally for push-to-talk
    if (state === 'unsupported') return
    e.preventDefault()
    if (stateRef.current === 'listening' || stateRef.current === 'starting') {
      stopRec({ submit: true })
    } else if (stateRef.current === 'idle') {
      start()
    }
  }, [start, state, stopRec])

  return (
    <button
      type="button"
      className={`voice-btn ${compact ? 'is-compact' : ''} ${isListening ? 'is-listening' : ''} ${isStarting ? 'is-starting' : ''} ${isUnsupported ? 'is-unsupported' : ''}`}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
      onKeyDown={onKeyDown}
      aria-label={label}
      aria-pressed={isListening}
      title={label}
    >
      <span className="voice-btn-halo" aria-hidden="true" />
      <span className="voice-btn-wave" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="voice-btn-icon">
        <Icon size={compact ? 18 : 22} strokeWidth={2} className={isStarting ? 'spin' : ''} />
      </span>
      {!compact && <span className="voice-btn-text">{label}</span>}
    </button>
  )
}
