import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Shield, Zap, Bell, Key, ExternalLink, Cpu, CheckCircle, XCircle, Loader } from 'lucide-react'
import toast from 'react-hot-toast'
import { aetherAI } from '../services/aetherAI.js'

export default function Settings() {
  const [prefs, setPrefs] = useState({
    autoBlock:    true,
    autoSave:     true,
    notifications: true,
    interval:     3,
    riskThreshold: 'MEDIUM',
  })

  const [providerStatus, setProviderStatus] = useState(null)
  const [loadingProviders, setLoadingProviders] = useState(false)
  const [selectedProvider, setSelectedProvider] = useState(aetherAI.getSelectedProvider())

  const toggle = key => setPrefs(p => ({ ...p, [key]: !p[key] }))

  useEffect(() => {
    setLoadingProviders(true)
    aetherAI.getProviderStatus()
      .then(data => setProviderStatus(data))
      .catch(() => setProviderStatus(null))
      .finally(() => setLoadingProviders(false))
  }, [])

  const handleProviderChange = (provider) => {
    setSelectedProvider(provider)
    aetherAI.setProvider(provider)
    toast.success(`Switched to ${provider === 'auto' ? 'Auto (best available)' : provider}`)
  }

  const PROVIDERS = [
    { id: 'auto',   label: 'Auto',   desc: 'Best available provider',      color: 'blue'   },
    { id: 'claude', label: 'Claude', desc: 'claude-sonnet-4-6 · Vision',   color: 'purple' },
    { id: 'gemini', label: 'Gemini', desc: 'gemini-2.0-flash-lite · Fast', color: 'blue'   },
    { id: 'ollama', label: 'Ollama', desc: 'Local · Private · Free',       color: 'green'  },
  ]

  return (
    <div className="page-content scrollable">
      <div className="page-inner">
        <div className="page-header">
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Configure your Aether guardian</p>
        </div>

        {/* AI Provider */}
        <div className="settings-group">
          <div className="settings-group-title">AI Provider</div>
          <div className="settings-card">
            {PROVIDERS.map(p => {
              const status = providerStatus?.[p.id]
              const isAvailable = p.id === 'auto' ? true : status?.available
              const isSelected  = selectedProvider === p.id
              return (
                <div
                  key={p.id}
                  className={`settings-row provider-row${isSelected ? ' selected' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleProviderChange(p.id)}
                >
                  <div className={`settings-icon-box ${p.color}`}>
                    <Cpu size={16} />
                  </div>
                  <div className="settings-text" style={{ flex: 1 }}>
                    <div className="settings-row-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {p.label}
                      {isSelected && (
                        <span style={{ fontSize: 10, background: 'var(--blue)', color: '#fff', borderRadius: 4, padding: '1px 6px', fontWeight: 600 }}>
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="settings-row-sub">
                      {p.id === 'auto' ? 'claude → gemini → ollama → mock' : p.desc}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {loadingProviders && p.id !== 'auto' ? (
                      <Loader size={14} style={{ color: 'var(--gray-400)', animation: 'spin 1s linear infinite' }} />
                    ) : p.id === 'auto' ? null : isAvailable ? (
                      <CheckCircle size={16} style={{ color: '#059669' }} />
                    ) : (
                      <XCircle size={16} style={{ color: '#dc2626' }} />
                    )}
                    <div
                      style={{
                        width: 18, height: 18, borderRadius: '50%',
                        border: `2px solid ${isSelected ? 'var(--blue)' : 'var(--gray-300)'}`,
                        background: isSelected ? 'var(--blue)' : 'transparent',
                        flexShrink: 0,
                      }}
                    />
                  </div>
                </div>
              )
            })}
            {providerStatus && (
              <div style={{ padding: '8px 16px 12px', fontSize: 11, color: 'var(--gray-500)', borderTop: '1px solid var(--gray-100)' }}>
                {Object.entries(providerStatus)
                  .filter(([k]) => k !== 'auto')
                  .map(([k, v]) => `${k}: ${v?.configured ? (v?.available ? '✓ ready' : '✗ unreachable') : '✗ no key'}`)
                  .join('  ·  ')}
              </div>
            )}
          </div>
        </div>

        {/* Connections */}
        <div className="settings-group">
          <div className="settings-group-title">Connections</div>
          <div className="settings-card">
            <SettingsRow
              iconCls="blue"
              icon={<Key size={16} />}
              title="bunq Account"
              sub="Connect via OAuth"
              action={
                <button
                  className="btn-settings-action"
                  onClick={() => toast('Redirects to bunq OAuth in production', { icon: '🔗' })}
                >
                  Connect <ExternalLink size={11} />
                </button>
              }
            />
          </div>
        </div>

        {/* Autonomous actions */}
        <div className="settings-group">
          <div className="settings-group-title">Autonomous actions</div>
          <div className="settings-card">
            <ToggleRow
              iconCls="red"
              icon={<Shield size={16} />}
              title="Auto-block on impulse"
              sub="Temporarily freeze card on high risk"
              on={prefs.autoBlock}
              onChange={() => toggle('autoBlock')}
            />
            <ToggleRow
              iconCls="green"
              icon={<Zap size={16} />}
              title="Auto-save boost"
              sub="Move surplus to savings on good days"
              on={prefs.autoSave}
              onChange={() => toggle('autoSave')}
            />
            <ToggleRow
              iconCls="amber"
              icon={<Bell size={16} />}
              title="Push notifications"
              sub="Alerts for actions and interventions"
              on={prefs.notifications}
              onChange={() => toggle('notifications')}
            />
          </div>
        </div>

        {/* Analysis */}
        <div className="settings-group">
          <div className="settings-group-title">Analysis</div>
          <div className="settings-card">
            <SettingsRow
              iconCls="blue"
              icon={<Zap size={16} />}
              title="Scan interval"
              sub="How often Aether analyses the camera"
              action={
                <select
                  className="settings-select"
                  value={prefs.interval}
                  onChange={e => setPrefs(p => ({ ...p, interval: +e.target.value }))}
                >
                  <option value={1}>1 second</option>
                  <option value={3}>3 seconds</option>
                  <option value={5}>5 seconds</option>
                  <option value={10}>10 seconds</option>
                </select>
              }
            />
            <SettingsRow
              iconCls="amber"
              icon={<Shield size={16} />}
              title="Risk threshold"
              sub="Minimum level to trigger intervention"
              action={
                <select
                  className="settings-select"
                  value={prefs.riskThreshold}
                  onChange={e => setPrefs(p => ({ ...p, riskThreshold: e.target.value }))}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              }
            />
          </div>
        </div>

        {/* About */}
        <div className="settings-group">
          <div className="settings-group-title">About</div>
          <div className="about-row">
            <div className="aether-orb small" />
            <div>
              <div className="about-name">bunq Aether</div>
              <div className="about-version">v1.0.0 · Hackathon 7.0</div>
              <div className="about-desc">
                Multimodal autonomous financial guardian. Built for bunq Hackathon 7.0.
              </div>
            </div>
          </div>
        </div>

        <div className="spacer" />
      </div>
    </div>
  )
}

function SettingsRow({ iconCls, icon, title, sub, action }) {
  return (
    <div className="settings-row">
      <div className={`settings-icon-box ${iconCls}`}>{icon}</div>
      <div className="settings-text">
        <div className="settings-row-title">{title}</div>
        <div className="settings-row-sub">{sub}</div>
      </div>
      <div className="settings-action-wrap">{action}</div>
    </div>
  )
}

function ToggleRow({ iconCls, icon, title, sub, on, onChange }) {
  return (
    <div className="settings-row" style={{ cursor: 'pointer' }} onClick={onChange}>
      <div className={`settings-icon-box ${iconCls}`}>{icon}</div>
      <div className="settings-text">
        <div className="settings-row-title">{title}</div>
        <div className="settings-row-sub">{sub}</div>
      </div>
      <button
        className={`toggle ${on ? 'on' : 'off'}`}
        onClick={e => { e.stopPropagation(); onChange() }}
      >
        <motion.div
          className="toggle-knob"
          animate={{ x: on ? 20 : 3 }}
          transition={{ type: 'spring', stiffness: 500, damping: 35 }}
        />
      </button>
    </div>
  )
}
