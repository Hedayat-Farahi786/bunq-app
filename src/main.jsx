import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import './styles/globals.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: '#0d1f3c',
            color: '#e2e8f0',
            border: '1px solid rgba(0, 212, 255, 0.3)',
            borderRadius: '12px',
            fontSize: '14px',
            fontFamily: 'Inter, sans-serif',
          },
          success: { iconTheme: { primary: '#00ff88', secondary: '#0a0e1a' } },
          error: { iconTheme: { primary: '#ff4757', secondary: '#0a0e1a' } },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
)
