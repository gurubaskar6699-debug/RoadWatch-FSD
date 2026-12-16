import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { fetchCurrentOperator, loginOperator, logoutOperator } from '../api/auth'
import { configureApiAuth } from '../api/client'
import {
  classifyAuthError,
  clearStoredOperatorToken,
  createSessionRestoreDeduper,
  isPlausibleJwtToken,
  isValidOperatorProfile,
  readStoredOperatorToken,
  writeStoredOperatorToken,
} from './authSession'

const AuthContext = createContext(null)

const strictModeRestoreDeduper = createSessionRestoreDeduper()

export function AuthProvider({ children }) {
  const initialToken = readStoredOperatorToken()
  const [token, setToken] = useState(initialToken)
  const [operator, setOperator] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(initialToken))
  const [authError, setAuthError] = useState(null)

  const tokenRef = useRef(initialToken)
  tokenRef.current = token

  const clearSessionState = useCallback((nextError = null) => {
    clearStoredOperatorToken()
    tokenRef.current = null
    setToken(null)
    setOperator(null)
    setAuthError(nextError)
  }, [])

  const handleUnauthorizedResponse = useCallback(
    ({ status, detail }) => {
      const classified = classifyAuthError({ status, detail, isNetworkError: false })
      if (classified.shouldClearSession) {
        clearSessionState(classified.message)
      }
    },
    [clearSessionState]
  )

  useEffect(() => {
    configureApiAuth({
      getToken: () => tokenRef.current,
      onUnauthorized: handleUnauthorizedResponse,
    })
    return () => {
      configureApiAuth({ getToken: () => null, onUnauthorized: null })
    }
  }, [handleUnauthorizedResponse])

  const restoreSession = useCallback(async () => {
    const storedToken = readStoredOperatorToken()
    if (!storedToken) {
      clearSessionState(null)
      setIsLoading(false)
      return { ok: false, operator: null }
    }

    tokenRef.current = storedToken
    setToken(storedToken)
    setIsLoading(true)

    try {
      const profile = await strictModeRestoreDeduper.run(storedToken, async () =>
        fetchCurrentOperator()
      )
      if (!isValidOperatorProfile(profile)) {
        clearSessionState('Invalid operator profile received from server.')
        return { ok: false, operator: null }
      }
      setOperator(profile)
      setAuthError(null)
      return { ok: true, operator: profile }
    } catch (error) {
      const classified = classifyAuthError(error)
      if (classified.shouldClearSession) {
        clearSessionState(classified.message)
      } else {
        setOperator(null)
        setAuthError(classified.message)
      }
      return { ok: false, operator: null, error: classified.message, kind: classified.kind }
    } finally {
      setIsLoading(false)
    }
  }, [clearSessionState])

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  const login = useCallback(
    async (username, password) => {
      const cleanedUsername = typeof username === 'string' ? username.trim() : ''
      if (!cleanedUsername || typeof password !== 'string' || !password) {
        const msg = 'Username and password are required.'
        setAuthError(msg)
        return { ok: false, error: msg }
      }

      setIsLoading(true)
      setAuthError(null)
      try {
        const result = await loginOperator(cleanedUsername, password)
        if (!result || !isPlausibleJwtToken(result.access_token) || !isValidOperatorProfile(result.operator)) {
          const msg = 'Invalid authentication payload received from server.'
          clearSessionState(msg)
          return { ok: false, error: msg }
        }

        const nextToken = result.access_token.trim()
        writeStoredOperatorToken(nextToken)
        tokenRef.current = nextToken
        setToken(nextToken)
        setOperator(result.operator)
        setAuthError(null)
        return { ok: true, operator: result.operator }
      } catch (error) {
        const classified = classifyAuthError(error)
        setAuthError(classified.message)
        return {
          ok: false,
          error: classified.message,
          status: error?.status || 0,
          isNetworkError: Boolean(error?.isNetworkError),
          retryAfter: error?.retryAfter || null,
        }
      } finally {
        setIsLoading(false)
      }
    },
    [clearSessionState]
  )

  const logout = useCallback(async () => {
    const activeToken = tokenRef.current
    setIsLoading(true)
    try {
      if (activeToken) {
        await logoutOperator()
      }
    } catch {
      // Clear local session regardless of server revocation errors
    } finally {
      clearSessionState(null)
      setIsLoading(false)
    }
    return { ok: true }
  }, [clearSessionState])

  const clearAuthError = useCallback(() => setAuthError(null), [])

  const value = useMemo(
    () => ({
      operator,
      token,
      isAuthenticated: Boolean(token && operator),
      isAdmin: operator?.role === 'admin',
      isLoading,
      authError,
      clearAuthError,
      login,
      logout,
      restoreSession,
    }),
    [operator, token, isLoading, authError, clearAuthError, login, logout, restoreSession]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
