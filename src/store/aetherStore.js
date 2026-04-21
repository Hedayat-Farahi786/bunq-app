import { create } from 'zustand'
import { bunqAPI } from '../services/bunqAPI'

const MOCK_USER = {
  id: 'usr_001',
  name: 'Alex van der Berg',
  email: 'alex@example.com',
  avatar: null,
}

const MOCK_ACCOUNTS = [
  { id: 'acc_001', label: 'Main Account', balance: 2847.53, currency: 'EUR', iban: 'NL91BUNQ0417164300', color: '#00d4ff' },
  { id: 'acc_002', label: 'Savings Pot', balance: 4200.00, currency: 'EUR', iban: 'NL91BUNQ0417164301', color: '#00ff88' },
  { id: 'acc_003', label: 'Investment Buffer', balance: 850.00, currency: 'EUR', iban: 'NL91BUNQ0417164302', color: '#ffd700' },
  { id: 'acc_004', label: 'Trip to Japan', balance: 1340.00, currency: 'EUR', iban: 'NL91BUNQ0417164303', color: '#ff6b6b' },
]

const MOCK_CONTACTS = [
  { id: 'con_001', name: 'Sophie L.', alias: 'sophie@bunq.me', avatar: null },
  { id: 'con_002', name: 'Martijn K.', alias: 'martijn@bunq.me', avatar: null },
  { id: 'con_003', name: 'Emma B.', alias: 'emma@bunq.me', avatar: null },
  { id: 'con_004', name: 'Lucas V.', alias: 'lucas@bunq.me', avatar: null },
]

const MOCK_GOALS = [
  { id: 'goal_001', name: 'Trip to Japan', target: 3000, current: 1340, deadline: '2026-09-01', icon: '✈️' },
  { id: 'goal_002', name: 'Emergency Fund', target: 10000, current: 4200, deadline: null, icon: '🛡️' },
  { id: 'goal_003', name: 'New Laptop', target: 2000, current: 850, deadline: '2026-06-01', icon: '💻' },
]

const MOCK_TRANSACTIONS = [
  { id: 'tx_001', date: new Date(Date.now() - 3600000), merchant: 'Albert Heijn', amount: -34.20, category: 'Groceries', account: 'acc_001' },
  { id: 'tx_002', date: new Date(Date.now() - 7200000), merchant: 'Netflix', amount: -17.99, category: 'Entertainment', account: 'acc_001' },
  { id: 'tx_003', date: new Date(Date.now() - 86400000), merchant: 'Salary', amount: 3200.00, category: 'Income', account: 'acc_001' },
  { id: 'tx_004', date: new Date(Date.now() - 172800000), merchant: 'H&M', amount: -89.95, category: 'Shopping', account: 'acc_001' },
  { id: 'tx_005', date: new Date(Date.now() - 259200000), merchant: 'NS Reizen', amount: -45.00, category: 'Transport', account: 'acc_001' },
  { id: 'tx_006', date: new Date(Date.now() - 345600000), merchant: 'IKEA', amount: -234.50, category: 'Home', account: 'acc_001' },
]

const MOCK_SPENDING_PATTERNS = {
  weekly: { avg: 320, current: 287, trend: -10 },
  monthly: { avg: 1450, current: 1203, trend: -17 },
  categories: [
    { name: 'Groceries', amount: 380, pct: 26 },
    { name: 'Entertainment', amount: 210, pct: 14 },
    { name: 'Transport', amount: 180, pct: 12 },
    { name: 'Shopping', amount: 320, pct: 22 },
    { name: 'Dining', amount: 240, pct: 17 },
    { name: 'Other', amount: 130, pct: 9 },
  ]
}

export const useAetherStore = create((set, get) => ({
  initialized: false,
  user: null,
  accounts: [],
  contacts: [],
  goals: [],
  transactions: [],
  spendingPatterns: null,
  cardBlocked: false,
  aetherActive: false,
  voiceActive: false,
  actionLog: [],
  pendingUndo: null,
  overlayHints: [],
  currentAnalysis: null,
  isAnalyzing: false,
  lastVoiceText: '',
  emotionalTone: null,

  initializeApp: async () => {
    await new Promise(r => setTimeout(r, 1200))
    set({
      initialized: true,
      user: MOCK_USER,
      accounts: MOCK_ACCOUNTS,
      contacts: MOCK_CONTACTS,
      goals: MOCK_GOALS,
      transactions: MOCK_TRANSACTIONS,
      spendingPatterns: MOCK_SPENDING_PATTERNS,
    })
  },

  getTotalBalance: () => {
    const { accounts } = get()
    return accounts.reduce((sum, a) => sum + a.balance, 0)
  },

  setAetherActive: (val) => set({ aetherActive: val }),
  setVoiceActive: (val) => set({ voiceActive: val }),

  setOverlayHints: (hints) => set({ overlayHints: hints }),
  clearOverlayHints: () => set({ overlayHints: [] }),

  setCurrentAnalysis: (analysis) => set({ currentAnalysis: analysis }),
  setIsAnalyzing: (val) => set({ isAnalyzing: val }),
  setLastVoiceText: (text) => set({ lastVoiceText: text }),
  setEmotionalTone: (tone) => set({ emotionalTone: tone }),

  // Core action dispatcher — all AI-triggered actions funnel through here
  dispatchAction: async (action) => {
    const { actionLog, accounts } = get()
    const snapshot = JSON.parse(JSON.stringify({ accounts, cardBlocked: get().cardBlocked, goals: get().goals }))

    const entry = {
      id: `act_${Date.now()}`,
      timestamp: new Date(),
      ...action,
      status: 'executing',
      snapshot,
    }

    set({ actionLog: [entry, ...actionLog] })

    try {
      let result = {}

      switch (action.type) {
        case 'BLOCK_CARD':
          await bunqAPI.blockCard(action.accountId)
          set({ cardBlocked: true })
          result = { message: 'Card temporarily blocked' }
          break

        case 'UNBLOCK_CARD':
          await bunqAPI.unblockCard(action.accountId)
          set({ cardBlocked: false })
          result = { message: 'Card re-activated' }
          break

        case 'TRANSFER':
          await bunqAPI.transfer(action.fromAccount, action.toAccount, action.amount)
          set(state => ({
            accounts: state.accounts.map(a => {
              if (a.id === action.fromAccount) return { ...a, balance: a.balance - action.amount }
              if (a.id === action.toAccount) return { ...a, balance: a.balance + action.amount }
              return a
            })
          }))
          result = { message: `€${action.amount.toFixed(2)} moved to ${action.toLabel}` }
          break

        case 'PAYMENT_REQUEST':
          await bunqAPI.sendPaymentRequest(action.toContact, action.amount, action.description)
          result = { message: `Split request sent to ${action.contacts?.length || 1} contact(s)` }
          break

        case 'SET_LIMIT':
          await bunqAPI.setSpendingLimit(action.accountId, action.limitAmount, action.period)
          result = { message: `Spending limit set: €${action.limitAmount}/${action.period}` }
          break

        case 'SAVINGS_BOOST':
          await bunqAPI.transfer(action.fromAccount, action.toAccount, action.amount)
          set(state => ({
            accounts: state.accounts.map(a => {
              if (a.id === action.fromAccount) return { ...a, balance: a.balance - action.amount }
              if (a.id === action.toAccount) return { ...a, balance: a.balance + action.amount }
              return a
            }),
            goals: state.goals.map(g =>
              g.id === action.goalId ? { ...g, current: g.current + action.amount } : g
            )
          }))
          result = { message: `€${action.amount.toFixed(2)} saved toward ${action.goalLabel}` }
          break

        default:
          result = { message: 'Action completed' }
      }

      set(state => ({
        actionLog: state.actionLog.map(e =>
          e.id === entry.id ? { ...e, status: 'completed', result } : e
        ),
        pendingUndo: { entryId: entry.id, snapshot, expiresAt: Date.now() + 10000 },
      }))

      return { success: true, result }
    } catch (err) {
      set(state => ({
        actionLog: state.actionLog.map(e =>
          e.id === entry.id ? { ...e, status: 'failed', error: err.message } : e
        )
      }))
      return { success: false, error: err.message }
    }
  },

  undoLastAction: async () => {
    const { pendingUndo, actionLog } = get()
    if (!pendingUndo || Date.now() > pendingUndo.expiresAt) return

    const snap = pendingUndo.snapshot
    set({
      accounts: snap.accounts,
      cardBlocked: snap.cardBlocked,
      goals: snap.goals,
      pendingUndo: null,
      actionLog: actionLog.map(e =>
        e.id === pendingUndo.entryId ? { ...e, status: 'undone' } : e
      )
    })
  },

  clearUndo: () => set({ pendingUndo: null }),

  addTransaction: (tx) => set(state => ({
    transactions: [{ ...tx, id: `tx_${Date.now()}`, date: new Date() }, ...state.transactions]
  })),
}))
