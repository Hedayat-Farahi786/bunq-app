import React, { useEffect, useRef, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useAetherStore } from '../store/aetherStore'
import { aetherAI } from '../services/aetherAI'
import VoiceInput from '../components/VoiceInput'
import ActionPanel from '../components/ActionPanel'
import UndoBar from '../components/UndoBar'
import { AlertTriangle, Loader, RefreshCcw, Zap } from 'lucide-react'
import toast from 'react-hot-toast'

const INTERVAL_MS = 3000

export default function AetherMode() {
  const videoRef  = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const timerRef  = useRef(null)
  const navigate  = useNavigate()

  const {
    accounts, goals, spendingPatterns, user, cardBlocked, getTotalBalance,
    overlayHints, setOverlayHints, clearOverlayHints,
    currentAnalysis, setCurrentAnalysis,
    isAnalyzing, setIsAnalyzing,
    lastVoiceText, setLastVoiceText,
    emotionalTone, setEmotionalTone,
    dispatchAction, setAetherActive,
  } = useAetherStore()

  const [camError, setCamError]     = useState(null)
  const [camReady, setCamReady]     = useState(false)
  const [showPanel, setShowPanel]   = useState(false)
  const [actions, setActions]       = useState([])
  const [facing, setFacing]         = useState('environment')
  const [scanPulse, setScanPulse]   = useState(false)

  useEffect(() => {
    setAetherActive(true)
    initCamera()
    return () => { stopCamera(); setAetherActive(false); clearOverlayHints() }
  }, [facing])

  const initCamera = async () => {
    try {
      setCamError(null)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play()
          setCamReady(true)
          startLoop()
        }
      }
    } catch (err) {
      setCamError(
        err.name === 'NotAllowedError'
          ? 'Camera permission denied. Please allow access.'
          : 'Camera unavailable — demo mode active.'
      )
      startLoop()
    }
  }

  const stopCamera = () => {
    clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
  }

  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !camReady) return null
    const cv = canvasRef.current
    const v  = videoRef.current
    cv.width  = v.videoWidth  || 640
    cv.height = v.videoHeight || 480
    cv.getContext('2d').drawImage(v, 0, 0)
    return cv.toDataURL('image/jpeg', 0.55).split(',')[1]
  }, [camReady])

  const analyse = useCallback(async (voiceText = '') => {
    if (isAnalyzing) return
    setIsAnalyzing(true)
    setScanPulse(true)
    setTimeout(() => setScanPulse(false), 500)
    try {
      const tone = aetherAI.detectEmotionalTone(voiceText)
      if (voiceText) setEmotionalTone(tone)
      const result = await aetherAI.analyzeScene({
        imageBase64: captureFrame(),
        voiceText,
        financialContext: {
          user, accounts, goals, spendingPatterns, cardBlocked,
          totalBalance: getTotalBalance(), emotionalTone: tone,
        },
      })
      setCurrentAnalysis(result)
      setOverlayHints(result.overlayHints || [])
      if (result.recommendedActions?.length) {
        setActions(result.recommendedActions)
        if (['HIGH', 'CRITICAL'].includes(result.risk?.level)) setShowPanel(true)
      }
    } finally {
      setIsAnalyzing(false)
    }
  }, [isAnalyzing, captureFrame, user, accounts, goals, spendingPatterns, cardBlocked])

  const startLoop = () => {
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => analyse(), INTERVAL_MS)
  }

  const handleVoice = (text) => {
    setLastVoiceText(text)
    clearInterval(timerRef.current)
    analyse(text).then(startLoop)
  }

  const handleAction = async (action) => {
    setShowPanel(false)
    const res = await dispatchAction(action)
    if (res.success) { toast.success(res.result.message); navigate('/') }
    else toast.error('Failed: ' + res.error)
  }

  const riskLevel = currentAnalysis?.risk?.level?.toLowerCase()

  return (
    <div className="aether-page">
      {/* Camera */}
      <div className="camera-wrap">
        <video ref={videoRef} className="camera-feed" playsInline muted autoPlay />
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {!camReady && (
          <div className="camera-fallback">
            <div className="camera-grid" />
            {camError && <div className="camera-error-msg">{camError}</div>}
          </div>
        )}

        {/* Scan frame corners */}
        <div className={`scan-frame ${scanPulse ? 'active' : ''}`}>
          <div className="scan-corner tl" />
          <div className="scan-corner tr" />
          <div className="scan-corner bl" />
          <div className="scan-corner br" />
        </div>

        {/* Overlay hints */}
        <AnimatePresence>
          {overlayHints.map((hint, i) => (
            <motion.div
              key={`${hint.label}-${i}`}
              className={`overlay-tag ${hint.type === 'warning' ? 'warn' : hint.type}`}
              style={{ left: `${hint.x}%`, top: `${hint.y}%` }}
              initial={{ opacity: 0, scale: 0.75 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.75 }}
              transition={{ delay: i * 0.07, type: 'spring', stiffness: 300, damping: 22 }}
            >
              <span className="tag-label">{hint.label}</span>
              <span className="tag-value">{hint.value}</span>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* HUD top */}
        <div className="cam-hud">
          <div className="aether-status-pill">
            <span className={`status-dot ${isAnalyzing ? 'scanning' : 'live'}`} />
            {isAnalyzing ? 'Analysing' : 'Aether Active'}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {isAnalyzing && <Loader size={15} style={{ color: 'rgba(255,255,255,0.7)' }} className="spin" />}
            <button className="cam-flip-btn" onClick={() => {
              stopCamera()
              setFacing(f => f === 'environment' ? 'user' : 'environment')
              setCamReady(false)
            }}>
              <RefreshCcw size={15} />
            </button>
          </div>
        </div>

        {/* Risk banner */}
        <AnimatePresence>
          {currentAnalysis?.risk && riskLevel !== 'low' && (
            <motion.div
              className={`risk-banner ${riskLevel}`}
              initial={{ y: -32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -32, opacity: 0 }}
            >
              <AlertTriangle size={13} />
              <span>{currentAnalysis.risk.reason}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* AI message */}
        <AnimatePresence>
          {currentAnalysis?.voiceResponse && (
            <motion.div
              className="ai-message"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <div className="ai-orb">✦</div>
              <p className="ai-text">{currentAnalysis.voiceResponse}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls bar */}
      <div className="aether-controls">
        <div className="controls-stats">
          {accounts.slice(0, 2).map(acc => (
            <div key={acc.id} className="ctrl-stat" style={{ '--acc-color': acc.color }}>
              <span className="ctrl-stat-label">{acc.label}</span>
              <span className="ctrl-stat-val">€{acc.balance.toFixed(0)}</span>
            </div>
          ))}
        </div>

        <VoiceInput onResult={handleVoice} />

        {lastVoiceText && (
          <motion.div
            className="voice-transcript-row"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {emotionalTone && <span className="tone-chip">{emotionalTone}</span>}
            "{lastVoiceText}"
          </motion.div>
        )}

        {actions.length > 0 && (
          <motion.button
            className="btn-actions-ready"
            onClick={() => setShowPanel(true)}
            whileTap={{ scale: 0.97 }}
          >
            <Zap size={15} />
            Actions ready
            <span className="actions-count-badge">{actions.length}</span>
            {actions.some(a => a.urgency === 'HIGH') && <span className="urgent-ring" />}
          </motion.button>
        )}
      </div>

      {/* Action sheet */}
      <AnimatePresence>
        {showPanel && (
          <ActionPanel
            actions={actions}
            analysis={currentAnalysis}
            accounts={accounts}
            goals={goals}
            onAction={handleAction}
            onDismiss={() => setShowPanel(false)}
          />
        )}
      </AnimatePresence>

      <UndoBar />
    </div>
  )
}
