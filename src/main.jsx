// Entry point: React starts here and draws <App /> inside <div id="root">.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'           // enables page URLs like /student/rooms
import { AuthProvider } from './contexts/AuthContext'       // who is logged in
import { ToastProvider } from './contexts/ToastContext'     // pop-up messages
import App from './App'
import './index.css'                                        // Tailwind + theme

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
