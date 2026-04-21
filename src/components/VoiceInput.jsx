import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Mic, Square } from 'lucide-react'

const SR = window.SpeechRecognition || window.webkitSpeechRecognition

export default function VoiceInput({ onResult, compact = false }) {
  const [listening, setListening]   = useState(false)
  const [transcript, setTranscript] = useState('')
  const [volume, setVolume]         = useState(0)
  const [supported]                 = useState(!!SR)
  const recRef     = useRef(null)
  const analyserRef = useRef(null)
  const audioCtxRef = useRef(null)
  const rafRef      = useRef(null)

  useEffect(() => () => stopListening(), [])

  const startVolumeMonitor = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioCtxRef.current = new AudioContext()
      const src = audioCtxRef.current.createMediaStreamSource(stream)
      analyserRef.current = audioCtxRef.current.createAnalyser()
      analyserRef.current.fftSize = 128
      src.connect(analyserRef.current)
      const buf = new Uint8Array(analyserRef.current.frequencyBinCount)
      const tick = () => {
        analyserRef.current?.getByteFrequencyData(buf)
        setVolume(Math.min(buf.reduce((s, v) => s + v, 0) / buf.length / 50, 1))
        rafRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch {}
  }

  const stopVolumeMonitor = () => {
    cancelAnimationFrame(rafRef.current)
    audioCtxRef.current?.close()
    setVolume(0)
  }

  const startListening = () => {
    if (!supported) {
      // Demo fallback
      onResult?.('Show me my spending on shopping this week')
      return
    }
    const rec = new SR()
    rec.continuous    = false
    rec.interimResults = true
    rec.lang          = 'en-US'

    rec.onstart = () => { setListening(true); setTranscript(''); startVolumeMonitor() }

    rec.onresult = (e) => {
      const text = Array.from(e.results).map(r => r[0].transcript).join('')
      setTranscript(text)
      if (e.results[e.results.length - 1].isFinal) {
        onResult?.(text)
        stopListening()
      }
    }

    rec.onerror = () => stopListening()
    rec.onend   = () => { if (transcript) onResult?.(transcript); stopListening() }

    recRef.current = rec
    rec.start()
  }

  const stopListening = () => {
    recRef.current?.stop()
    recRef.current = null
    stopVolumeMonitor()
    setListening(false)
  }

  const size = compact ? 44 : 60
  const iconSize = compact ? 16 : 20

  return (
    <div className="voice-container">
      <motion.button
        className={`voice-btn ${listening ? 'listening' : ''} ${compact ? 'compact' : ''}`}
        style={{ width: size, height: size }}
        onPointerDown={startListening}
        onPointerUp={stopListening}
        onPointerLeave={stopListening}
        whileTap={{ scale: 0.93 }}
      >
        <AnimatePresence>
          {listening && [1, 2, 3].map(ring => (
            <motion.div
              key={ring}
              className="voice-ring"
              initial={{ scale: 0.9, opacity: 0.4 }}
              animate={{
                scale: 1 + ring * 0.12 * volume + ring * 0.06,
                opacity: 0.4 - ring * 0.1,
              }}
              transition={{ duration: 0.12 }}
            />
          ))}
        </AnimatePresence>

        <div className="voice-icon">
          {listening
            ? <Square size={iconSize} />
            : <Mic size={iconSize} />
          }
        </div>

        {!compact && (
          <span className="voice-hint-text">
            {listening ? 'Listening…' : 'Hold to speak'}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {listening && transcript && (
          <motion.div
            className="live-transcript-bubble"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {transcript}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
