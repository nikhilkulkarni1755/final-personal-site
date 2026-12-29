import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
)

// Only take over ready-made HTML that was made for this address (see scripts/prerender.mjs)
if (root.dataset.path === location.pathname) hydrateRoot(root, app)
else createRoot(root).render(app)
