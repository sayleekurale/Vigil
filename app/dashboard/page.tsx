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
    const { data, error } = await supabase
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

  const totalMRRAtRisk = trackedUsers.reduce((sum, u) => sum + (u.mrr || 0), 0)
  const atRiskCount = trackedUsers.filter(u => u.risk_score >= 60).length

  if (loading) {
    return (
      <main style={{
        minHeight: '100vh',
        background: '#05070b',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#7c8592',
        fontFamily: 'system-ui, sans-serif'
      }}>
        Loading...
      </main>
    )
  }
const analyzeUser = async (user: any) => {
  setAnalyzing(user.customer_email)
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_email: user.customer_email,
        last_login: user.last_login,
        login_count: user.login_count,
        mrr: user.mrr
      })
    })
    const data = await res.json()
    setSelectedUser({ ...user, ...data })
  } catch (err) {
    console.error(err)
  }
  setAnalyzing(null)
}
  return (
    <main style={{
      minHeight: '100vh',
      background: '#05070b',
      fontFamily: 'system-ui, sans-serif'
    }}>
      {/* NAV */}
      <nav style={{
        background: '#12181f',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        padding: '16px 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{
          color: '#edf0f5',
          fontSize: '18px',
          fontWeight: '500',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <div style={{
            width: '8px',
            height: '8px',
            background: '#4a7cff',
            borderRadius: '50%'
          }}></div>
          Vigil
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ color: '#7c8592', fontSize: '13px' }}>{user?.email}</span>
          <button
            onClick={async () => {
              await supabase.auth.signOut()
              router.push('/auth')
            }}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#7c8592',
              padding: '7px 16px',
              borderRadius: '8px',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            Sign out
          </button>
        </div>
      </nav>

      {/* CONTENT */}
      <div style={{ padding: '40px 32px', maxWidth: '1100px', margin: '0 auto' }}>
        
        <div style={{ marginBottom: '40px' }}>
          <h1 style={{
            color: '#edf0f5',
            fontSize: '26px',
            fontWeight: '500',
            marginBottom: '8px'
          }}>
            Churn Intelligence
          </h1>
          <p style={{ color: '#7c8592', fontSize: '14px' }}>
            Users at risk of cancelling — sorted by highest risk first
          </p>
        </div>

        {/* METRICS */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '16px',
          marginBottom: '32px'
        }}>
          {[
            { label: 'Users monitored', value: trackedUsers.length.toString(), change: 'Active this month' },
            { label: 'At risk this week', value: atRiskCount.toString(), change: 'Score above 60%' },
            { label: 'MRR at risk', value: `$${totalMRRAtRisk}`, change: 'From at-risk users' }
          ].map((metric, i) => (
            <div key={i} style={{
              background: '#12181f',
              border: '1px solid rgba(255,255,255,0.06)',
              borderRadius: '12px',
              padding: '20px 24px'
            }}>
              <div style={{
                fontSize: '11px',
                color: '#7c8592',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                marginBottom: '8px'
              }}>
                {metric.label}
              </div>
              <div style={{
                fontSize: '32px',
                color: '#edf0f5',
                fontWeight: '400',
                marginBottom: '6px'
              }}>
                {metric.value}
              </div>
              <div style={{ fontSize: '12px', color: '#43505e' }}>
                {metric.change}
              </div>
            </div>
          ))}
        </div>

        {/* AT RISK TABLE */}
        <div style={{
          background: '#12181f',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: '12px',
          overflow: 'hidden',
          marginBottom: '32px'
        }}>
          <div style={{
            padding: '16px 24px',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span style={{ color: '#edf0f5', fontSize: '14px', fontWeight: '500' }}>
              At-risk users
            </span>
            <span style={{
              background: 'rgba(239,68,68,0.12)',
              color: '#ef4444',
              fontSize: '11px',
              padding: '3px 10px',
              borderRadius: '100px'
            }}>
              {atRiskCount} flagged
            </span>
          </div>

          {trackedUsers.length === 0 ? (
            <div style={{ padding: '48px 24px', textAlign: 'center' }}>
              <div style={{ color: '#7c8592', fontSize: '14px', marginBottom: '8px' }}>
                No users being monitored yet
              </div>
              <div style={{ color: '#43505e', fontSize: '13px' }}>
                Connect your app to start tracking churn signals
              </div>
            </div>
          ) : (
            trackedUsers.map((u, i) => (
              <div key={i} style={{
                display: 'flex',
                alignItems: 'center',
                padding: '16px 24px',
                borderBottom: i < trackedUsers.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                gap: '16px'
              }}>
                {/* AVATAR */}
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: `rgba(${getRiskColor(u.risk_score) === '#ef4444' ? '239,68,68' : getRiskColor(u.risk_score) === '#f59e0b' ? '245,158,11' : '34,197,94'}, 0.12)`,
                  color: getRiskColor(u.risk_score),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                  fontWeight: '500',
                  flexShrink: 0
                }}>
                  {u.customer_email.substring(0, 2).toUpperCase()}
                </div>

                {/* INFO */}
                <div style={{ flex: 1 }}>
                  <div style={{ color: '#edf0f5', fontSize: '14px', fontWeight: '500', marginBottom: '3px' }}>
                    {u.customer_email}
                  </div>
                  <div style={{ color: '#43505e', fontSize: '12px' }}>
                    {u.risk_reason} · ${u.mrr}/mo
                  </div>
                </div>

                {/* RISK BAR */}
                <div style={{ width: '80px' }}>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '10px',
                    color: '#43505e',
                    marginBottom: '4px'
                  }}>
                    <span>Risk</span>
                    <span>{u.risk_score}%</span>
                  </div>
                  <div style={{
                    height: '4px',
                    background: '#1c232e',
                    borderRadius: '2px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      width: `${u.risk_score}%`,
                      height: '100%',
                      background: getRiskColor(u.risk_score),
                      borderRadius: '2px'
                    }}></div>
                  </div>
                </div>

                {/* SCORE */}
<div style={{
  fontSize: '14px',
  fontWeight: '500',
  color: getRiskColor(u.risk_score),
  minWidth: '40px',
  textAlign: 'right'
}}>
  {u.risk_score}%
</div>

<button
  onClick={() => analyzeUser(u)}
  disabled={analyzing === u.customer_email}
  style={{
    background: 'rgba(74,124,255,0.1)',
    border: '1px solid rgba(74,124,255,0.3)',
    color: '#7aa0ff',
    padding: '6px 14px',
    borderRadius: '8px',
    fontSize: '12px',
    cursor: 'pointer',
    whiteSpace: 'nowrap'
  }}
>
  {analyzing === u.customer_email ? 'Analyzing...' : 'Analyze'}
</button>
              </div>
            ))
          )}
        </div>
{/* AI ANALYSIS PANEL */}
{selectedUser && (
  <div style={{
    background: '#12181f',
    border: '1px solid rgba(74,124,255,0.3)',
    borderRadius: '12px',
    padding: '28px 32px',
    marginBottom: '32px'
  }}>
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '20px'
    }}>
      <h3 style={{ color: '#edf0f5', fontSize: '16px', fontWeight: '500' }}>
        AI Analysis — {selectedUser.customer_email}
      </h3>
      <button
        onClick={() => setSelectedUser(null)}
        style={{
          background: 'transparent',
          border: 'none',
          color: '#7c8592',
          cursor: 'pointer',
          fontSize: '18px'
        }}
      >
        x
      </button>
    </div>

    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{
        background: '#05070b',
        borderRadius: '8px',
        padding: '16px'
      }}>
        <div style={{ fontSize: '11px', color: '#43505e', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Risk reason
        </div>
        <div style={{ color: '#edf0f5', fontSize: '14px', lineHeight: '1.6' }}>
          {selectedUser.risk_reason}
        </div>
      </div>

      <div style={{
        background: '#05070b',
        borderRadius: '8px',
        padding: '16px'
      }}>
        <div style={{ fontSize: '11px', color: '#43505e', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Suggested win-back message
        </div>
        <div style={{ color: '#edf0f5', fontSize: '14px', lineHeight: '1.7' }}>
          {selectedUser.suggested_message}
        </div>
      </div>
    </div>
  </div>
)}
        {/* CONNECT APP */}
        <div style={{
          background: '#12181f',
          border: '1px solid rgba(74,124,255,0.3)',
          borderRadius: '12px',
          padding: '28px 32px'
        }}>
          <h3 style={{
            color: '#edf0f5',
            fontSize: '16px',
            fontWeight: '500',
            marginBottom: '8px'
          }}>
            Connect your app
          </h3>
          <p style={{
            color: '#7c8592',
            fontSize: '14px',
            marginBottom: '20px',
            lineHeight: '1.6'
          }}>
            Add this one line of code to your app to start sending user activity to Vigil.
          </p>
          <div style={{
            background: '#05070b',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '8px',
            padding: '16px 20px',
            fontFamily: 'monospace',
            fontSize: '13px',
            color: '#7aa0ff'
          }}>
            {`<script src="https://vigil.app/track.js" data-key="${user?.id}"></script>`}
          </div>
        </div>

      </div>
    </main>
  )
}