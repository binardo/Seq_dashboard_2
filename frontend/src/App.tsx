import { useState, useEffect, useRef, useCallback } from 'react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

interface User {
  name: string
  email: string
  department: string
}

interface AppInfo {
  appId: string
  displayName: string
  color: string
}

interface Event {
  id: string
  timestamp: string
  user: User
  app: AppInfo
  model: string
  tokensIn: number
  tokensOut: number
  durationMs: number
}

interface TopUser {
  userDisplayName: string
  callsToday: number
  tokensInToday: number
  tokensOutToday: number
  department: string
}

interface AppStat {
  appId: string
  displayName: string
  color: string
  callsToday: number
}

interface Aggregates {
  totalCallsToday: number
  appStats: AppStat[]
  topUsers: TopUser[]
  departmentCounts: Record<string, number>
  uniqueUsersPerDepartment: Record<string, number>
  connectionStatus: string
  dataMode: string
  initialDataLoaded: boolean
}

const DEPARTMENT_COLORS: Record<string, string> = {
  operations: '#f97316',
  clients: '#3b82f6',
  investment: '#a855f7',
  other: '#22c55e',
}

const DEPARTMENT_NAMES: Record<string, string> = {
  operations: 'Operations',
  clients: 'Clients',
  investment: 'Investment',
  other: 'Other',
}

const DEPARTMENT_BRAIN_POSITIONS: Record<string, { cx: number; cy: number; labelX: number; labelY: number }> = {
  operations: { cx: 180, cy: 200, labelX: 150, labelY: 180 },
  clients: { cx: 320, cy: 320, labelX: 320, labelY: 340 },
  investment: { cx: 370, cy: 140, labelX: 400, labelY: 120 },
  other: { cx: 520, cy: 220, labelX: 530, labelY: 200 },
}

const CLUSTER_POSITIONS: Record<string, number> = {
  operations: 90,
  clients: 250,
  investment: 410,
  other: 570,
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour12: false })
}

function formatNumber(num: number): string {
  return num.toLocaleString()
}

function LoadingOverlay() {
  return (
    <div className="loading-overlay">
      <div className="loading-content">
        <div className="loading-spinner"></div>
        <h2 className="loading-title">Loading AI Dashboard</h2>
        <p className="loading-subtitle">Fetching today's statistics...</p>
      </div>
    </div>
  )
}

function Header({
  totalCalls,
  connectionStatus,
  dataMode,
  appStats,
  departmentCounts,
}: {
  totalCalls: number
  connectionStatus: string
  dataMode: string
  appStats: AppStat[]
  departmentCounts: Record<string, number>
}) {
  const maxAppCalls = Math.max(...appStats.map((a) => a.callsToday), 1)
  const deptEntries = Object.entries(departmentCounts).sort((a, b) => b[1] - a[1])
  const maxDeptCalls = Math.max(...Object.values(departmentCounts), 1)

  return (
    <header className="dashboard-header">
      <div className="header-left">
        <div className="ai-calls-label">AI CALLS</div>
        <div className="ai-calls-value">{formatNumber(totalCalls)}</div>
        <div className="ai-calls-sublabel">Today</div>
        <div className="status-panel">
          <span
            className={`status-dot ${connectionStatus === 'connected' ? 'connected' : 'connecting'}`}
          ></span>
          <span className="status-text">
            {connectionStatus === 'connected' ? 'Live' : 'Connecting...'}
          </span>
          <span className="data-mode">{dataMode}</span>
        </div>
      </div>

      <div className="header-center">
        <div className="bar-chart-container">
          <h3 className="chart-title">AI PLATFORM</h3>
          <div className="bar-chart">
            {appStats.map((app) => (
              <div key={app.appId} className="bar-row">
                <span className="bar-label">{app.displayName}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${(app.callsToday / maxAppCalls) * 100}%`,
                      backgroundColor: app.color,
                      boxShadow: `0 0 10px ${app.color}`,
                    }}
                  ></div>
                </div>
                <span className="bar-value">{formatNumber(app.callsToday)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bar-chart-container">
          <h3 className="chart-title">BY DEPARTMENT</h3>
          <div className="bar-chart">
            {deptEntries.map(([dept, count]) => (
              <div key={dept} className="bar-row">
                <span className="bar-label">{DEPARTMENT_NAMES[dept] || dept}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${(count / maxDeptCalls) * 100}%`,
                      backgroundColor: DEPARTMENT_COLORS[dept] || '#22c55e',
                      boxShadow: `0 0 10px ${DEPARTMENT_COLORS[dept] || '#22c55e'}`,
                    }}
                  ></div>
                </div>
                <span className="bar-value">{formatNumber(count)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </header>
  )
}

function TopUsersPanel({ users }: { users: TopUser[] }) {
  return (
    <div className="panel left-panel">
      <h3 className="panel-title">TOP AI USERS TODAY</h3>
      <div className="users-list">
        {users.map((user, index) => (
          <div key={user.userDisplayName} className="user-row">
            <span className="user-rank">#{index + 1}</span>
            <div
              className="user-avatar"
              style={{ backgroundColor: DEPARTMENT_COLORS[user.department] || '#22c55e' }}
            >
              {getInitials(user.userDisplayName)}
            </div>
            <div className="user-info">
              <span className="user-name">{user.userDisplayName}</span>
              <span className="user-tokens">
                <span className="token-in">+{formatNumber(user.tokensInToday)}</span>
                <span className="token-out">-{formatNumber(user.tokensOutToday)}</span>
              </span>
            </div>
            <span className="user-calls">{user.callsToday}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function StickPerson({ x, y, color, isActive }: { x: number; y: number; color: string; isActive: boolean }) {
  return (
    <g transform={`translate(${x}, ${y})`} className={isActive ? 'stick-person-active' : ''}>
      <circle cx="0" cy="-12" r="4" fill={color} className={isActive ? 'glow-active' : ''} />
      <line x1="0" y1="-8" x2="0" y2="2" stroke={color} strokeWidth="2" />
      <line x1="-5" y1="-4" x2="5" y2="-4" stroke={color} strokeWidth="2" />
      <line x1="0" y1="2" x2="-4" y2="10" stroke={color} strokeWidth="2" />
      <line x1="0" y1="2" x2="4" y2="10" stroke={color} strokeWidth="2" />
    </g>
  )
}

function BrainVisualization({
  uniqueUsersPerDepartment,
  activeDepartment,
  pulseAnimation,
}: {
  uniqueUsersPerDepartment: Record<string, number>
  activeDepartment: string | null
  pulseAnimation: { phase: string; department: string; path: { x: number; y: number }[] } | null
}) {
  return (
    <div className="brain-container">
      <svg viewBox="0 0 700 500" className="brain-svg">
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="8" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="pulse-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="4" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="brain-mask" cx="50%" cy="50%" r="50%">
            <stop offset="70%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
        </defs>

        <image
          href="/brain.png"
          x="30"
          y="10"
          width="640"
          height="480"
          style={{ mask: 'url(#brain-mask)' }}
        />

        {Object.entries(DEPARTMENT_BRAIN_POSITIONS).map(([dept, pos]) => (
          <g key={dept}>
            <ellipse
              cx={pos.cx}
              cy={pos.cy}
              rx="60"
              ry="50"
              fill={DEPARTMENT_COLORS[dept]}
              opacity={activeDepartment === dept ? 0.7 : 0.3}
              filter={activeDepartment === dept ? 'url(#glow)' : undefined}
              className="brain-region"
            />
            <text
              x={pos.labelX}
              y={pos.labelY}
              fill="white"
              fontSize="14"
              fontWeight="bold"
              textAnchor="middle"
              style={{ textShadow: '0 0 10px rgba(0,0,0,0.8)' }}
            >
              {DEPARTMENT_NAMES[dept]}
            </text>
          </g>
        ))}

        {pulseAnimation && pulseAnimation.path.length > 0 && (
          <g>
            <polyline
              points={pulseAnimation.path.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="#44ddff"
              strokeWidth="2"
              filter="url(#pulse-glow)"
              opacity="0.8"
            />
            <circle
              cx={pulseAnimation.path[pulseAnimation.path.length - 1].x}
              cy={pulseAnimation.path[pulseAnimation.path.length - 1].y}
              r="8"
              fill="white"
              filter="url(#pulse-glow)"
            >
              <animate attributeName="r" values="6;10;6" dur="0.3s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
      </svg>

      <div className="clusters-container">
        <svg viewBox="0 0 700 120" className="clusters-svg">
          {Object.entries(CLUSTER_POSITIONS).map(([dept, x]) => {
            const userCount = uniqueUsersPerDepartment[dept] || 0
            const displayCount = Math.min(userCount, 50)
            const color = DEPARTMENT_COLORS[dept]

            return (
              <g key={dept}>
                <text x={x + 40} y="15" fill="#8080a0" fontSize="12" textAnchor="middle">
                  {DEPARTMENT_NAMES[dept]} ({userCount})
                </text>
                {Array.from({ length: displayCount }).map((_, i) => {
                  const row = Math.floor(i / 10)
                  const col = i % 10
                  const offsetX = (col - 5) * 8 + 40
                  const offsetY = 30 + row * 18
                  return (
                    <StickPerson
                      key={i}
                      x={x + offsetX}
                      y={offsetY}
                      color={color}
                      isActive={activeDepartment === dept && i === 0}
                    />
                  )
                })}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}

function LiveEventsPanel({
  events,
  connectionStatus,
}: {
  events: Event[]
  connectionStatus: string
}) {
  const [currentTime, setCurrentTime] = useState(new Date())

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="panel right-panel">
      <h3 className="panel-title">LIVE EVENTS</h3>
      <div className="events-status-bar">
        <span
          className={`status-dot ${connectionStatus === 'connected' ? 'connected' : 'connecting'}`}
        ></span>
        <span className="status-text">
          {connectionStatus === 'connected' ? 'Live' : 'Connecting...'}
        </span>
        <span className="current-time">{formatTime(currentTime)}</span>
      </div>
      <div className="events-list">
        {events.length === 0 ? (
          <div className="no-events">Waiting for events...</div>
        ) : (
          events.map((event, index) => (
            <div
              key={event.id}
              className={`event-card ${index === 0 ? 'event-new' : ''}`}
              style={{ '--dept-color': DEPARTMENT_COLORS[event.user.department] } as React.CSSProperties}
            >
              <div className="event-header">
                <span className="event-time">
                  {new Date(event.timestamp).toLocaleTimeString('en-US', { hour12: false })}
                </span>
                <span
                  className="event-user"
                  style={{ color: DEPARTMENT_COLORS[event.user.department] }}
                >
                  User: {event.user.name}
                </span>
              </div>
              <div className="event-meta">
                <span
                  className="app-badge"
                  style={{ backgroundColor: event.app.color }}
                >
                  {event.app.displayName}
                </span>
                <span className="event-model">{event.model}</span>
              </div>
              <div className="event-details">
                <div className="detail-item">
                  <span className="detail-label cyan">Tokens In</span>
                  <span className="detail-value">{event.tokensIn || '-'}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label purple">Tokens Out</span>
                  <span className="detail-value">{event.tokensOut || '-'}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label orange">Duration</span>
                  <span className="detail-value">
                    {event.durationMs ? `${(event.durationMs / 1000).toFixed(1)}s` : '-'}
                  </span>
                </div>
                <div className="detail-item">
                  <span className="detail-label green">Dept</span>
                  <span className="detail-value">
                    {DEPARTMENT_NAMES[event.user.department] || event.user.department}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function App() {
  const [loading, setLoading] = useState(true)
  const [aggregates, setAggregates] = useState<Aggregates | null>(null)
  const [events, setEvents] = useState<Event[]>([])
  const [activeDepartment, setActiveDepartment] = useState<string | null>(null)
  const [pulseAnimation, setPulseAnimation] = useState<{
    phase: string
    department: string
    path: { x: number; y: number }[]
  } | null>(null)
  const eventSourceRef = useRef<EventSource | null>(null)

  const animateEvent = useCallback((event: Event) => {
    const dept = event.user.department
    const clusterX = CLUSTER_POSITIONS[dept] || CLUSTER_POSITIONS.other
    const brainPos = DEPARTMENT_BRAIN_POSITIONS[dept] || DEPARTMENT_BRAIN_POSITIONS.other

    setActiveDepartment(dept)

    setTimeout(() => {
      setPulseAnimation({
        phase: 'to-brain',
        department: dept,
        path: [
          { x: clusterX + 40, y: 450 },
          { x: (clusterX + 40 + brainPos.cx) / 2, y: 400 },
          { x: brainPos.cx, y: brainPos.cy + 200 },
        ],
      })
    }, 300)

    setTimeout(() => {
      setPulseAnimation({
        phase: 'brain-glow',
        department: dept,
        path: [{ x: brainPos.cx, y: brainPos.cy + 200 }],
      })
    }, 700)

    setTimeout(() => {
      setPulseAnimation({
        phase: 'to-stream',
        department: dept,
        path: [
          { x: brainPos.cx, y: brainPos.cy + 200 },
          { x: 600, y: 300 },
          { x: 700, y: 250 },
        ],
      })
    }, 1100)

    setTimeout(() => {
      setActiveDepartment(null)
      setPulseAnimation(null)
    }, 1600)
  }, [])

  useEffect(() => {
    const fetchAggregates = async () => {
      try {
        const response = await fetch(`${API_URL}/api/aggregates`)
        const data = await response.json()
        setAggregates(data)
        if (data.initialDataLoaded) {
          setLoading(false)
        }
      } catch (error) {
        console.error('Failed to fetch aggregates:', error)
      }
    }

    fetchAggregates()
    const interval = setInterval(fetchAggregates, 5000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (loading) return

    const eventSource = new EventSource(`${API_URL}/api/events/stream`)
    eventSourceRef.current = eventSource

    eventSource.onmessage = (e) => {
      try {
        const event: Event = JSON.parse(e.data)
        setEvents((prev) => [event, ...prev].slice(0, 50))
        animateEvent(event)
      } catch (error) {
        console.error('Failed to parse event:', error)
      }
    }

    eventSource.onerror = () => {
      console.error('EventSource error')
    }

    return () => {
      eventSource.close()
    }
  }, [loading, animateEvent])

  if (loading || !aggregates) {
    return <LoadingOverlay />
  }

  return (
    <div className="dashboard">
      <Header
        totalCalls={aggregates.totalCallsToday}
        connectionStatus={aggregates.connectionStatus}
        dataMode={aggregates.dataMode}
        appStats={aggregates.appStats}
        departmentCounts={aggregates.departmentCounts}
      />
      <main className="dashboard-main">
        <TopUsersPanel users={aggregates.topUsers} />
        <div className="center-panel">
          <BrainVisualization
            uniqueUsersPerDepartment={aggregates.uniqueUsersPerDepartment}
            activeDepartment={activeDepartment}
            pulseAnimation={pulseAnimation}
          />
        </div>
        <LiveEventsPanel events={events} connectionStatus={aggregates.connectionStatus} />
      </main>
    </div>
  )
}

export default App
