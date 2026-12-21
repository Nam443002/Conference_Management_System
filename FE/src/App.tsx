import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { ToastProvider } from './components/ui/ToastProvider'
import { AuthProvider } from './contexts/AuthContext'
import { AppRouter } from './routes/AppRouter'

function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}

export default App
