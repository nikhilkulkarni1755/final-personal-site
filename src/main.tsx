import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'

// After an update, a page that was already open asks for files that are gone. Loading it again gets the new ones.
addEventListener('vite:preloadError', () => {
  if (Date.now() - Number(sessionStorage.reloadedAt ?? 0) < 10_000) return;
  sessionStorage.reloadedAt = Date.now();
  location.reload();
});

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
