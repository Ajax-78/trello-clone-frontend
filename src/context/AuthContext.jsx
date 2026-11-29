import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('flowboard_user') || 'null') } catch { return null }
  })

  const saveSession = (data) => {
    localStorage.setItem('access_token', data.access)
    localStorage.setItem('refresh_token', data.refresh)
    if (data.user) {
      localStorage.setItem('flowboard_user', JSON.stringify(data.user))
      setUser(data.user)
    }
  }

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login/', credentials)
    saveSession(data)
    return data
  }

  const register = async (details) => {
    await api.post('/auth/register/', details)
    return login({ username: details.username, password: details.password })
  }

  const logout = async () => {
    const refresh = localStorage.getItem('refresh_token')
    try { if (refresh) await api.post('/auth/logout/', { refresh }) } catch { /* local logout still proceeds */ }
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('flowboard_user')
    setUser(null)
  }

  useEffect(() => {
    const onExpired = () => {
      localStorage.removeItem('flowboard_user')
      setUser(null)
    }
    window.addEventListener('flowboard:session-expired', onExpired)
    return () => window.removeEventListener('flowboard:session-expired', onExpired)
  }, [])

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user && localStorage.getItem('access_token')),
    login,
    register,
    logout,
  }), [user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
