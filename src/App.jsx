import { useEffect } from 'react'
import AppRouter from './app/router'
import ApiAuthBridge from './components/auth/ApiAuthBridge'
import { AuthProvider } from './context/AuthContext'
import { DemoFlowProvider } from './context/DemoFlowContext'
import { applyTheme, getInitialTheme } from './lib/theme'

export default function App() {
  useEffect(() => {
    applyTheme(getInitialTheme())
  }, [])

  return (
    <AuthProvider>
      <DemoFlowProvider>
        <ApiAuthBridge />
        <AppRouter />
      </DemoFlowProvider>
    </AuthProvider>
  )
}