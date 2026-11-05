import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import type { AuthUser } from '../types/auth'
import { tokenStorage } from '../utils/tokenStorage'

interface AuthContextType {
  user: AuthUser | null
  isAuthenticated: boolean
  login: (user: AuthUser, token: string) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

const USER_STORAGE_KEY = 'conference_ai_user'

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const stored = localStorage.getItem(USER_STORAGE_KEY)
      const token = tokenStorage.get()
      if (stored && token) {
        return JSON.parse(stored) as AuthUser
      }
    } catch {
      // ignore parsing errors
    }
    // Return null if not authenticated — prevents unwanted auto-login upon page refresh
    return null
  })

  const isAuthenticated = !!user

  const login = useCallback((authUser: AuthUser, token: string) => {
    setUser(authUser)
    tokenStorage.set(token)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(authUser))
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    tokenStorage.remove()
    localStorage.removeItem(USER_STORAGE_KEY)
  }, [])

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === USER_STORAGE_KEY) {
        if (e.newValue) {
          try {
            setUser(JSON.parse(e.newValue))
          } catch {
            setUser(null)
          }
        } else {
          setUser(null)
        }
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
