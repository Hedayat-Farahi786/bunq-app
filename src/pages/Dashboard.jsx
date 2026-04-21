import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useAetherStore } from '../store/aetherStore'
import { aetherAI } from '../services/aetherAI'
import {
  Eye, TrendingUp, Shield, Zap, CreditCard,
  ArrowUpRight, Settings, Loader,
} from 'lucide-react'
import { AreaChart, Area, ResponsiveContainer, Tooltip } from 'recharts'
import UndoBar from '../components/UndoBar'
import VoiceInput from '../components/VoiceInput'
import ActionPanel from '../components/ActionPanel'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

const CHART_DATA = [
  { day: 'M', v: 45 }, { day: 'T', v: 120 }, { day: 'W', v: 35 },
  { day: 'T', v: 89 }, { day: 'F', v: 145 }, { day: 'S', v: 203 }, { day: 'S', v: 67 },
]

const CAT_ICON = {
  Groceries: '🛒', Entertainment: '🎬', Transport: '🚂', Shopping: '🛍️',
  Income: '💰', Home: '🏠', Dining: '🍽️', Other: '📦',
}

const CHART_TOOLTIP_STYLE = {
  background: 'rgba(26,86,219,0.95)',
  border: 'none',
  borderRadius: 8,
  fontSize: 12,
  color: '#fff',
  padding: '5px 10px',
  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
}

export default function Dashboard() {
  const navigate = useNavigate()
  const {
    user, accounts, goals, transactions, spendingPatterns,
    cardBlocked, getTotalBalance, dispatchAction,
  } = useAetherStore()

  const [showPanel, setShowPanel]     = useState(false)
  const [pendingActions, setPending]  = useState([])
  const [voiceAnalysis, setAnalysis]  = useState(null)
  const [analyzing, setAnalyzing]     = useState(false)

  const total = getTotalBalance()

  const handleVoice = async (text) => {
    setAnalyzing(true)
    try {
      const result = await aetherAI.analyzeScene({
        imageBase64: null,
        voiceText: text,
        financialContext: {
          user, accounts, goals, spendingPatterns, cardBlocked, totalBalance: total,
          emotionalTone: aetherAI.detectEmotionalTone(text),
        },
      })
      setAnalysis(result)
      if (result.recommendedActions?.length) {
        setPending(result.recommendedActions)
        setShowPanel(true)
      } else {
        toast(result.voiceResponse, { icon: '✦', duration: 4000 })
      }
    } finally {
      setAnalyzing(false)
    }
  }

  const handleAction = async (action) => {
    setShowPanel(false)
    const res = await dispatchAction(action)
    if (res.success) toast.success(res.result.message)
    else toast.error('Failed: ' + res.error)
  }

  const handleQuickBlock = async () => {
    const res = await dispatchAction({
      type: cardBlocked ? 'UNBLOCK_CARD' : 'BLOCK_CARD',
      label: cardBlocked ? 'Unblock card' : 'Block card',
      accountId: 'acc_001',
    })
    if (res.success) toast.success(res.result.message)
  }

  const handleQuickSave = async () => {
    const res = await dispatchAction({
      type: 'TRANSFER', label: 'Move €100 to Savings',
      fromAccount: 'acc_001', toAccount: 'acc_002', amount: 100, toLabel: 'Savings Pot',
    })
    if (res.success) toast.success(res.result.message)
  }

  return (
    <div className="dashboard">
      <div className="page-inner">

        {/* ── Header ── */}
        <div className="dash-header">
          <div className="dash-greeting-wrap">
            <div className="avatar avatar-lg">{user?.name?.[0] || 'A'}</div>
            <div>
              <p className="greeting-sub">Good morning</p>
              <h1 className="greeting-name">{user?.name?.split(' ')[0]}</h1>
            </div>
          </div>
          <div className="header-actions">
            <button className="icon-btn" onClick={() => navigate('/settings')}>
              <Settings size={18} />
            </button>
          </div>
        </div>

        {/* ── Balance hero ── */}
        <motion.div
          className="balance-hero section"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <p className="balance-eyebrow">Total balance</p>
          <div className="balance-amount">
            €{total.toLocaleString('nl-NL', { minimumFractionDigits: 2 })}
          </div>
          <div className="balance-trend-row">
            <span className="trend-pill">
              <TrendingUp size={11} /> +€342 this month
            </span>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>
              across {accounts.length} accounts
            </span>
          </div>

          <div className="balance-chart-wrap">
            <ResponsiveContainer width="100%" height={56}>
              <AreaChart data={CHART_DATA} margin={{ top: 4, bottom: 0, left: 0, right: 0 }}>
                <defs>
                  <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor="rgba(255,255,255,0.35)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone" dataKey="v"
                  stroke="rgba(255,255,255,0.8)" strokeWidth={1.5}
                  fill="url(#cg)" dot={false}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={v => [`€${v}`, '']}
                  labelFormatter={() => ''}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <motion.button
            className="btn-launch-aether"
            onClick={() => navigate('/aether')}
            whileTap={{ scale: 0.98 }}
          >
            <div className="aether-live-dot" />
            <Eye size={15} />
            Launch Aether Mode
          </motion.button>
        </motion.div>

        {/* ── Accounts ── */}
        <div className="section">
          <div className="section-header">
            <span className="section-title">Accounts</span>
            <button className="link-btn">Manage</button>
          </div>
          <div className="accounts-rail">
            {accounts.map((acc, i) => (
              <motion.div
                key={acc.id}
                className="account-card"
                style={{ '--acc-color': acc.color }}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <div className="account-dot" />
                <div className="account-label">{acc.label}</div>
                <div className="account-balance">
                  €{acc.balance.toLocaleString('nl-NL', { minimumFractionDigits: 2 })}
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* ── Quick actions ── */}
        <div className="section">
          <div className="section-header">
            <span className="section-title">Quick actions</span>
          </div>
          <div className="quick-actions-grid">
            <motion.button
              className={`qa-btn ${cardBlocked ? 'danger-active' : ''}`}
              whileTap={{ scale: 0.96 }}
              onClick={handleQuickBlock}
            >
              <div className={`qa-icon ${cardBlocked ? 'qa-icon-red' : 'qa-icon-blue'}`}>
                <CreditCard size={18} />
              </div>
              <span className="qa-label">{cardBlocked ? 'Unblock card' : 'Block card'}</span>
            </motion.button>

            <motion.button className="qa-btn" whileTap={{ scale: 0.96 }} onClick={handleQuickSave}>
              <div className="qa-icon qa-icon-green"><ArrowUpRight size={18} /></div>
              <span className="qa-label">Quick save</span>
            </motion.button>

            <motion.button className="qa-btn" whileTap={{ scale: 0.96 }} onClick={() => navigate('/aether')}>
              <div className="qa-icon qa-icon-purple"><Eye size={18} /></div>
              <span className="qa-label">Scan receipt</span>
            </motion.button>

            <motion.button className="qa-btn" whileTap={{ scale: 0.96 }} onClick={() => navigate('/log')}>
              <div className="qa-icon qa-icon-amber"><Zap size={18} /></div>
              <span className="qa-label">Action log</span>
            </motion.button>
          </div>
        </div>

        {/* ── Goals ── */}
        <div className="section">
          <div className="section-header">
            <span className="section-title">Goals</span>
            <button className="link-btn">Add goal</button>
          </div>
          <div className="goals-stack">
            {goals.map((goal, i) => {
              const pct = Math.min((goal.current / goal.target) * 100, 100)
              return (
                <motion.div
                  key={goal.id}
                  className="goal-item"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <div className="goal-emoji">{goal.icon}</div>
                  <div className="goal-body">
                    <div className="goal-name">{goal.name}</div>
                    <div className="goal-track">
                      <div className="goal-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="goal-meta">
                      <span className="goal-progress-text">
                        €{goal.current.toLocaleString()} / €{goal.target.toLocaleString()}
                      </span>
                      <span className="goal-pct">{pct.toFixed(0)}%</span>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>

        {/* ── Spending this week ── */}
        <div className="section">
          <div className="section-header">
            <span className="section-title">This week</span>
          </div>
          <div className="spending-card">
            <div className="spending-stats-row">
              <div className="stat-pill">
                <div className="stat-pill-label">Spent</div>
                <div className="stat-pill-value">€{spendingPatterns?.weekly?.current}</div>
              </div>
              <div className="stat-pill">
                <div className="stat-pill-label">Avg week</div>
                <div className="stat-pill-value">€{spendingPatterns?.weekly?.avg}</div>
              </div>
              <div className="stat-pill">
                <div className="stat-pill-label">vs avg</div>
                <div className={`stat-pill-value ${spendingPatterns?.weekly?.trend < 0 ? 'down' : 'up'}`}>
                  {spendingPatterns?.weekly?.trend}%
                </div>
              </div>
            </div>
            <div className="category-list">
              {spendingPatterns?.categories?.map(cat => (
                <div key={cat.name} className="cat-row">
                  <span className="cat-emoji">{CAT_ICON[cat.name] || '📦'}</span>
                  <span className="cat-name">{cat.name}</span>
                  <div className="cat-track">
                    <div className="cat-fill" style={{ width: `${cat.pct}%` }} />
                  </div>
                  <span className="cat-amount">€{cat.amount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Recent transactions ── */}
        <div className="section">
          <div className="section-header">
            <span className="section-title">Recent</span>
            <button className="link-btn" onClick={() => navigate('/log')}>See all</button>
          </div>
          <div className="tx-list card-sm" style={{ padding: '4px 0' }}>
            {transactions.slice(0, 5).map(tx => (
              <div key={tx.id} className="tx-row">
                <div className="tx-icon-wrap">{CAT_ICON[tx.category] || '📦'}</div>
                <div className="tx-body">
                  <div className="tx-merchant">{tx.merchant}</div>
                  <div className="tx-date">{format(new Date(tx.date), 'EEE, MMM d · HH:mm')}</div>
                </div>
                <span className={`tx-amount ${tx.amount > 0 ? 'income' : 'expense'}`}>
                  {tx.amount > 0 ? '+' : ''}€{Math.abs(tx.amount).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Voice assistant ── */}
        <div className="section">
          <div className="voice-panel">
            <p className="voice-panel-title">Ask Aether anything</p>
            <p className="voice-panel-sub">
              "Split this bill", "Block my card", "How much did I spend on food?"
            </p>
            <VoiceInput onResult={handleVoice} />
            {analyzing && (
              <div className="analyzing-chip">
                <Loader size={12} className="spin" /> Analyzing...
              </div>
            )}
          </div>
        </div>

        <div className="spacer" />
      </div>

      <UndoBar />

      <AnimatePresence>
        {showPanel && (
          <ActionPanel
            actions={pendingActions}
            analysis={voiceAnalysis}
            accounts={accounts}
            goals={goals}
            onAction={handleAction}
            onDismiss={() => setShowPanel(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
