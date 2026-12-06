import React from 'react'
import { motion } from 'framer-motion'

export default function GlassPanel({ children, className = '', padding = 'p-6', ...props }) {
  return (
    <motion.div
      className={`glass-card ${padding} ${className}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
      {...props}
    >
      {children}
    </motion.div>
  )
}
