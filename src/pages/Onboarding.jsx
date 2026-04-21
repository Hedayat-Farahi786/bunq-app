import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { Eye, Mic, Shield, ChevronRight } from 'lucide-react'

const SLIDES = [
  {
    bg:    'linear-gradient(135deg, #eff6ff 0%, #ede9fe 100%)',
    emoji: null,
    icon:  <div className="aether-orb" style={{ width: 64, height: 64 }} />,
    title: 'Meet Aether',
    desc:  'Your autonomous financial guardian. It watches, listens, and acts — so you never make a bad money decision again.',
    dot:   '#1a56db',
  },
  {
    bg:    'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
    emoji: null,
    icon:  <Eye size={36} color="#059669" />,
    title: 'Aether Mode',
    desc:  'Point your camera at receipts, price tags, menus, or stores. Real-time financial insights overlaid on what you see.',
    dot:   '#059669',
  },
  {
    bg:    'linear-gradient(135deg, #fefce8 0%, #fef3c7 100%)',
    emoji: null,
    icon:  <Mic size={36} color="#d97706" />,
    title: 'Just Speak',
    desc:  '"Split dinner with Emma." "Move €200 to savings." "Am I overspending?" Aether understands and acts instantly.',
    dot:   '#d97706',
  },
  {
    bg:    'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)',
    emoji: null,
    icon:  <Shield size={36} color="#dc2626" />,
    title: 'Always Protected',
    desc:  "Aether detects impulse buying, blocks your card, moves money to safety — with one-tap undo on everything.",
    dot:   '#dc2626',
  },
]

export default function Onboarding() {
  const navigate = useNavigate()
  const [slide, setSlide] = useState(0)

  const next = () => {
    if (slide < SLIDES.length - 1) setSlide(s => s + 1)
    else navigate('/')
  }

  const s = SLIDES[slide]

  return (
    <div className="onboarding">
      <button className="onboarding-skip" onClick={() => navigate('/')}>Skip</button>

      <AnimatePresence mode="wait">
        <motion.div
          key={slide}
          className="onboarding-slide"
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.28 }}
        >
          <div
            className="slide-graphic"
            style={{ background: s.bg }}
          >
            {s.icon}
          </div>
          <h1 className="slide-title">{s.title}</h1>
          <p className="slide-desc">{s.desc}</p>
        </motion.div>
      </AnimatePresence>

      <div className="onboarding-footer">
        <div className="step-dots">
          {SLIDES.map((sl, i) => (
            <div
              key={i}
              className={`step-dot ${i === slide ? 'active' : ''}`}
              style={i === slide ? { background: sl.dot } : {}}
              onClick={() => setSlide(i)}
            />
          ))}
        </div>

        <motion.button
          className="btn-onboard-next"
          onClick={next}
          whileTap={{ scale: 0.97 }}
        >
          {slide === SLIDES.length - 1 ? 'Get started' : 'Continue'}
          <ChevronRight size={18} />
        </motion.button>
      </div>
    </div>
  )
}
