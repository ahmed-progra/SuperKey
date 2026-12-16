import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { ErrorState } from './shared/ui'

// A render-time throw shows a retry screen instead of a blank page.
class Boundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    return this.state.error
      ? <div className="px-5 pt-16"><ErrorState onRetry={() => location.reload()} /></div>
      : this.props.children
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Boundary><App /></Boundary>
    </BrowserRouter>
  </StrictMode>,
)
