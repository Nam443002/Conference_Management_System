import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './components/ui/ToastProvider'
import { AuthProvider } from './contexts/AuthContext'
import { AppRouter } from './routes/AppRouter'

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

export default App
