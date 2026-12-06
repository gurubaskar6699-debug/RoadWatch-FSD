import React from 'react'
import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import { useMediaQuery } from '../../hooks/useAnimations'
import {
  LayoutDashboard, Map, Wallet, Bot, ClipboardList, AlertOctagon, ChevronLeft, ChevronRight
} from 'lucide-react'

const sidebarItems = [
  { to: '/', label: 'Dashboard Overview', icon: LayoutDashboard },
  { to: '/live-map', label: 'Live Road Map', icon: Map },
  { to: '/budget', label: 'Budget Transparency', icon: Wallet },
  { to: '/roadwatch-ai', label: 'RoadWatch AI', icon: Bot },
  { to: '/my-reports', label: 'My Reports', icon: ClipboardList },
  { to: '/roadsos', label: 'RoadSoS', icon: AlertOctagon },
]

export default function Sidebar({ collapsed, onToggle }) {
  const { isDark } = useTheme()
  const isMobile = useMediaQuery('(max-width: 1024px)')

  if (isMobile) return null

  return (
    <motion.aside
      initial={{ x: -20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
      className="fixed left-4 top-24 bottom-4 z-30 flex flex-col"
      style={{
        width: collapsed ? '72px' : '240px',
        transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <div
        className="flex-1 rounded-2xl p-3 flex flex-col gap-2 overflow-hidden"
        style={{
          background: isDark
            ? 'rgba(15, 23, 42, 0.8)'
            : 'rgba(255, 255, 255, 0.8)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(0,0,0,0.05)'}`,
          boxShadow: isDark
            ? '0 8px 32px rgba(0,0,0,0.4)'
            : '0 8px 32px rgba(0,0,0,0.08)',
        }}
      >
        <div className="flex-1 flex flex-col gap-1 mt-2">
          {sidebarItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className="group relative"
              title={collapsed ? label : undefined}
            >
              {({ isActive }) => (
                <div
                  className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-300 ${
                    collapsed ? 'justify-center' : ''
                  }`}
                  style={{
                    background: isActive
                      ? isDark
                        ? 'rgba(255, 122, 26, 0.12)'
                        : 'rgba(255, 107, 0, 0.08)'
                      : 'transparent',
                    color: isActive ? 'var(--accent-orange)' : 'var(--text-secondary)',
                  }}
                >
                  {isActive && (
                    <motion.div
                      layoutId="sidebar-indicator"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-8 rounded-r-full"
                      style={{ background: 'var(--accent-orange)' }}
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  {!collapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-sm font-medium whitespace-nowrap"
                    >
                      {label}
                    </motion.span>
                  )}
                  {/* Hover glow */}
                  <div
                    className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                    style={{
                      background: isDark
                        ? 'rgba(56, 189, 248, 0.04)'
                        : 'rgba(37, 99, 235, 0.04)',
                    }}
                  />
                </div>
              )}
            </NavLink>
          ))}
        </div>

        {/* Collapse Toggle */}
        <button
          onClick={onToggle}
          className="flex items-center justify-center w-full py-2 rounded-xl transition-all duration-300"
          style={{
            color: 'var(--text-secondary)',
            background: isDark ? 'rgba(56, 189, 248, 0.05)' : 'rgba(37, 99, 235, 0.04)',
          }}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>
    </motion.aside>
  )
}
