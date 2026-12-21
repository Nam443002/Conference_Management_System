import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authApi } from '../api/authApi'
import { normalizeRole, pickPrimaryRole, type AuthUser } from '../types/auth'
import { tokenStorage } from '../utils/tokenStorage'

interface AuthContextType {
  user: AuthUser | null
  isAuthenticated: boolean
  login: (user: AuthUser, token: string) => void
  updateUser: (user: AuthUser) => void
  refreshUser: () => Promise<AuthUser | null>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

const USER_STORAGE_KEY = 'conference_ai_user'

function isTokenStructurallyValidAndUnexpired(token: string | null): boolean {
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 3) return false
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const payload = JSON.parse(atob(padded)) as { exp?: number }
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return false
    }
    return true
  } catch {
    return false
  }
}

function normalizeStoredUser(raw: AuthUser): AuthUser {
  const rawRoles = Array.isArray(raw.roles) && raw.roles.length > 0
    ? raw.roles
    : raw.role
    ? [raw.role]
    : ['Author']
  const normalizedRoles = Array.from(new Set(rawRoles.map((r) => normalizeRole(r))))
  return {
    ...raw,
    roles: normalizedRoles,
    role: pickPrimaryRole(normalizedRoles),
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const stored = localStorage.getItem(USER_STORAGE_KEY)
      const token = tokenStorage.get()
      if (stored && isTokenStructurallyValidAndUnexpired(token)) {
        return normalizeStoredUser(JSON.parse(stored) as AuthUser)
      }
      if (stored || token) {
        tokenStorage.remove()
        localStorage.removeItem(USER_STORAGE_KEY)
      }
    } catch {
      tokenStorage.remove()
      localStorage.removeItem(USER_STORAGE_KEY)
    }
    return null
  })

  const isAuthenticated = !!user

  const login = useCallback((authUser: AuthUser, token: string) => {
    const normalized = normalizeStoredUser(authUser)
    setUser(normalized)
    tokenStorage.set(token)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalized))
  }, [])

  const updateUser = useCallback((authUser: AuthUser) => {
    const normalized = normalizeStoredUser(authUser)
    setUser(normalized)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalized))
  }, [])

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!tokenStorage.get()) return null
    const freshUser = await authApi.getMe()
    const normalized = normalizeStoredUser(freshUser)
    setUser(normalized)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalized))
    return normalized
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    tokenStorage.remove()
    localStorage.removeItem(USER_STORAGE_KEY)
  }, [])

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === USER_STORAGE_KEY) {
        if (e.newValue && isTokenStructurallyValidAndUnexpired(tokenStorage.get())) {
          try {
            setUser(normalizeStoredUser(JSON.parse(e.newValue) as AuthUser))
          } catch {
            setUser(null)
          }
        } else {
          setUser(null)
        }
      }
    }

    const handleUnauthorized = () => {
      setUser(null)
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener('conferenceai:unauthorized', handleUnauthorized)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('conferenceai:unauthorized', handleUnauthorized)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, updateUser, refreshUser, logout }}>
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
