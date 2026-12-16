import React, { useState } from 'react'
import { AlertCircle, Eye, EyeOff, KeyRound, LogIn, LogOut, ShieldCheck, UserCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function OperatorLoginCard() {
  const { operator, isAuthenticated, isAdmin, isLoading, authError, clearAuthError, login, logout } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLocalError(null)
    clearAuthError()

    const trimmedUser = username.trim()
    if (!trimmedUser || !password) {
      setLocalError('Please enter both operator username and password.')
      return
    }

    const res = await login(trimmedUser, password)
    if (res?.ok) {
      setPassword('')
      setShowPassword(false)
    } else if (res?.retryAfter) {
      setLocalError(`${res.error} Retry after ${res.retryAfter}s.`)
    }
  }

  if (isAuthenticated && operator) {
    return (
      <div
        className="glass-card p-4 flex flex-wrap items-center justify-between gap-3 border"
        style={{ borderColor: 'rgba(16, 185, 129, 0.3)' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10B981' }}
          >
            <UserCheck size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                {operator.display_name}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                @{operator.username}
              </span>
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{
                  background: isAdmin ? 'rgba(255, 122, 26, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                  color: isAdmin ? '#FF7A1A' : '#3B82F6',
                }}
              >
                {operator.role}
              </span>
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Authenticated session active — triage, dispatch coordination, and audit attribution enabled.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          disabled={isLoading}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer hover:bg-white/5 disabled:opacity-50"
          style={{ borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
        >
          <LogOut size={14} />
          {isLoading ? 'Signing Out...' : 'Sign Out'}
        </button>
      </div>
    )
  }

  const displayedError = localError || authError

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(255, 122, 26, 0.14)', color: '#FF7A1A' }}
          >
            <KeyRound size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              Operator &amp; Command Sign-In
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500">
                Protected Actions
              </span>
            </h3>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Public accident reporting, incident viewing, and facility routing remain open. Operator sign-in is required for triage and dispatch actions.
            </p>
          </div>
        </div>
      </div>

      {displayedError && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2"
          style={{
            background: 'rgba(239, 68, 68, 0.1)',
            borderColor: 'rgba(239, 68, 68, 0.35)',
            color: '#EF4444',
          }}
        >
          <AlertCircle size={14} className="flex-shrink-0" />
          <span>{displayedError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <div>
          <label
            htmlFor="roadsos-operator-username"
            className="block text-[11px] font-semibold mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Operator Username
          </label>
          <input
            id="roadsos-operator-username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value)
              if (localError) setLocalError(null)
              if (authError) clearAuthError()
            }}
            placeholder="Enter operator username"
            disabled={isLoading}
            className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
            style={{
              background: 'var(--bg-main)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        <div>
          <label
            htmlFor="roadsos-operator-password"
            className="block text-[11px] font-semibold mb-1"
            style={{ color: 'var(--text-secondary)' }}
          >
            Password
          </label>
          <div className="relative">
            <input
              id="roadsos-operator-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (localError) setLocalError(null)
                if (authError) clearAuthError()
              }}
              placeholder="Enter password"
              disabled={isLoading}
              className="w-full px-3 py-2 pr-9 rounded-xl border text-xs outline-none"
              style={{
                background: 'var(--bg-main)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary hover:text-primary cursor-pointer"
            >
              {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 h-[34px]"
          style={{ background: 'linear-gradient(135deg, #FF6B00, #FF7A1A)' }}
        >
          {isLoading ? (
            <>
              <ShieldCheck size={14} className="animate-pulse" />
              Signing In...
            </>
          ) : (
            <>
              <LogIn size={14} />
              Operator Sign In
            </>
          )}
        </button>
      </form>
    </div>
  )
}
