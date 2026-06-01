'use client'

import Image from 'next/image'
import type { User } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'
import { useRouter } from 'next/navigation'

type TrackedUser = {
  customer_email: string
  last_login: string | null
  login_count: number | null
  mrr: number | null
  risk_score: number
  risk_reason: string | null
}

type AnalysisResult = {
  risk_score: number
  risk_reason: string
  suggested_message: string
}

export default function Dashboard() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [trackedUsers, setTrackedUsers] = useState<TrackedUser[]>([])
  const [analyzing, setAnalyzing] = useState<string | null>(null)
  const [selectedUser, setSelectedUser] = useState<(TrackedUser & Partial<AnalysisResult>) | null>(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [copied, setCopied] = useState(false)

  const fetchTrackedUsers = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from('tracked_users').select('*')
      .eq('vigil_user_id', userId)
      .order('risk_score', { ascending: false })
    if (data) setTrackedUsers(data as TrackedUser[])
  }, [])

  useEffect(() => {
    const getUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.push('/auth') }
      else {
        setUser(session.user)
        fetchTrackedUsers(session.user.id)
        setLoading(false)
      }
    }
    getUser()
  }, [fetchTrackedUsers, router])

  const getRiskColor = (score: number) => {
    if (score >= 80) return '#f43f5e'
    if (score >= 60) return '#f59e0b'
    return '#10b981'
  }

  const getRiskBg = (score: number) => {
    if (score >= 80) return 'rgba(244,63,94,0.1)'
    if (score >= 60) return 'rgba(245,158,11,0.1)'
    return 'rgba(16,185,129,0.1)'
  }

  const getRiskLabel = (score: number) => {
    if (score >= 80) return 'Critical'
    if (score >= 60) return 'High'
    if (score >= 40) return 'Medium'
    return 'Low'
  }

  const analyzeUser = async (u: TrackedUser) => {
    setAnalyzing(u.customer_email)
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_email: u.customer_email, last_login: u.last_login, login_count: u.login_count, mrr: u.mrr })
      })
      const data = await res.json() as AnalysisResult
      setSelectedUser({ ...u, ...data })
    } catch (err) { console.error(err) }
    setAnalyzing(null)
  }

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const totalMRR = trackedUsers.reduce((s, u) => s + (u.mrr || 0), 0)
  const atRiskCount = trackedUsers.filter(u => u.risk_score >= 60).length
  const criticalCount = trackedUsers.filter(u => u.risk_score >= 80).length
  const healthScore = trackedUsers.length === 0 ? 100 : Math.max(0, 100 - Math.round((criticalCount * 30 + (atRiskCount - criticalCount) * 15) / Math.max(trackedUsers.length, 1)))

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: '▦' },
    { id: 'users', label: 'At-risk users', icon: '◉' },
    { id: 'analytics', label: 'Analytics', icon: '▲' },
    { id: 'tips', label: 'Improvement tips', icon: '◈' },
    { id: 'integrate', label: 'Integration', icon: '⟐' },
    { id: 'reports', label: 'Reports', icon: '▤' },
  ]

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#060810', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
      <div style={{ textAlign: 'center' }}>
        <Image src="/logo-full.png" alt="Vigil" width={88} height={79} style={{ height: '52px', width: 'auto', margin: '0 auto 16px', display: 'block', animation: 'pulse 1.5s ease-in-out infinite' }} />
        <div style={{ color: '#6b7280', fontSize: '14px' }}>Loading Vigil...</div>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#060810', fontFamily: '"Inter", system-ui, sans-serif', color: '#e2e8f0' }}>
      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
        *{box-sizing:border-box;}
        ::-webkit-scrollbar{width:4px;}
        ::-webkit-scrollbar-track{background:transparent;}
        ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.08);border-radius:4px;}
        button:hover{opacity:0.85;}
      `}</style>

      {/* SIDEBAR */}
      <aside style={{ width: '260px', background: '#0a0e1a', borderRight: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 50 }}>
        
        {/* Logo */}
        <div style={{ padding: '24px 24px 20px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <Image src="/logo-full.png" alt="" width={88} height={79} style={{ height: '28px', width: 'auto' }} />
            <span style={{ fontSize: '20px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', fontFamily: 'Inter, system-ui, sans-serif' }}>Vigil</span>
          </div>
          <div style={{ fontSize: '10px', color: '#374151', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Churn Intelligence</div>
        </div>

        {/* Nav */}
        <nav style={{ padding: '16px 12px', flex: 1, overflowY: 'auto' }}>
          <div style={{ fontSize: '10px', fontWeight: '600', color: '#374151', letterSpacing: '0.1em', textTransform: 'uppercase', padding: '0 8px', marginBottom: '8px' }}>Menu</div>
          {navItems.map(item => (
            <button key={item.id} onClick={() => setActiveTab(item.id)} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', border: 'none', background: activeTab === item.id ? 'rgba(79,110,247,0.12)' : 'transparent', color: activeTab === item.id ? '#818cf8' : '#6b7280', fontSize: '13px', fontWeight: activeTab === item.id ? '500' : '400', cursor: 'pointer', textAlign: 'left', width: '100%', marginBottom: '2px', transition: 'all 0.15s', fontFamily: 'inherit' }}>
              <span style={{ fontSize: '12px', opacity: activeTab === item.id ? 1 : 0.6 }}>{item.icon}</span>
              {item.label}
              {item.id === 'users' && criticalCount > 0 && (
                <span style={{ marginLeft: 'auto', background: '#f43f5e', color: '#fff', fontSize: '10px', fontWeight: '700', padding: '2px 7px', borderRadius: '100px' }}>{criticalCount}</span>
              )}
            </button>
          ))}
        </nav>

        {/* User */}
        <div style={{ padding: '16px 12px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'linear-gradient(135deg, #4f6ef7, #7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '700', color: '#fff', flexShrink: 0 }}>
              {user?.email?.[0]?.toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '12px', color: '#6b7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '2px' }}>{user?.email}</div>
              <button onClick={async () => { await supabase.auth.signOut(); router.push('/auth') }} style={{ fontSize: '11px', color: '#4b5563', background: 'transparent', border: 'none', cursor: 'pointer', padding: '0', fontFamily: 'inherit' }}>Sign out</button>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main style={{ marginLeft: '260px', flex: 1, display: 'flex', flexDirection: 'column' }}>

        {/* Topbar */}
        <header style={{ height: '64px', background: 'rgba(6,8,16,0.85)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 36px', position: 'sticky', top: 0, zIndex: 40 }}>
          <div>
            <div style={{ fontSize: '15px', fontWeight: '600', color: '#f1f5f9' }}>
              {navItems.find(n => n.id === activeTab)?.label}
            </div>
            <div style={{ fontSize: '12px', color: '#374151', marginTop: '1px' }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </div>
          {criticalCount > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.2)', padding: '7px 16px', borderRadius: '100px' }}>
              <div style={{ width: '6px', height: '6px', background: '#f43f5e', borderRadius: '50%', animation: 'pulse 2s infinite' }}></div>
              <span style={{ fontSize: '12px', color: '#f43f5e', fontWeight: '500' }}>{criticalCount} critical alert{criticalCount > 1 ? 's' : ''}</span>
            </div>
          )}
        </header>

        {/* Content */}
        <div style={{ padding: '36px 40px', flex: 1 }}>

          {/* OVERVIEW */}
          {activeTab === 'dashboard' && <>

            {/* Health Score */}
            <div style={{ background: 'linear-gradient(135deg, #0d1225 0%, #0a0e1a 100%)', border: '1px solid rgba(79,110,247,0.15)', borderRadius: '16px', padding: '36px', marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '11px', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: '14px', fontWeight: '600' }}>Retention Health Score</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '10px' }}>
                  <span style={{ fontSize: '80px', fontWeight: '200', color: healthScore >= 70 ? '#10b981' : healthScore >= 50 ? '#f59e0b' : '#f43f5e', lineHeight: '1', letterSpacing: '-0.05em' }}>{healthScore}</span>
                  <span style={{ fontSize: '28px', color: '#374151', fontWeight: '200' }}>/100</span>
                </div>
                <div style={{ fontSize: '14px', color: '#6b7280' }}>
                  {healthScore >= 70 ? '✓ Your retention is in good shape' : healthScore >= 50 ? '⚠ Some users need immediate attention' : '✕ Urgent action required now'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '48px' }}>
                {[
                  { label: 'Monitored', value: trackedUsers.length, color: '#818cf8' },
                  { label: 'At risk', value: atRiskCount, color: '#f59e0b' },
                  { label: 'Critical', value: criticalCount, color: '#f43f5e' },
                ].map((s, i) => (
                  <div key={i} style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '44px', fontWeight: '200', color: s.color, letterSpacing: '-0.04em', lineHeight: '1', marginBottom: '8px' }}>{s.value}</div>
                    <div style={{ fontSize: '11px', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: '500' }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Metrics */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '16px', marginBottom: '24px' }}>
              {[
                { label: 'MRR at risk', value: `$${totalMRR.toLocaleString()}`, sub: 'From at-risk users', color: '#f43f5e' },
                { label: 'Users monitored', value: trackedUsers.length.toString(), sub: 'Active this month', color: '#818cf8' },
                { label: 'Avg risk score', value: trackedUsers.length > 0 ? `${Math.round(trackedUsers.reduce((s, u) => s + u.risk_score, 0) / trackedUsers.length)}%` : '0%', sub: 'Across all users', color: '#f59e0b' }
              ].map((m, i) => (
                <div key={i} style={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '24px' }}>
                  <div style={{ fontSize: '11px', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '12px', fontWeight: '600' }}>{m.label}</div>
                  <div style={{ fontSize: '38px', fontWeight: '200', color: m.color, letterSpacing: '-0.04em', lineHeight: '1', marginBottom: '8px' }}>{m.value}</div>
                  <div style={{ fontSize: '12px', color: '#374151' }}>{m.sub}</div>
                </div>
              ))}
            </div>

            {/* Table */}
            <div style={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', overflow: 'hidden', marginBottom: '24px' }}>
              <div style={{ padding: '18px 24px', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '14px', fontWeight: '600', color: '#f1f5f9' }}>At-risk users</span>
                <span style={{ fontSize: '11px', background: 'rgba(244,63,94,0.1)', color: '#f43f5e', padding: '4px 12px', borderRadius: '100px', fontWeight: '600', border: '1px solid rgba(244,63,94,0.2)' }}>{atRiskCount} flagged</span>
              </div>

              {trackedUsers.length === 0 ? (
                <div style={{ padding: '64px 24px', textAlign: 'center' }}>
                  <div style={{ fontSize: '40px', marginBottom: '12px', opacity: 0.2 }}>◎</div>
                  <div style={{ color: '#4b5563', fontSize: '14px', marginBottom: '6px' }}>No users monitored yet</div>
                  <div style={{ color: '#374151', fontSize: '13px' }}>Connect your app or upload a CSV to start</div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 90px 100px 120px', padding: '10px 24px', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    {['User', 'Last login', 'MRR', 'Risk', 'Action'].map(h => (
                      <div key={h} style={{ fontSize: '11px', color: '#374151', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{h}</div>
                    ))}
                  </div>
                  {trackedUsers.map((u, i) => (
                    <div key={i}
                      style={{ display: 'grid', gridTemplateColumns: '1fr 120px 90px 100px 120px', padding: '16px 24px', borderBottom: i < trackedUsers.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none', alignItems: 'center', transition: 'background 0.15s' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.015)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: getRiskBg(u.risk_score), color: getRiskColor(u.risk_score), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: '700', flexShrink: 0 }}>
                          {u.customer_email.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: '500', color: '#e2e8f0', marginBottom: '3px' }}>{u.customer_email}</div>
                          <div style={{ fontSize: '11px', color: '#374151' }}>{u.risk_reason?.substring(0, 42)}...</div>
                        </div>
                      </div>
                      <div style={{ fontSize: '13px', color: '#6b7280' }}>{u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'}</div>
                      <div style={{ fontSize: '13px', color: '#e2e8f0', fontWeight: '500' }}>${u.mrr}/mo</div>
                      <div>
                        <span style={{ fontSize: '12px', fontWeight: '600', color: getRiskColor(u.risk_score), background: getRiskBg(u.risk_score), padding: '4px 10px', borderRadius: '6px' }}>
                          {getRiskLabel(u.risk_score)}
                        </span>
                      </div>
                      <button onClick={() => analyzeUser(u)} disabled={analyzing === u.customer_email} style={{ background: 'rgba(79,110,247,0.1)', border: '1px solid rgba(79,110,247,0.2)', color: '#818cf8', padding: '7px 14px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '500', whiteSpace: 'nowrap' }}>
                        {analyzing === u.customer_email ? 'Analyzing...' : 'AI Analyze'}
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* AI Analysis Panel */}
            {selectedUser && (
              <div style={{ background: '#0a0e1a', border: '1px solid rgba(79,110,247,0.2)', borderRadius: '12px', padding: '28px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#f1f5f9' }}>AI Churn Analysis</div>
                    <div style={{ fontSize: '12px', color: '#374151', marginTop: '3px' }}>{selectedUser.customer_email} · <span style={{ color: getRiskColor(selectedUser.risk_score) }}>{selectedUser.risk_score}% risk</span></div>
                  </div>
                  <button onClick={() => setSelectedUser(null)} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.08)', color: '#6b7280', padding: '6px 14px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontFamily: 'inherit' }}>Dismiss</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div style={{ background: '#060810', borderRadius: '10px', padding: '18px', border: '1px solid rgba(255,255,255,0.04)' }}>
                    <div style={{ fontSize: '10px', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '8px', fontWeight: '600' }}>Why they might leave</div>
                    <div style={{ fontSize: '14px', color: '#cbd5e1', lineHeight: '1.65' }}>{selectedUser.risk_reason}</div>
                  </div>
                  <div style={{ background: '#060810', borderRadius: '10px', padding: '18px', border: '1px solid rgba(255,255,255,0.04)' }}>
                    <div style={{ fontSize: '10px', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '8px', fontWeight: '600' }}>Suggested win-back message</div>
                    <div style={{ fontSize: '14px', color: '#cbd5e1', lineHeight: '1.65', marginBottom: '14px' }}>{selectedUser.suggested_message}</div>
                    <button onClick={() => copyText(selectedUser.suggested_message ?? '')} style={{ background: 'rgba(79,110,247,0.1)', border: '1px solid rgba(79,110,247,0.2)', color: '#818cf8', padding: '8px 18px', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '500' }}>
                      {copied ? '✓ Copied' : 'Copy message'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>}

          {/* AT RISK USERS */}
          {activeTab === 'users' && (
            <div>
              {trackedUsers.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '80px 0', color: '#374151' }}>No users being monitored yet.</div>
              ) : trackedUsers.map((u, i) => (
                <div key={i} style={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '24px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                      <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: getRiskBg(u.risk_score), color: getRiskColor(u.risk_score), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: '700' }}>
                        {u.customer_email.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: '600', color: '#f1f5f9', marginBottom: '3px' }}>{u.customer_email}</div>
                        <div style={{ fontSize: '12px', color: '#4b5563' }}>${u.mrr}/mo · Last login {u.last_login ? new Date(u.last_login).toLocaleDateString() : 'never'}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <span style={{ fontSize: '32px', fontWeight: '200', color: getRiskColor(u.risk_score), letterSpacing: '-0.03em' }}>{u.risk_score}%</span>
                      <button onClick={() => { setActiveTab('dashboard'); analyzeUser(u) }} style={{ background: 'rgba(79,110,247,0.1)', border: '1px solid rgba(79,110,247,0.2)', color: '#818cf8', padding: '8px 18px', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '500' }}>
                        Analyze
                      </button>
                    </div>
                  </div>
                  <div style={{ marginTop: '14px', background: '#060810', borderRadius: '8px', padding: '12px 16px', fontSize: '13px', color: '#6b7280', lineHeight: '1.6', border: '1px solid rgba(255,255,255,0.04)' }}>
                    {u.risk_reason}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ANALYTICS */}
          {activeTab === 'analytics' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: '16px', maxWidth: '800px' }}>
              {[
                { label: 'Low risk', sub: '0–40%', count: trackedUsers.filter(u => u.risk_score < 40).length, color: '#10b981' },
                { label: 'Medium risk', sub: '40–60%', count: trackedUsers.filter(u => u.risk_score >= 40 && u.risk_score < 60).length, color: '#818cf8' },
                { label: 'High risk', sub: '60–80%', count: trackedUsers.filter(u => u.risk_score >= 60 && u.risk_score < 80).length, color: '#f59e0b' },
                { label: 'Critical risk', sub: '80–100%', count: trackedUsers.filter(u => u.risk_score >= 80).length, color: '#f43f5e' },
              ].map((item, i) => (
                <div key={i} style={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '28px' }}>
                  <div style={{ fontSize: '11px', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '4px', fontWeight: '600' }}>{item.label}</div>
                  <div style={{ fontSize: '11px', color: '#374151', marginBottom: '16px' }}>Score {item.sub}</div>
                  <div style={{ fontSize: '52px', fontWeight: '200', color: item.color, letterSpacing: '-0.04em', lineHeight: '1', marginBottom: '16px' }}>{item.count}</div>
                  <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: trackedUsers.length > 0 ? `${(item.count / trackedUsers.length) * 100}%` : '0%', height: '100%', background: item.color, borderRadius: '3px', transition: 'width 1s ease' }}></div>
                  </div>
                  <div style={{ fontSize: '12px', color: '#374151', marginTop: '8px' }}>
                    {trackedUsers.length > 0 ? `${Math.round((item.count / trackedUsers.length) * 100)}% of total` : '—'}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* IMPROVEMENT TIPS */}
          {activeTab === 'tips' && (
            <div style={{ maxWidth: '760px' }}>
              {[
                { title: 'Improve onboarding in the first 3 days', badge: 'High impact', color: '#f43f5e', desc: 'Users who complete onboarding in the first 3 days have 4x better 90-day retention. Add progress indicators and celebrate small milestones early.' },
                { title: 'Create a daily habit trigger in your product', badge: 'High impact', color: '#f43f5e', desc: 'Products used daily have 5x lower churn than weekly products. Identify the core action that creates a daily habit and reduce all friction around it.' },
                { title: 'Send personal check-ins at day 7 and day 30', badge: 'Medium impact', color: '#f59e0b', desc: 'These are the two highest-churn moments. A personal email from the founder at these moments reduces churn by up to 25%. Keep it short and human.' },
                { title: 'Track feature adoption not just login frequency', badge: 'Medium impact', color: '#f59e0b', desc: 'Login frequency alone is a weak churn signal. Users who adopt 3 or more core features churn 60% less than single-feature users. Track feature depth.' },
              ].map((tip, i) => (
                <div key={i} style={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '24px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                    <div style={{ fontSize: '15px', fontWeight: '600', color: '#f1f5f9' }}>{tip.title}</div>
                    <span style={{ fontSize: '11px', background: `${tip.color}18`, color: tip.color, padding: '4px 12px', borderRadius: '100px', fontWeight: '600', whiteSpace: 'nowrap', marginLeft: '16px' }}>{tip.badge}</span>
                  </div>
                  <div style={{ fontSize: '14px', color: '#6b7280', lineHeight: '1.7' }}>{tip.desc}</div>
                </div>
              ))}
            </div>
          )}

          {/* INTEGRATION */}
          {activeTab === 'integrate' && (
            <div style={{ maxWidth: '720px' }}>
              <div style={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '28px', marginBottom: '16px' }}>
                <div style={{ fontSize: '15px', fontWeight: '600', color: '#f1f5f9', marginBottom: '6px' }}>Option A — JavaScript snippet</div>
                <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '20px', lineHeight: '1.6' }}>Add this one line to your app&apos;s HTML head. Vigil will automatically track every user in real time.</div>
                <div style={{ background: '#060810', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px', padding: '16px 20px', fontFamily: 'monospace', fontSize: '13px', color: '#818cf8', marginBottom: '12px' }}>
                  {`<script src="https://getvigil.app/track.js" data-key="${user?.id}"></script>`}
                </div>
                <button onClick={() => copyText(`<script src="https://getvigil.app/track.js" data-key="${user?.id}"></script>`)} style={{ background: 'rgba(79,110,247,0.1)', border: '1px solid rgba(79,110,247,0.2)', color: '#818cf8', padding: '9px 20px', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '500' }}>
                  {copied ? '✓ Copied' : 'Copy snippet'}
                </button>
              </div>
              <div style={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '28px' }}>
                <div style={{ fontSize: '15px', fontWeight: '600', color: '#f1f5f9', marginBottom: '6px' }}>Option B — CSV upload</div>
                <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '20px', lineHeight: '1.6' }}>Export your users and upload here. Required columns: <code style={{ color: '#818cf8', fontSize: '12px' }}>email, last_login, login_count, mrr</code></div>
                <div style={{ border: '2px dashed rgba(255,255,255,0.07)', borderRadius: '10px', padding: '40px', textAlign: 'center', color: '#374151', fontSize: '14px' }}>
                  CSV upload coming soon — email <a href="mailto:hello@getvigil.com" style={{ color: '#818cf8', textDecoration: 'none' }}>hello@getvigil.com</a> for manual import
                </div>
              </div>
            </div>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div style={{ maxWidth: '720px' }}>
              <div style={{ background: '#0a0e1a', border: '1px solid rgba(79,110,247,0.15)', borderRadius: '12px', padding: '28px' }}>
                <div style={{ fontSize: '15px', fontWeight: '600', color: '#f1f5f9', marginBottom: '6px' }}>Weekly email report</div>
                <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '24px', lineHeight: '1.6' }}>Every Monday at 9am you receive a summary of your top at-risk users, MRR at risk, and suggested actions. Sent to <span style={{ color: '#818cf8' }}>{user?.email}</span></div>
                <div style={{ background: '#060810', borderRadius: '10px', padding: '20px', marginBottom: '20px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ fontSize: '10px', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '12px', fontWeight: '600' }}>Preview — this week&apos;s report</div>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: '#f1f5f9', marginBottom: '10px' }}>Vigil Weekly — {atRiskCount} user{atRiskCount !== 1 ? 's' : ''} need your attention</div>
                  <div style={{ fontSize: '13px', color: '#6b7280', lineHeight: '1.9' }}>
                    Retention health: {healthScore}/100<br/>
                    MRR at risk: ${totalMRR}/mo<br/>
                    Critical alerts: {criticalCount}<br/><br/>
                    {trackedUsers.slice(0, 3).map((u, i) => <span key={i} style={{ display: 'block' }}>#{i + 1} {u.customer_email} — {u.risk_score}% risk</span>)}
                  </div>
                </div>
                <button style={{ background: '#4f6ef7', border: 'none', color: '#fff', padding: '11px 24px', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit' }}>
                  Enable weekly reports
                </button>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  )
}
