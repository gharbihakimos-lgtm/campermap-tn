import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initializeGoogleAuth } from './services/googleAuth'

if (import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID) {
  void initializeGoogleAuth().catch(() => undefined)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
