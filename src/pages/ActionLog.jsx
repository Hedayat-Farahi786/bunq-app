import React from 'react'
import { motion } from 'framer-motion'
import { useAetherStore } from '../store/aetherStore'
import {
  CheckCircle, XCircle, Clock, RotateCcw,
  Shield, TrendingUp, CreditCard, Users, AlertTriangle,
} from 'lucide-react'
import { format } from 'date-fns'
import UndoBar from '../components/UndoBar'

const STATUS_META = {
  completed: { icon: CheckCircle, label: 'Completed', cls: 'completed' },
  executing: { icon: Clock,       label: 'Executing', cls: 'executing' },
  failed:    { icon: XCircle,     label: 'Failed',    cls: 'failed'    },
  undone:    { icon: RotateCcw,   label: 'Undone',    cls: 'undone'    },
}

const TYPE_META = {
  BLOCK_CARD:      { icon: CreditCard,    label: 'Card blocked'    },
  UNBLOCK_CARD:    { icon: CreditCard,    label: 'Card unblocked'  },
  TRANSFER:        { icon: TrendingUp,    label: 'Transfer'        },
  SAVINGS_BOOST:   { icon: Shield,        label: 'Savings boost'   },
  SET_LIMIT:       { icon: AlertTriangle, label: 'Limit set'       },
  PAYMENT_REQUEST: { icon: Users,         label: 'Split request'   },
}

export default function ActionLog() {
  const { actionLog, accounts } = useAetherStore()
  const currAccounts = accounts

  return (
    <div className="page-content scrollable">
      <div className="page-inner">
        <div className="page-header">
          <h1 className="page-title">Action log</h1>
          <p className="page-subtitle">Every action Aether has taken on your behalf</p>
        </div>

        {actionLog.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">⚡</div>
            <h3 className="empty-title">No actions yet</h3>
            <p className="empty-desc">
              Launch Aether Mode and start your first guardian session to see actions here.
            </p>
          </div>
        ) : (
          <div className="log-list">
            {actionLog.map((entry, i) => {
              const sMeta   = STATUS_META[entry.status] || STATUS_META.executing
              const tMeta   = TYPE_META[entry.type] || { icon: Shield, label: entry.type }
              const StatusIcon = sMeta.icon
              const TypeIcon   = tMeta.icon
              const snap    = entry.snapshot

              return (
                <motion.div
                  key={entry.id}
                  className={`log-card status-${entry.status}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <div className="log-card-header">
                    <div className="log-icon"><TypeIcon size={17} /></div>
                    <div className="log-info">
                      <div className="log-title">{tMeta.label}</div>
                      <div className="log-time">
                        {format(new Date(entry.timestamp), 'EEE d MMM · HH:mm:ss')}
                      </div>
                    </div>
                    <div className={`log-status-chip ${sMeta.cls}`}>
                      <StatusIcon size={11} />
                      {sMeta.label}
                    </div>
                  </div>

                  {entry.result?.message && (
                    <p className="log-result-text">{entry.result.message}</p>
                  )}

                  {entry.error && (
                    <p className="log-error-text">{entry.error}</p>
                  )}

                  {/* Financial impact */}
                  {snap && entry.status === 'completed' && (() => {
                    const rows = snap.accounts
                      ?.map(snapAcc => {
                        const curr = currAccounts.find(a => a.id === snapAcc.id)
                        if (!curr || snapAcc.balance === curr.balance) return null
                        const delta = curr.balance - snapAcc.balance
                        return (
                          <div key={snapAcc.id} className="impact-row">
                            <span className="impact-name">{snapAcc.label}</span>
                            <span className="impact-from">€{snapAcc.balance.toFixed(2)}</span>
                            <span className="impact-arrow">→</span>
                            <span className="impact-to">€{curr.balance.toFixed(2)}</span>
                            <span className={`impact-delta ${delta > 0 ? 'pos' : 'neg'}`}>
                              {delta > 0 ? '+' : ''}€{delta.toFixed(2)}
                            </span>
                          </div>
                        )
                      })
                      .filter(Boolean)
                    if (!rows?.length) return null
                    return (
                      <div className="impact-block">
                        <div className="impact-heading">Financial impact</div>
                        {rows}
                      </div>
                    )
                  })()}

                  {entry.status === 'undone' && (
                    <div className="undone-tag">
                      <RotateCcw size={10} /> Reversed
                    </div>
                  )}
                </motion.div>
              )
            })}
          </div>
        )}

        <div className="spacer" />
      </div>

      <UndoBar />
    </div>
  )
}
