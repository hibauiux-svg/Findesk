import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { StoreProvider } from './store'
import AuthSync from './lib/AuthSync'
import './styles.css'
import './layout.css'
import './theme.css'
import './dashboard/theme-dash.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <AuthSync />
        <App />
      </StoreProvider>
    </BrowserRouter>
  </StrictMode>,
)
