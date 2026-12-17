import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button, EmptyState } from './ui'
import { AlertIcon } from './icons'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="px-5 pt-16">
          <EmptyState
            heading
            icon={<AlertIcon size={28} />}
            title="حدث خطأ غير متوقع"
            body="تعذّر عرض هذه الصفحة. يمكنك إعادة المحاولة أو العودة للبداية."
          >
            <Button
              size="sm"
              onClick={() => {
                this.setState({ hasError: false })
                window.location.assign('/')
              }}
            >
              العودة للبداية
            </Button>
          </EmptyState>
        </div>
      )
    }
    return this.props.children
  }
}
