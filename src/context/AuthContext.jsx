import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { clearStoredAuth, fetchMe, getStoredAuth, login as apiLogin, logout as apiLogout, register as apiRegister } from '../lib/authApi'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading')
  const [session, setSession] = useState(null)

  const applySession = useCallback((me) => {
    setSession(me)
    setStatus('authenticated')
  }, [])

  const refreshSession = useCallback(async () => {
    const stored = getStoredAuth()
    if (!stored?.accessToken) {
      setSession(null)
      setStatus('anonymous')
      return null
    }
    try {
      const me = await fetchMe()
      applySession(me)
      return me
    } catch {
      clearStoredAuth()
      setSession(null)
      setStatus('anonymous')
      return null
    }
  }, [applySession])

  useEffect(() => {
    refreshSession()
  }, [refreshSession])

  const login = useCallback(
    async (params) => {
      const res = await apiLogin(params)
      const me = await fetchMe()
      applySession(me)
      return res
    },
    [applySession],
  )

  const register = useCallback(
    async (params) => {
      const res = await apiRegister(params)
      const me = await fetchMe()
      applySession(me)
      return res
    },
    [applySession],
  )

  const logout = useCallback(() => {
    apiLogout()
    setSession(null)
    setStatus('anonymous')
  }, [])

  const value = useMemo(
    () => ({
      status,
      session,
      user: session?.user ?? null,
      tenant: session?.tenant ?? getStoredAuth()?.tenantKey ?? null,
      tenantName: session?.tenantName ?? null,
      role: session?.role ?? null,
      login,
      register,
      logout,
      refreshSession,
    }),
    [status, session, login, register, logout, refreshSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
