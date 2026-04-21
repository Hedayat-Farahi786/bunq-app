import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RotateCcw, X } from 'lucide-react'
import { useAetherStore } from '../store/aetherStore'
import toast from 'react-hot-toast'

export default function UndoBar() {
  const { pendingUndo, undoLastAction, clearUndo, actionLog } = useAetherStore()
  const [timeLeft, setTimeLeft] = useState(10)

  useEffect(() => {
    if (!pendingUndo) return
    setTimeLeft(10)
    const id = setInterval(() => {
      const remaining = Math.ceil((pendingUndo.expiresAt - Date.now()) / 1000)
      setTimeLeft(remaining)
      if (remaining <= 0) { clearUndo(); clearInterval(id) }
    }, 200)
    return () => clearInterval(id)
  }, [pendingUndo])

  const handleUndo = async () => {
    await undoLastAction()
    toast.success('Action reversed')
  }

  const lastEntry = pendingUndo
    ? actionLog.find(a => a.id === pendingUndo.entryId)
    : null

  return (
    <AnimatePresence>
      {pendingUndo && timeLeft > 0 && (
        <motion.div
          className="undo-bar"
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 60, opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 280 }}
        >
          <div className="undo-timer-track">
            <div className="undo-timer-fill" style={{ '--pct': `${(timeLeft / 10) * 100}%` }} />
          </div>
          <div className="undo-body">
            <div>
              <div className="undo-label">Action completed</div>
              {lastEntry?.result?.message && (
                <div className="undo-detail">{lastEntry.result.message}</div>
              )}
            </div>
            <div className="undo-actions-row">
              <button className="btn-undo" onClick={handleUndo}>
                <RotateCcw size={12} />
                Undo ({timeLeft}s)
              </button>
              <button className="btn-undo-x" onClick={clearUndo}>
                <X size={12} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
