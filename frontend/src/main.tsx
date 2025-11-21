// frontend/src/main.tsx
// React 应用入口

import React from 'react'
import ReactDOM from 'react-dom/client'
import BookingPage from './pages/BookingPage'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BookingPage />
  </React.StrictMode>,
)
