import React, { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import { useAuth } from '../../context/AuthContext'
import { useScrollPosition } from '../../hooks/useAnimations'
import {
  LayoutDashboard, Map, Wallet, Sun, Moon, Menu, X, Shield, Bot, ClipboardList, AlertOctagon, LogOut, UserCheck
} from 'lucide-react'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/live-map', label: 'Live Road Map', icon: Map },
  { to: '/budget', label: 'Budget Transparency', icon: Wallet },
  { to: '/roadwatch-ai', label: 'RoadWatch AI', icon: Bot },
  { to: '/my-reports', label: 'My Reports', icon: ClipboardList },
  { to: '/roadsos', label: 'RoadSoS', icon: AlertOctagon },
]

export default function Navbar() {
  const { isDark, toggleTheme } = useTheme()
  const { operator, isAuthenticated, isAdmin, logout } = useAuth()
  const scrollY = useScrollPosition()
  const [mobileOpen, setMobileOpen] = useState(false)
  const isScrolled = scrollY > 20

  return (
    <>
      <motion.nav
        initial={{ y: -80 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? 'shadow-lg'
            : ''
        }`}
        style={{
          background: isScrolled
            ? (isDark ? 'rgba(7, 17, 31, 0.95)' : 'rgba(244, 247, 251, 0.95)')
            : (isDark ? 'rgba(7, 17, 31, 0.6)' : 'rgba(244, 247, 251, 0.6)'),
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderBottom: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(0,0,0,0.05)'}`,
        }}
      >
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-[72px]">
            {/* Logo */}
            <NavLink to="/" className="flex items-center gap-3 group" aria-label="RoadWatch-FSD Home">
              <div className="relative">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: 'linear-gradient(135deg, #FF6B00, #FF7A1A)',
                    boxShadow: isDark ? '0 0 20px rgba(255, 122, 26, 0.3)' : '0 4px 12px rgba(255, 107, 0, 0.25)'
                  }}
                >
                  <Shield className="w-5 h-5 text-white" strokeWidth={2.5} />
                </div>
              </div>
              <div className="hidden sm:block whitespace-nowrap">
                <h1 className="text-lg font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  RoadWatch<span style={{ color: 'var(--accent-orange)' }}>-FSD</span>
                </h1>
                <p className="text-[10px] font-medium tracking-widest uppercase" style={{ color: 'var(--text-secondary)' }}>
                  Smart City Platform
                </p>
              </div>
            </NavLink>

            {/* Desktop Nav */}
            <div className="hidden lg:flex items-center gap-1">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `relative flex items-center gap-1.5 xl:gap-2 px-2.5 xl:px-4 py-2 rounded-xl text-xs xl:text-sm font-medium whitespace-nowrap transition-all duration-300 ${
                      isActive
                        ? ''
                        : 'hover:bg-[var(--glow-color)]'
                    }`
                  }
                  style={({ isActive }) => ({
                    color: isActive ? 'var(--accent-orange)' : 'var(--text-secondary)',
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <Icon className="w-4 h-4" />
                      <span>{label}</span>
                      {isActive && (
                        <motion.div
                          layoutId="navbar-indicator"
                          className="absolute bottom-0 left-4 right-4 h-[2px] rounded-full"
                          style={{ background: 'var(--accent-orange)' }}
                          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-2">
              {isAuthenticated && operator && (
                <div
                  className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs"
                  style={{
                    background: isDark ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.25)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="font-semibold max-w-[110px] truncate">{operator.username}</span>
                  <span
                    className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full"
                    style={{
                      background: isAdmin ? 'rgba(255, 122, 26, 0.18)' : 'rgba(59, 130, 246, 0.16)',
                      color: isAdmin ? '#FF7A1A' : '#3B82F6',
                    }}
                  >
                    {operator.role}
                  </span>
                  <button
                    type="button"
                    onClick={logout}
                    aria-label="Sign out operator"
                    title="Sign out"
                    className="p-1 rounded-lg text-secondary hover:text-primary cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Theme Toggle */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={toggleTheme}
                className="w-10 h-10 rounded-xl flex items-center justify-center transition-colors duration-300"
                style={{
                  background: isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(37, 99, 235, 0.08)',
                  color: isDark ? '#38BDF8' : '#2563EB',
                }}
                aria-label="Toggle theme"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={isDark ? 'dark' : 'light'}
                    initial={{ rotate: -90, opacity: 0 }}
                    animate={{ rotate: 0, opacity: 1 }}
                    exit={{ rotate: 90, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                  </motion.div>
                </AnimatePresence>
              </motion.button>

              {/* Mobile/Tablet Menu Button */}
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setMobileOpen(!mobileOpen)}
                className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
                style={{
                  background: isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(37, 99, 235, 0.08)',
                  color: 'var(--text-primary)',
                }}
                aria-label="Toggle menu"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </motion.button>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-x-0 top-16 z-40 lg:hidden p-4"
            style={{
              background: isDark ? 'rgba(7, 17, 31, 0.98)' : 'rgba(244, 247, 251, 0.98)',
              backdropFilter: 'blur(20px)',
              borderBottom: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(0,0,0,0.05)'}`,
            }}
          >
            <div className="flex flex-col gap-1">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200`
                  }
                  style={({ isActive }) => ({
                    color: isActive ? 'var(--accent-orange)' : 'var(--text-secondary)',
                    background: isActive
                      ? (isDark ? 'rgba(255, 122, 26, 0.1)' : 'rgba(255, 107, 0, 0.08)')
                      : 'transparent',
                  })}
                >
                  <Icon className="w-5 h-5" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
