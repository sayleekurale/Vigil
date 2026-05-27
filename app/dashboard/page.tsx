'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'
import { useRouter } from 'next/navigation'

export default function Dashboard() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [trackedUsers, setTrackedUsers] = useState<any[]>([])
  const [analyzing, setAnalyzing] = useState<string | null>(null)
  const [selectedUser, setSelectedUser] = useState<any | null>(null)
  const [activeTab, setActiveTab] = useState('dashboard')

  useEffect(() => {
    const getUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/auth')
      } else {
        setUser(session.user)
        fetchTrackedUsers(session.user.id)
        setLoading(false)
      }
    }
    getUser()
  }, [])

  const fetchTrackedUsers = async (userId: string) => {
    const { data } = await supabase
      .from('tracked_users')
      .select('*')
      .eq('vigil_user_id', userId)
      .order('risk_score', { ascending: false })
    if (data) setTrackedUsers(data)
  }

  const getRiskColor = (score: number) => {
    if (score >= 80) return '#ef4444'
    if (score >= 60) return '#f59e0b'
    return '#22c55e'
  }

  const getRiskLabel = (score: number) => {
    if (score >= 80) return 'Critical'
    if (score >= 60) return 'High'
    if (score >= 40) return 'Medium'
    return 'Low'
  }

  const analyzeUser = async (u: any) => {
    setAnalyzing(u.customer_email)
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_email: u.customer_email,
          last_login: u.last_login,
          login_count: u.login_count,
          mrr: u.mrr
        })
      })
      const data = await res.json()
      setSelectedUser({ ...u, ...data })
    } catch (err) {
      console.error(err)
    }
    setAnalyzing(null)
  }

  const totalMRR = trackedUsers.reduce((sum, u) => sum + (u.mrr || 0), 0)
  const atRiskCount = trackedUsers.filter(u => u.risk_score >= 60).length
  const criticalCount = trackedUsers.filter(u => u.risk_score >= 80).length
  const healthScore = trackedUsers.length === 0 ? 100 : Math.max(0, 100 - Math.round((criticalCount * 30 + (atRiskCount - criticalCount) * 15) / Math.max(trackedUsers.length, 1)))

  if (loading) {
    return (
      <main style={{ minHeight: '100vh', background: '#05070b', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7c8592', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '32px', height: '32px', border: '2px solid #4a7cff', borderTop: '2px solid transparent', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }}></div>
          Loading Vigil...
        </div>
      </main>
    )
  }

  return (
    <main style={{ minHeight: '100vh', background: '#05070b', fontFamily: 'system-ui, sans-serif', display: 'flex' }}>

      {/* SIDEBAR */}
      <div style={{
        width: '240px',
        background: '#0d1219',
        borderRight: '1px solid rgba(255,255,255,0.06)',
        padding: '24px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        position: 'fixed',
        top: 0,
        left: 0,
        bottom: 0,
        zIndex: 10
      }}>
        {/* LOGO */}
        <div style={{ marginBottom: '32px', padding: '0 8px' }}>
          <svg width="110" height="30" viewBox="0 0 130 36" fill="none">
            <circle cx="8" cy="8" r="5" fill="#4a7cff"/>
            <rect x="11" y="6" width="6" height="20" rx="3" fill="#4a7cff" transform="rotate(-15 11 6)"/>
            <text x="36" y="25" fontFamily="system-ui" fontSize="22" fontWeight="600" fill="#edf0f5" letterSpacing="-0.5">Vigil</text>
          </svg>
        </div>

        {/* NAV ITEMS */}
        {[
          { id: 'dashboard', label: 'Dashboard', icon: '⊞' },
          { id: 'users', label: 'At-risk users', icon: '⚠' },
          { id: 'analytics', label: 'Analytics', icon: '↗' },
          { id: 'tips', label: 'Improvement tips', icon: '💡' },
          { id: 'integrate', label: 'Integration', icon: '⟲' },
          { id: 'reports', label: 'Reports', icon: '✉' },
        ].map(item => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 12px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === item.id ? 'rgba(74,124,255,0.12)' : 'transparent',
              color: activeTab === item.id ? '#7aa0ff' : '#7c8592',
              fontSize: '13px',
              fontWeight: activeTab === item.id ? '500' : '400',
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
              transition: 'all 0.15s'
            }}
          >
            <span style={{ fontSize: '14px' }}>{item.icon}</span>
            {item.label}
          </button>
        ))}

        {/* BOTTOM USER */}
        <div style={{ marginTop: 'auto', padding: '12px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '16px' }}>
          <div style={{ fontSize: '12px', color: '#43505e', marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user?.email}
          </div>
          <button
            onClick={async () => { await supabase.auth.signOut(); router.push('/auth') }}
            style={{ fontSize: '12px', color: '#7c8592', background: 'transparent', border: 'none', cursor: 'pointer', padding: '0' }}
          >
            Sign out
          </button>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div style={{ marginLeft: '240px', flex: 1, padding: '40px 40px' }}>

        {/* TOP BAR */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <div>
            <h1 style={{ color: '#edf0f5', fontSize: '22px', fontWeight: '500', marginBottom: '4px' }}>
              {activeTab === 'dashboard' && 'Churn Intelligence'}
              {activeTab === 'users' && 'At-risk users'}
              {activeTab === 'analytics' && 'Analytics'}
              {activeTab === 'tips' && 'Improvement tips'}
              {activeTab === 'integrate' && 'Connect your app'}
              {activeTab === 'reports' && 'Reports'}
            </h1>
            <p style={{ color: '#43505e', fontSize: '13px' }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          {criticalCount > 0 && (
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '6px', height: '6px', background: '#ef4444', borderRadius: '50%', animation: 'pulse 2s infinite' }}></div>
              <span style={{ color: '#ef4444', fontSize: '13px', fontWeight: '500' }}>{criticalCount} critical alert{criticalCount > 1 ? 's' : ''}</span>
            </div>
          )}
        </div>

        {/* DASHBOARD TAB */}
        {activeTab === 'dashboard' && (
          <>
            {/* HEALTH SCORE */}
            <div style={{
              background: 'linear-gradient(135deg, #0d1219 0%, #12181f 100%)',
              border: '1px solid rgba(74,124,255,0.2)',
              borderRadius: '16px',
              padding: '32px',
              marginBottom: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <div style={{ fontSize: '12px', color: '#7c8592', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '8px' }}>Retention health score</div>
                <div style={{ fontSize: '56px', fontWeight: '300', color: healthScore >= 70 ? '#22c55e' : healthScore >= 50 ? '#f59e0b' : '#ef4444', lineHeight: 1, marginBottom: '8px' }}>
                  {healthScore}<span style={{ fontSize: '24px', color: '#43505e' }}>/100</span>
                </div>
                <div style={{ fontSize: '14px', color: '#7c8592' }}>
                  {healthScore >= 70 ? 'Your retention is healthy' : healthScore >= 50 ? 'Some users need attention' : 'Urgent action required'}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '13px', color: '#43505e', marginBottom: '16px' }}>This week</div>
                <div style={{ display: 'flex', gap: '24px' }}>
                  <div>
                    <div style={{ fontSize: '28px', color: '#edf0f5', fontWeight: '300' }}>{trackedUsers.length}</div>
                    <div style={{ fontSize: '12px', color: '#43505e' }}>monitored</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '28px', color: '#f59e0b', fontWeight: '300' }}>{atRiskCount}</div>
                    <div style={{ fontSize: '12px', color: '#43505e' }}>at risk</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '28px', color: '#ef4444', fontWeight: '300' }}>{criticalCount}</div>
                    <div style={{ fontSize: '12px', color: '#43505e' }}>critical</div>
                  </div>
                </div>
              </div>
            </div>

            {/* METRICS ROW */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
              {[
                { label: 'MRR at risk', value: `$${totalMRR.toLocaleString()}`, sub: 'From at-risk users', color: '#ef4444' },
                { label: 'Users monitored', value: trackedUsers.length.toString(), sub: 'Active this month', color: '#4a7cff' },
                { label: 'Avg risk score', value: trackedUsers.length > 0 ? `${Math.round(trackedUsers.reduce((s, u) => s + u.risk_score, 0) / trackedUsers.length)}%` : '0%', sub: 'Across all users', color: '#f59e0b' }
              ].map((m, i) => (
                <div key={i} style={{ background: '#0d1219', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '20px 24px' }}>
                  <div style={{ fontSize: '11px', color: '#43505e', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: '10px' }}>{m.label}</div>
                  <div style={{ fontSize: '32px', color: m.color, fontWeight: '300', marginBottom: '6px', letterSpacing: '-0.02em' }}>{m.value}</div>
                  <div style={{ fontSize: '12px', color: '#43505e' }}>{m.sub}</div>
                </div>
              ))}
            </div>

            {/* AT RISK TABLE */}
            <div style={{ background: '#0d1219', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', overflow: 'hidden', marginBottom: '24px' }}>
              <div style={{ padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#edf0f5', fontSize: '14px', fontWeight: '500' }}>At-risk users</span>
                <span style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', fontSize: '11px', padding: '3px 10px', borderRadius: '100px', fontWeight: '500' }}>
                  {atRiskCount} flagged
                </span>
              </div>

              {trackedUsers.length === 0 ? (
                <div style={{ padding: '60px 24px', textAlign: 'center' }}>
                  <div style={{ fontSize: '32px', marginBottom: '12px' }}>◎</div>
                  <div style={{ color: '#7c8592', fontSize: '14px', marginBottom: '6px' }}>No users monitored yet</div>
                  <div style={{ color: '#43505e', fontSize: '13px' }}>Connect your app or upload a CSV to start</div>
                </div>
              ) : (
                <>
                  {/* TABLE HEADER */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 100px 80px 120px', padding: '10px 24px', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    {['User', 'Last login', 'MRR', 'Risk', 'Action'].map(h => (
                      <div key={h} style={{ fontSize: '11px', color: '#43505e', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{h}</div>
                    ))}
                  </div>

                  {trackedUsers.map((u, i) => (
                    <div key={i} style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 120px 100px 80px 120px',
                      alignItems: 'center',
                      padding: '14px 24px',
                      borderBottom: i < trackedUsers.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                          width: '34px', height: '34px', borderRadius: '50%',
                          background: `rgba(${u.risk_score >= 80 ? '239,68,68' : u.risk_score >= 60 ? '245,158,11' : '34,197,94'}, 0.1)`,
                          color: getRiskColor(u.risk_score),
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '12px', fontWeight: '500', flexShrink: 0
                        }}>
                          {u.customer_email.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ color: '#edf0f5', fontSize: '13px', fontWeight: '500' }}>{u.customer_email}</div>
                          <div style={{ color: '#43505e', fontSize: '11px', marginTop: '2px' }}>{u.risk_reason?.substring(0, 40)}...</div>
                        </div>
                      </div>
                      <div style={{ color: '#7c8592', fontSize: '13px' }}>
                        {u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'}
                      </div>
                      <div style={{ color: '#edf0f5', fontSize: '13px' }}>${u.mrr}/mo</div>
                      <div>
                        <span style={{
                          background: `rgba(${u.risk_score >= 80 ? '239,68,68' : u.risk_score >= 60 ? '245,158,11' : '34,197,94'}, 0.1)`,
                          color: getRiskColor(u.risk_score),
                          fontSize: '12px', fontWeight: '500',
                          padding: '3px 8px', borderRadius: '6px'
                        }}>
                          {getRiskLabel(u.risk_score)}
                        </span>
                      </div>
                      <button
                        onClick={() => analyzeUser(u)}
                        disabled={analyzing === u.customer_email}
                        style={{
                          background: 'rgba(74,124,255,0.1)',
                          border: '1px solid rgba(74,124,255,0.25)',
                          color: '#7aa0ff',
                          padding: '6px 14px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          cursor: 'pointer',
                          fontFamily: 'system-ui'
                        }}
                      >
                        {analyzing === u.customer_email ? 'Analyzing...' : 'Analyze'}
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>

            {/* AI ANALYSIS PANEL */}
            {selectedUser && (
              <div style={{ background: '#0d1219', border: '1px solid rgba(74,124,255,0.25)', borderRadius: '12px', padding: '28px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <div>
                    <div style={{ color: '#edf0f5', fontSize: '15px', fontWeight: '500' }}>AI Analysis</div>
                    <div style={{ color: '#43505e', fontSize: '12px', marginTop: '2px' }}>{selectedUser.customer_email}</div>
                  </div>
                  <button onClick={() => setSelectedUser(null)} style={{ background: 'transparent', border: 'none', color: '#43505e', cursor: 'pointer', fontSize: '18px' }}>✕</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div style={{ background: '#05070b', borderRadius: '10px', padding: '18px' }}>
                    <div style={{ fontSize: '11px', color: '#43505e', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>Risk reason</div>
                    <div style={{ color: '#edf0f5', fontSize: '14px', lineHeight: '1.6' }}>{selectedUser.risk_reason}</div>
                  </div>
                  <div style={{ background: '#05070b', borderRadius: '10px', padding: '18px' }}>
                    <div style={{ fontSize: '11px', color: '#43505e', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>Suggested win-back message</div>
                    <div style={{ color: '#edf0f5', fontSize: '14px', lineHeight: '1.6' }}>{selectedUser.suggested_message}</div>
                    <button
                      onClick={() => navigator.clipboard.writeText(selectedUser.suggested_message)}
                      style={{ marginTop: '12px', background: 'rgba(74,124,255,0.1)', border: '1px solid rgba(74,124,255,0.25)', color: '#7aa0ff', padding: '6px 14px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontFamily: 'system-ui' }}
                    >
                      Copy message
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* INTEGRATION TAB */}
        {activeTab === 'integrate' && (
          <div style={{ maxWidth: '700px' }}>
            <div style={{ background: '#0d1219', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '32px', marginBottom: '20px' }}>
              <h3 style={{ color: '#edf0f5', fontSize: '16px', fontWeight: '500', marginBottom: '8px' }}>Option A — JavaScript snippet</h3>
              <p style={{ color: '#7c8592', fontSize: '14px', marginBottom: '20px', lineHeight: '1.6' }}>Add this one line to your app's HTML head. Vigil will automatically track user activity.</p>
              <div style={{ background: '#05070b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', padding: '16px 20px', fontFamily: 'monospace', fontSize: '13px', color: '#7aa0ff', marginBottom: '12px' }}>
                {`<script src="https://getvigil.app/track.js" data-key="${user?.id}"></script>`}
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(`<script src="https://getvigil.app/track.js" data-key="${user?.id}"></script>`)}
                style={{ background: 'rgba(74,124,255,0.1)', border: '1px solid rgba(74,124,255,0.25)', color: '#7aa0ff', padding: '8px 18px', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontFamily: 'system-ui' }}
              >
                Copy snippet
              </button>
            </div>

            <div style={{ background: '#0d1219', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '32px' }}>
              <h3 style={{ color: '#edf0f5', fontSize: '16px', fontWeight: '500', marginBottom: '8px' }}>Option B — CSV upload</h3>
              <p style={{ color: '#7c8592', fontSize: '14px', marginBottom: '20px', lineHeight: '1.6' }}>Export your users from your database and upload here. Required columns: email, last_login, login_count, mrr</p>
              <div style={{ border: '2px dashed rgba(255,255,255,0.1)', borderRadius: '10px', padding: '40px', textAlign: 'center', color: '#43505e', fontSize: '14px' }}>
                CSV upload coming soon — contact us for manual import
              </div>
            </div>
          </div>
        )}

        {/* TIPS TAB */}
        {activeTab === 'tips' && (
          <div style={{ maxWidth: '700px' }}>
            {[
              { title: 'Improve onboarding completion', desc: 'Users who complete onboarding in the first 3 days have 4x better 90-day retention. Add progress indicators and celebrate milestones.', impact: 'High impact', color: '#ef4444' },
              { title: 'Add a daily habit trigger', desc: 'Products used daily have 5x lower churn than weekly products. Identify the core action that creates daily habit and make it frictionless.', impact: 'High impact', color: '#ef4444' },
              { title: 'Send engagement emails at day 7 and day 30', desc: 'These are the two highest-churn moments. A personal check-in email from the founder at these moments reduces churn by up to 25%.', impact: 'Medium impact', color: '#f59e0b' },
              { title: 'Track feature adoption not just logins', desc: 'Login frequency alone is a weak churn signal. Users who adopt 3 or more core features churn 60% less than single-feature users.', impact: 'Medium impact', color: '#f59e0b' },
            ].map((tip, i) => (
              <div key={i} style={{ background: '#0d1219', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '24px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <div style={{ color: '#edf0f5', fontSize: '15px', fontWeight: '500' }}>{tip.title}</div>
                  <span style={{ background: `rgba(${tip.color === '#ef4444' ? '239,68,68' : '245,158,11'}, 0.1)`, color: tip.color, fontSize: '11px', padding: '3px 10px', borderRadius: '100px', whiteSpace: 'nowrap', marginLeft: '12px' }}>{tip.impact}</span>
                </div>
                <div style={{ color: '#7c8592', fontSize: '14px', lineHeight: '1.65' }}>{tip.desc}</div>
              </div>
            ))}
          </div>
        )}

        {/* REPORTS TAB */}
        {activeTab === 'reports' && (
          <div style={{ maxWidth: '700px' }}>
            <div style={{ background: '#0d1219', border: '1px solid rgba(74,124,255,0.2)', borderRadius: '12px', padding: '32px', marginBottom: '20px' }}>
              <h3 style={{ color: '#edf0f5', fontSize: '16px', fontWeight: '500', marginBottom: '8px' }}>Weekly email report</h3>
              <p style={{ color: '#7c8592', fontSize: '14px', marginBottom: '20px', lineHeight: '1.6' }}>Every Monday at 9am you will receive a summary of your top at-risk users, MRR at risk, and suggested actions. Sent to {user?.email}</p>
              <div style={{ background: '#05070b', borderRadius: '10px', padding: '20px', marginBottom: '20px', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ fontSize: '12px', color: '#43505e', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Preview — this week's report</div>
                <div style={{ color: '#edf0f5', fontSize: '14px', fontWeight: '500', marginBottom: '8px' }}>Vigil Weekly — {atRiskCount} users need your attention</div>
                <div style={{ color: '#7c8592', fontSize: '13px', lineHeight: '1.7' }}>
                  Retention health: {healthScore}/100<br/>
                  MRR at risk: ${totalMRR}/mo<br/>
                  Critical alerts: {criticalCount}<br/>
                  <br/>
                  {trackedUsers.slice(0, 3).map((u, i) => (
                    <span key={i}>#{i + 1} {u.customer_email} — {u.risk_score}% risk<br/></span>
                  ))}
                </div>
              </div>
              <button style={{ background: '#4a7cff', border: 'none', color: '#fff', padding: '10px 22px', borderRadius: '8px', fontSize: '14px', fontWeight: '500', cursor: 'pointer', fontFamily: 'system-ui' }}>
                Enable weekly reports
              </button>
            </div>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {activeTab === 'analytics' && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', maxWidth: '800px' }}>
              {[
                { label: 'Low risk (0-40%)', count: trackedUsers.filter(u => u.risk_score < 40).length, color: '#22c55e' },
                { label: 'Medium risk (40-60%)', count: trackedUsers.filter(u => u.risk_score >= 40 && u.risk_score < 60).length, color: '#4a7cff' },
                { label: 'High risk (60-80%)', count: trackedUsers.filter(u => u.risk_score >= 60 && u.risk_score < 80).length, color: '#f59e0b' },
                { label: 'Critical risk (80-100%)', count: trackedUsers.filter(u => u.risk_score >= 80).length, color: '#ef4444' },
              ].map((item, i) => (
                <div key={i} style={{ background: '#0d1219', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '24px' }}>
                  <div style={{ fontSize: '11px', color: '#43505e', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '10px' }}>{item.label}</div>
                  <div style={{ fontSize: '40px', color: item.color, fontWeight: '300', marginBottom: '12px' }}>{item.count}</div>
                  <div style={{ height: '6px', background: 'rgba(255,255,255,0.06)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: trackedUsers.length > 0 ? `${(item.count / trackedUsers.length) * 100}%` : '0%', height: '100%', background: item.color, borderRadius: '3px' }}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AT RISK USERS TAB */}
        {activeTab === 'users' && (
          <div>
            {trackedUsers.map((u, i) => (
              <div key={i} style={{ background: '#0d1219', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '24px', marginBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                    <div style={{
                      width: '44px', height: '44px', borderRadius: '50%',
                      background: `rgba(${u.risk_score >= 80 ? '239,68,68' : u.risk_score >= 60 ? '245,158,11' : '34,197,94'}, 0.1)`,
                      color: getRiskColor(u.risk_score),
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '14px', fontWeight: '500'
                    }}>
                      {u.customer_email.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ color: '#edf0f5', fontSize: '15px', fontWeight: '500' }}>{u.customer_email}</div>
                      <div style={{ color: '#43505e', fontSize: '12px', marginTop: '3px' }}>${u.mrr}/mo · Last login {u.last_login ? new Date(u.last_login).toLocaleDateString() : 'never'}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '22px', fontWeight: '300', color: getRiskColor(u.risk_score) }}>{u.risk_score}%</span>
                    <button
                      onClick={() => { setActiveTab('dashboard'); analyzeUser(u) }}
                      style={{ background: 'rgba(74,124,255,0.1)', border: '1px solid rgba(74,124,255,0.25)', color: '#7aa0ff', padding: '7px 16px', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontFamily: 'system-ui' }}
                    >
                      Analyze
                    </button>
                  </div>
                </div>
                <div style={{ marginTop: '16px', background: '#05070b', borderRadius: '8px', padding: '12px 16px', fontSize: '13px', color: '#7c8592' }}>
                  {u.risk_reason}
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.4 } }
      `}</style>
    </main>
  )
}