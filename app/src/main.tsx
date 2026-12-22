import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const localHosts = new Set(['localhost', '127.0.0.1', '::1'])
document.title = localHosts.has(window.location.hostname)
  ? 'WritingIDE (Local)'
  : 'WritingIDE'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
