import React, { useState } from 'react'
import { motion } from 'framer-motion'
import {
  X, Shield, TrendingUp, CreditCard, Users,
  AlertTriangle, ChevronRight, Loader,
} from 'lucide-react'

const TYPE_META = {
  BLOCK_CARD:      { icon: CreditCard,    color: 'red'    },
  UNBLOCK_CARD:    { icon: CreditCard,    color: 'green'  },
  TRANSFER:        { icon: TrendingUp,    color: 'blue'   },
  SAVINGS_BOOST:   { icon: Shield,        color: 'green'  },
  SET_LIMIT:       { icon: AlertTriangle, color: 'amber'  },
  PAYMENT_REQUEST: { icon: Users,         color: 'purple' },
}

const MOCK_CONTACTS = [
  { id: 'con_001', name: 'Sophie L.',  alias: 'sophie@bunq.me' },
  { id: 'con_002', name: 'Martijn K.', alias: 'martijn@bunq.me' },
  { id: 'con_003', name: 'Emma B.',    alias: 'emma@bunq.me' },
]

export default function ActionPanel({ actions, analysis, accounts, goals, onAction, onDismiss }) {
  const [executing, setExecuting] = useState(null)
  const [selected, setSelected]   = useState([])

  const riskLevel = analysis?.risk?.level?.toLowerCase() || 'low'

  const execute = async (action) => {
    setExecuting(action.type)
    const enriched = { ...action, ...action.params }
    if (action.type === 'PAYMENT_REQUEST' && selected.length > 0) {
      enriched.contacts = selected
      enriched.amount   = action.params?.perPerson
    }
    await onAction(enriched)
    setExecuting(null)
  }

  return (
    <motion.div
      className="overlay-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onDismiss}
    >
      <motion.div
        className="action-sheet"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sheet-handle" />

        {/* Header */}
        <div className="sheet-header">
          <h2 className="sheet-title">Aether recommends</h2>
          <button className="close-btn" onClick={onDismiss}><X size={16} /></button>
        </div>

        {/* Risk callout */}
        {analysis?.risk && riskLevel !== 'low' && (
          <div className={`risk-callout ${riskLevel}`}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{analysis.risk.reason}</span>
          </div>
        )}

        {/* Insight */}
        {analysis?.insight && (
          <div className="insight-box">
            <div className="insight-eyebrow">Aether insight</div>
            <p className="insight-text">{analysis.insight}</p>
          </div>
        )}

        {/* Actions */}
        <div className="actions-list">
          {actions.map((action, i) => {
            const meta    = TYPE_META[action.type] || { icon: Shield, color: 'blue' }
            const Icon    = meta.icon
            const isExec  = executing === action.type
            const isSplit = action.type === 'PAYMENT_REQUEST'

            return (
              <div key={i} className="action-item">
                <div className="action-item-header">
                  <div className={`action-icon ${meta.color}`}>
                    <Icon size={18} />
                  </div>
                  <div className="action-meta">
                    <div className="action-title">{action.label}</div>
                    {action.params?.amount && (
                      <div className="action-subtitle">
                        €{Number(action.params.amount).toFixed(2)}
                      </div>
                    )}
                  </div>
                  <span className={`urgency-tag ${action.urgency?.toLowerCase()}`}>
                    {action.urgency}
                  </span>
                </div>

                {/* Contact picker for split */}
                {isSplit && (
                  <>
                    <p className="contact-picker-label">Select who to split with:</p>
                    <div className="contact-chips-row">
                      {MOCK_CONTACTS.map(c => (
                        <button
                          key={c.id}
                          className={`contact-pill ${selected.includes(c) ? 'selected' : ''}`}
                          onClick={() => setSelected(prev =>
                            prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]
                          )}
                        >
                          <div className="contact-avatar">{c.name[0]}</div>
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <motion.button
                  className={`btn-execute ${isExec ? 'loading' : ''}`}
                  onClick={() => execute(action)}
                  disabled={!!executing || (isSplit && selected.length === 0)}
                  whileTap={{ scale: 0.98 }}
                >
                  {isExec
                    ? <><Loader size={14} className="spin" /> Executing…</>
                    : <><ChevronRight size={14} /> Execute now</>
                  }
                </motion.button>
              </div>
            )
          })}
        </div>

        <button className="btn-sheet-dismiss" onClick={onDismiss}>Not now</button>
      </motion.div>
    </motion.div>
  )
}
