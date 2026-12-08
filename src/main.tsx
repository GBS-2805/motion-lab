import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './App'
import { applyStoredTheme } from './lib/theme'
import './styles.css'

/* A choice made in the lab's header applies to every page, including a reload. */
applyStoredTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
