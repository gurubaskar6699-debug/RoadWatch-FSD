import React, { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useRoadWatch } from '../context/RoadWatchContext'
import GlassPanel from '../components/ui/GlassPanel'
import {
  Bot, User, Send, Paperclip, Mic, Sparkles, RefreshCw, Cpu,
  Camera, ShieldAlert, MicOff, Image as ImageIcon, ArrowRight
} from 'lucide-react'
import {
  aiCategories,
  initialAiMessages,
  predictedHighRiskRoads,
  realTimeAnomalies,
  budgetOverview,
  contractors
} from '../data/mockData'

const CATEGORY_SUGGESTIONS = {
  defect: [
    'Report a severe pothole on MG Road Main St.',
    'Report waterlogging near Whitefield bus station.',
    'Analyze road crack severity in Koramangala.',
    'Log a broken speed breaker on BTM Layout.',
  ],
  traffic: [
    'Check congestion risk on Outer Ring Road.',
    'Which corridors have critical traffic density?',
    'Analyze Silk Board flyover swerve anomalies.',
    'Check safety score for Indiranagar Ward.',
  ],
  budget: [
    'Summarize total road safety budget utilization.',
    'Which contractor is assigned to HSR Layout repairs?',
    'List delayed contractors requiring audit.',
    'Compare district spending efficiency.',
  ],
  query: [
    'What is the current City Safety Score?',
    'Explain how AI defect severity is rated.',
    'How fast are emergency teams dispatched?',
    'Show today’s live camera anomaly summary.',
  ],
}

export default function RoadWatchAI() {
  const { isDark } = useTheme()
  const { addReport, reports } = useRoadWatch()
  const [activeCategory, setActiveCategory] = useState('defect')
  const [messages, setMessages] = useState(initialAiMessages)
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [attachedImage, setAttachedImage] = useState(null)

  const messagesEndRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setAttachedImage(reader.result)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleSendMessage = (textToSend = inputValue, isImg = attachedImage !== null) => {
    const text = textToSend.trim()
    if (!text && !isImg) return

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: text || 'Uploaded a road image for defect analysis.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      image: isImg ? attachedImage : null,
    }

    const currentImg = attachedImage
    setMessages((prev) => [...prev, userMsg])
    setInputValue('')
    setAttachedImage(null)
    setIsTyping(true)

    setTimeout(() => {
      let aiText = ''
      let linkedReportId = null
      const lowerText = text.toLowerCase()

      if (isImg || currentImg) {
        const created = addReport({
          area: text ? text.slice(0, 60) : 'Sector 4 Main Corridor (AI Vision)',
          issueType: 'Surface Damage',
          severity: 'high',
          contractor: 'GreenPath Constructions',
          description: text || 'AI vision detected severe alligator crack network (~12m span, 2.1 in depth).',
          reporter: 'RoadWatch AI Vision',
        })
        linkedReportId = created.id
        aiText = `Vision Analysis Complete:\n• Detected: Alligator crack network (~12m span, avg depth 2.1 in)\n• Severity Rating: HIGH\n• Auto-Assigned Contractor: GreenPath Constructions\n• Logged Report ID: ${created.id}\n\nThis incident is now live on the Road Map and My Reports ledger.`
      } else if (
        lowerText.includes('accident') ||
        lowerText.includes('crash') ||
        lowerText.includes('collision') ||
        lowerText.includes('pothole') ||
        lowerText.includes('report') ||
        lowerText.includes('waterlogging') ||
        lowerText.includes('breaker') ||
        lowerText.includes('log')
      ) {
        const issueType =
          lowerText.includes('accident') ||
          lowerText.includes('crash') ||
          lowerText.includes('collision')
            ? 'Road Accident'
            : lowerText.includes('waterlogging')
            ? 'Waterlogging'
            : lowerText.includes('breaker')
            ? 'Traffic Hazard'
            : lowerText.includes('crack')
            ? 'Surface Damage'
            : 'Pothole Cluster'
        const severity =
          issueType === 'Road Accident' ||
          lowerText.includes('severe') ||
          lowerText.includes('critical')
            ? 'critical'
            : 'high'
        const areaMatch = text.match(/(?:on|at|in|near)\s+([^.?!]+)/i)
        const area = areaMatch ? areaMatch[1].trim() : 'MG Road Junction (Sector 2)'

        const created = addReport({
          area,
          issueType,
          severity,
          contractor: 'RoadTech Solutions',
          description: text,
          reporter: 'RoadWatch AI Assistant',
        })
        linkedReportId = created.id
        aiText = `Defect report logged & synced across platform:\n• Report ID: ${created.id}\n• Type: ${issueType}\n• Location: ${area}\n• Severity: ${severity.toUpperCase()}\n• Assigned Contractor: RoadTech Solutions\n\nRepair crew has been queued for field verification.`
      } else if (activeCategory === 'budget' || lowerText.includes('budget') || lowerText.includes('fund') || lowerText.includes('contractor') || lowerText.includes('spending')) {
        const delayed = contractors.filter((c) => c.status === 'delayed')
        if (lowerText.includes('delayed')) {
          aiText = `Delayed Contractors Flagged for Audit (${delayed.length}):\n${delayed
            .map((c) => `• ${c.name} (${c.area}) — ${c.completion}% complete, Accountability ${c.accountability}/5`)
            .join('\n')}`
        } else if (lowerText.includes('hsr') || lowerText.includes('contractor')) {
          aiText = `GreenPath Constructions leads West/HSR resurfacing with a 95% completion rate and 4.9/5 Accountability Score (₹2.09Cr of ₹2.20Cr utilized).`
        } else {
          const totalCr = (budgetOverview.totalAllocated / 10000000).toFixed(1)
          const usedCr = (budgetOverview.utilized / 10000000).toFixed(2)
          const pct = Math.round((budgetOverview.utilized / budgetOverview.totalAllocated) * 100)
          aiText = `Budget Audit Summary:\n• Total Allocated: ₹${totalCr}Cr\n• Utilized: ₹${usedCr}Cr (${pct}%)\n• Transparency Score: ${budgetOverview.transparencyScore}%\n• Active Contractors: ${budgetOverview.activeContractors}`
        }
      } else if (activeCategory === 'traffic' || lowerText.includes('traffic') || lowerText.includes('congestion') || lowerText.includes('silk board') || lowerText.includes('outer ring') || lowerText.includes('safety')) {
        aiText = `Traffic & Risk Telemetry:\n• City Safety Score: 87% (+3.2%)\n• Highest Risk Corridor: Silk Board (95% risk, 98% density)\n• Second Priority: MG Road Junction (92% risk, 92% density)\n• Active Citizen Reports Tracked: ${reports.length}\n\nRecommendation: Deploy dynamic signal timing and prioritize Silk Board surface patching.`
      } else {
        aiText = `[Mode: ${aiCategories.find((c) => c.id === activeCategory)?.name}] Telemetry nominal. Currently tracking ${reports.length} active/historical citizen reports and ${realTimeAnomalies.length} live camera anomalies. Ask me to log a defect, audit a contractor, or check corridor risk scores.`
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'ai',
          text: aiText,
          linkedReportId,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
      setIsTyping(false)
    }, 900)
  }

  const handleVoiceInput = () => {
    if (isListening) {
      setIsListening(false)
      return
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (SpeechRec) {
      try {
        const recognition = new SpeechRec()
        recognition.lang = 'en-IN'
        recognition.interimResults = false
        setIsListening(true)
        recognition.onresult = (event) => {
          const transcript = event.results[0]?.[0]?.transcript
          if (transcript) setInputValue(transcript)
          setIsListening(false)
        }
        recognition.onerror = () => setIsListening(false)
        recognition.onend = () => setIsListening(false)
        recognition.start()
        return
      } catch {
        // Fallback below
      }
    }
    setIsListening(true)
    setTimeout(() => {
      setInputValue('Report waterlogging on Whitefield main road near bus station.')
      setIsListening(false)
    }, 1800)
  }

  const currentSuggestions = CATEGORY_SUGGESTIONS[activeCategory] || CATEGORY_SUGGESTIONS.defect

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      className="p-1 sm:p-2"
    >
      {/* Header */}
      <div className="mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            RoadWatch <span style={{ color: 'var(--accent-orange)' }}>AI Assistant</span>
            <Sparkles className="w-5 h-5 animate-pulse text-[var(--accent-orange)]" />
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Rule-based defect intake simulation, civic queries, and demonstration risk forecasting.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-[rgba(251,191,36,0.1)] px-4 py-2 rounded-xl border border-[rgba(251,191,36,0.25)] self-start md:self-auto">
          <div className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
          <span className="text-xs font-semibold" style={{ color: '#D97706' }}>RULE-BASED DEMO MODE</span>
          <span className="text-[10px] opacity-75" style={{ color: 'var(--text-secondary)' }}>NON-CV HEURISTIC</span>
        </div>
      </div>

      <div
        className="mb-6 px-4 py-3 rounded-xl border text-xs flex items-start gap-2.5"
        style={{
          background: 'rgba(59, 130, 246, 0.08)',
          borderColor: 'rgba(59, 130, 246, 0.25)',
          color: 'var(--text-secondary)',
        }}
      >
        <ShieldAlert className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
        <span>
          <strong style={{ color: 'var(--text-primary)' }}>Model Transparency Notice:</strong> Image attachments and chat prompts use{' '}
          <strong>deterministic keyword and rule-based simulation</strong> to log structured reports for demonstration. No trained deep computer-vision inference model or live CCTV stream is executed in the browser.
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        {/* LEFT COLUMN */}
        <div className="xl:col-span-1 flex flex-col gap-4">
          <GlassPanel className="flex flex-col gap-4 h-full" padding="p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider mb-2 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Cpu className="w-4 h-4 text-blue-500" /> AI Command Settings
            </h2>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-secondary uppercase tracking-widest block mb-1">Select Analysis Mode</span>
              {aiCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex flex-col p-3 rounded-xl border transition-all duration-300 text-left cursor-pointer ${
                    activeCategory === cat.id
                      ? isDark
                        ? 'bg-[rgba(56,189,248,0.08)] border-[rgba(56,189,248,0.3)] shadow-[0_0_15px_rgba(56,189,248,0.1)]'
                        : 'bg-[rgba(37,99,235,0.06)] border-[rgba(37,99,235,0.2)]'
                      : 'border-transparent hover:bg-[rgba(255,255,255,0.05)]'
                  }`}
                >
                  <span className="text-xs font-bold" style={{ color: activeCategory === cat.id ? 'var(--accent-orange)' : 'var(--text-primary)' }}>
                    {cat.name}
                  </span>
                  <span className="text-[10px] mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                    {cat.description}
                  </span>
                </button>
              ))}
            </div>

            <hr className="border-[var(--border-color)] my-1" />

            <div>
              <span className="text-[11px] font-semibold text-secondary uppercase tracking-widest block mb-2">Network Telemetry</span>
              <div className="flex flex-col gap-2 text-xs">
                <div className="flex justify-between items-center py-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Uptime</span>
                  <span className="font-medium" style={{ color: 'var(--text-primary)' }}>99.98%</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Confidence Threshold</span>
                  <span className="font-medium" style={{ color: 'var(--text-primary)' }}>92.5%</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span style={{ color: 'var(--text-secondary)' }}>Model Version</span>
                  <span className="font-medium text-blue-500">v4.12-neural</span>
                </div>
              </div>
            </div>

            <div className="mt-2 bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
              <span className="text-[10px] font-semibold block mb-1 text-center" style={{ color: 'var(--text-secondary)' }}>COGNITIVE PIPELINE FLOW</span>
              <div className="h-10 flex items-end gap-1 px-2">
                {[40, 65, 35, 70, 80, 50, 45, 90, 60, 75, 40, 55, 68].map((val, idx) => (
                  <div
                    key={idx}
                    className="flex-1 bg-gradient-to-t from-blue-500 to-cyan-400 rounded-t-sm"
                    style={{ height: `${val}%` }}
                  />
                ))}
              </div>
            </div>
          </GlassPanel>
        </div>

        {/* CENTER COLUMN */}
        <div className="xl:col-span-2 flex flex-col gap-4">
          <GlassPanel className="flex flex-col h-[550px] relative overflow-hidden" padding="p-0">
            <div className="absolute -top-12 -left-12 w-48 h-48 rounded-full blur-[80px] opacity-10 bg-cyan-400 pointer-events-none" />

            {/* Chat Room Top bar */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-color)] z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold shadow-[0_0_15px_rgba(37,99,235,0.25)]">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>R-WATCH NEURAL CORE</h3>
                  <span className="text-[9px] text-[#10B981] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] inline-block animate-pulse" />
                    Online • {aiCategories.find((c) => c.id === activeCategory)?.name}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setMessages(initialAiMessages)}
                className="p-2 rounded-lg hover:bg-[var(--glow-color)] transition-colors text-secondary cursor-pointer"
                title="Reset Chat History"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className={`flex gap-3 max-w-[85%] ${
                      msg.sender === 'user' ? 'self-end flex-row-reverse' : 'self-start'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      msg.sender === 'user'
                        ? 'bg-[var(--accent-orange)] text-white'
                        : 'bg-[var(--bg-main)] border border-[var(--border-color)] text-blue-500'
                    }`}>
                      {msg.sender === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4" />}
                    </div>

                    <div className="flex flex-col gap-1">
                      <div
                        className={`p-3.5 rounded-2xl text-xs whitespace-pre-line leading-relaxed shadow-sm ${
                          msg.sender === 'user'
                            ? 'rounded-tr-none bg-gradient-to-br from-orange-500 to-[var(--accent-orange)] text-white'
                            : isDark
                              ? 'rounded-tl-none bg-[rgba(22,32,51,0.6)] border border-[rgba(56,189,248,0.15)] text-slate-100'
                              : 'rounded-tl-none bg-white border border-[var(--border-color)] text-slate-800'
                        }`}
                      >
                        {msg.text}
                        {msg.image && (
                          <div className="mt-2 rounded-lg overflow-hidden border border-orange-300">
                            <img src={msg.image} alt="Uploaded road defect" className="max-h-32 w-full object-cover" />
                          </div>
                        )}
                        {msg.linkedReportId && (
                          <div className="mt-2.5 pt-2 border-t border-[var(--border-color)]">
                            <Link
                              to="/my-reports"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-500 hover:underline"
                            >
                              View {msg.linkedReportId} in My Reports <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>
                        )}
                      </div>
                      <span className={`text-[9px] px-1 ${msg.sender === 'user' ? 'text-right' : 'text-left'}`} style={{ color: 'var(--text-secondary)' }}>
                        {msg.time}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {isTyping && (
                <div className="flex gap-3 self-start max-w-[85%]">
                  <div className="w-8 h-8 rounded-lg bg-[var(--bg-main)] border border-[var(--border-color)] text-blue-500 flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className={`p-3.5 rounded-2xl rounded-tl-none text-xs flex items-center gap-1.5 ${
                    isDark ? 'bg-[rgba(22,32,51,0.6)] border border-[rgba(56,189,248,0.15)]' : 'bg-white border border-[var(--border-color)]'
                  }`}>
                    <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Mode-specific Suggestion Chips */}
            <div className="px-5 py-2 flex gap-2 overflow-x-auto whitespace-nowrap z-10">
              {currentSuggestions.map((sug, i) => (
                <button
                  key={i}
                  onClick={() => handleSendMessage(sug, false)}
                  className={`text-[10px] px-3 py-1.5 rounded-full border transition-all duration-300 cursor-pointer ${
                    isDark
                      ? 'bg-[rgba(15,23,42,0.6)] border-[rgba(56,189,248,0.1)] text-slate-300 hover:border-blue-500 hover:text-white'
                      : 'bg-white border-[var(--border-color)] text-slate-600 hover:border-blue-500 hover:text-blue-600'
                  }`}
                >
                  {sug}
                </button>
              ))}
            </div>

            {/* Input form */}
            <div className="p-4 border-t border-[var(--border-color)] bg-[var(--bg-card)] flex flex-col gap-2 z-10">
              {attachedImage && (
                <div className="flex items-center justify-between p-2 rounded-xl bg-orange-500/10 border border-orange-500/30">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-orange-500" />
                    <span className="text-[10px] text-orange-500 font-medium">Road defect photo attached. Ready to analyze.</span>
                  </div>
                  <button onClick={() => setAttachedImage(null)} className="text-xs text-orange-500 font-bold hover:underline">Remove</button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelected}
                className="hidden"
              />

              <div className="flex items-center gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-2.5 rounded-xl border border-[var(--border-color)] flex items-center justify-center transition-all cursor-pointer ${
                    attachedImage ? 'bg-orange-500 text-white' : 'text-secondary hover:bg-[var(--glow-color)]'
                  }`}
                  title="Attach Road Image"
                >
                  <Paperclip className="w-4.5 h-4.5" />
                </button>

                <button
                  onClick={handleVoiceInput}
                  className={`p-2.5 rounded-xl border border-[var(--border-color)] flex items-center justify-center transition-all cursor-pointer ${
                    isListening ? 'bg-red-500 text-white animate-pulse' : 'text-secondary hover:bg-[var(--glow-color)]'
                  }`}
                  title={isListening ? 'Listening...' : 'Voice Input'}
                >
                  {isListening ? <MicOff className="w-4.5 h-4.5" /> : <Mic className="w-4.5 h-4.5" />}
                </button>

                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder={isListening ? 'Listening to voice input...' : 'Ask neural AI a query or report a pothole...'}
                  className="flex-1 bg-[var(--bg-main)] px-4 py-2.5 rounded-xl text-xs border border-[var(--border-color)] focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-primary"
                  disabled={isListening}
                />

                <button
                  onClick={() => handleSendMessage(inputValue, attachedImage !== null)}
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white p-2.5 rounded-xl flex items-center justify-center transition-all shadow-[0_4px_12px_rgba(37,99,235,0.2)] cursor-pointer"
                  title="Send Message"
                >
                  <Send className="w-4.5 h-4.5 text-white" />
                </button>
              </div>
            </div>
          </GlassPanel>
        </div>

        {/* RIGHT COLUMN */}
        <div className="xl:col-span-1 flex flex-col gap-4">
          <GlassPanel className="flex flex-col gap-3" padding="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <ShieldAlert className="w-4 h-4 text-orange-500" /> High-Risk AI Predictions
            </h3>
            <p className="text-[10.5px]" style={{ color: 'var(--text-secondary)' }}>
              Forecasted dangerous roads based on traffic swerve analytics & sensors.
            </p>
            <div className="flex flex-col gap-2.5 mt-2">
              {predictedHighRiskRoads.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border flex flex-col gap-1.5 ${
                    item.status === 'critical'
                      ? 'bg-[rgba(239,68,68,0.06)] border-[rgba(239,68,68,0.15)]'
                      : item.status === 'high'
                        ? 'bg-[rgba(255,122,26,0.06)] border-[rgba(255,122,26,0.15)]'
                        : 'bg-[rgba(251,191,36,0.06)] border-[rgba(251,191,36,0.12)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{item.road}</span>
                    <span className="text-[10px] font-bold" style={{ color: item.status === 'critical' ? '#EF4444' : item.status === 'high' ? '#FF7A1A' : '#FBBF24' }}>
                      {item.riskScore}% Risk
                    </span>
                  </div>
                  <div className="progress-bar-track" style={{ height: '5px' }}>
                    <div
                      className="progress-bar-fill"
                      style={{
                        width: `${item.riskScore}%`,
                        background: item.status === 'critical' ? '#EF4444' : item.status === 'high' ? '#FF7A1A' : '#FBBF24',
                      }}
                    />
                  </div>
                  <span className="text-[9.5px]" style={{ color: 'var(--text-secondary)' }}>{item.reason}</span>
                </div>
              ))}
            </div>
          </GlassPanel>

          <GlassPanel className="flex flex-col gap-3 flex-1" padding="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Camera className="w-4 h-4 text-cyan-400" /> Camera Anomaly Feed
            </h3>

            <div className="flex-1 overflow-hidden relative min-h-[160px]">
              <div className="absolute inset-0 flex flex-col gap-2.5 overflow-y-auto pr-1">
                {realTimeAnomalies.map((anom) => (
                  <div
                    key={anom.id}
                    className="p-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--elevated-surface)] flex gap-2.5 items-start hover:border-cyan-400 transition-colors"
                  >
                    <div className="w-2 h-2 rounded-full bg-cyan-400 mt-1.5 flex-shrink-0 animate-pulse" />
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9.5px] font-bold text-cyan-400 bg-[rgba(56,189,248,0.1)] px-1.5 py-0.5 rounded">
                          {anom.camera}
                        </span>
                        <span className="text-[8.5px]" style={{ color: 'var(--text-secondary)' }}>{anom.time}</span>
                      </div>
                      <span className="text-[10px] font-medium leading-tight mt-1" style={{ color: 'var(--text-primary)' }}>
                        {anom.anomaly}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </GlassPanel>
        </div>
      </div>
    </motion.div>
  )
}
