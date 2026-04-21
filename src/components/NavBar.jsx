import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { LayoutDashboard, Eye, List, Settings } from 'lucide-react'
import { useAetherStore } from '../store/aetherStore'

const LINKS = [
  { to: '/',        icon: LayoutDashboard, label: 'Home'     },
  { to: '/aether',  icon: Eye,             label: 'Aether'   },
  { to: '/log',     icon: List,            label: 'Log'      },
  { to: '/settings',icon: Settings,        label: 'Settings' },
]

export default function NavBar() {
  const location = useLocation()
  const { actionLog, aetherActive } = useAetherStore()

  if (location.pathname === '/onboarding') return null

  const pendingCount = actionLog.filter(a => a.status === 'executing').length

  return (
    <nav className="nav-bar">
      {/* Desktop logo */}
      <div className="nav-logo" style={{ display: 'none' }} id="nav-logo-desktop">
        <div className="aether-orb small" />
        <span className="nav-logo-text">bunq <span>Aether</span></span>
      </div>

      {LINKS.map(link => {
        const Icon = link.icon
        const active = location.pathname === link.to
        return (
          <NavLink
            key={link.to}
            to={link.to}
            className={`nav-item ${active ? 'active' : ''}`}
          >
            <div className="nav-icon-wrap">
              <Icon size={22} strokeWidth={active ? 2.2 : 1.8} />
              {link.to === '/aether' && aetherActive && (
                <span className="nav-aether-dot" />
              )}
              {link.to === '/log' && pendingCount > 0 && (
                <span className="nav-badge">{pendingCount}</span>
              )}
            </div>
            <span className="nav-label">{link.label}</span>
            {active && (
              <motion.div
                className="nav-active-dot"
                layoutId="nav-active-dot"
                transition={{ type: 'spring', stiffness: 400, damping: 35 }}
              />
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}
