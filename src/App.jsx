import React, { Suspense, lazy } from 'react'
import { Routes, Route, NavLink } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import Layout from './components/layout/Layout'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const LiveRoadMap = lazy(() => import('./pages/LiveRoadMap'))
const BudgetTransparency = lazy(() => import('./pages/BudgetTransparency'))
const RoadWatchAI = lazy(() => import('./pages/RoadWatchAI'))
const MyReports = lazy(() => import('./pages/MyReports'))
const RoadSoS = lazy(() => import('./pages/RoadSoS'))

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-[var(--accent-orange)] border-t-transparent animate-spin" />
        <span className="text-xs font-medium text-secondary">Loading RoadWatch module...</span>
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="glass-card p-10 text-center max-w-md mx-auto mt-16">
      <h2 className="text-2xl font-bold mb-2 text-primary">404 — Route Not Found</h2>
      <p className="text-sm text-secondary mb-6">
        The smart-city monitoring view you requested does not exist.
      </p>
      <NavLink
        to="/"
        className="inline-flex items-center px-5 py-2.5 rounded-xl text-xs font-bold text-white"
        style={{ background: 'linear-gradient(135deg, #FF6B00, #FF7A1A)' }}
      >
        Return to Dashboard
      </NavLink>
    </div>
  )
}

export default function App() {
  return (
    <AnimatePresence mode="wait">
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/live-map" element={<LiveRoadMap />} />
            <Route path="/budget" element={<BudgetTransparency />} />
            <Route path="/roadwatch-ai" element={<RoadWatchAI />} />
            <Route path="/my-reports" element={<MyReports />} />
            <Route path="/roadsos" element={<RoadSoS />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </AnimatePresence>
  )
}
