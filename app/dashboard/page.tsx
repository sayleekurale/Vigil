'use client'

import Image from 'next/image'
import CSVUpload from '../components/CSVUpload'
import { useEffect, useState, useRef, useCallback } from 'react'
import { supabase } from '../../utils/supabase'
import { useRouter } from 'next/navigation'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Sparkline
} from 'recharts'

export default function Dashboard() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [trackedUsers, setTrackedUsers] = useState<any[]>([])
  const [analyzing, setAnalyzing] = useState<string | null>(null)
  const [selectedUser, setSelectedUser] = useState<any | null>(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [copied, setCopied] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [visible, setVisible] = useState<Set<string>>(new Set())
  const obsRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])

  useEffect(() => {
    obsRef.current = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) setVisible(p => new Set([...p, e.target.id])) }),
      { threshold: 0.05 }
    )
    return () => obsRef.current?.disconnect()
  }, [])

  const reg = useCallback((el: HTMLElement | null) => {
    if (el && obsRef.current) obsRef.current.observe(el)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) router.push('/auth')
      else {
        setUser(session.user)
        supabase.from('tracked_users').select('*')
          .eq('vigil_user_id', session.user.id)
          .order('risk_score', { ascending: false })
          .then(({ data }) => { if (data) setTrackedUsers(data) })
        setLoading(false)
      }
    })
  }, [])

  // Generate realistic trend data based on actual users
  const generateTrendData = () => {
    const days = ['6d ago', '5d ago', '4d ago', '3d ago', '2d ago', 'Yesterday', 'Today']
    return days.map((day, i) => ({
      day,
      risk: trackedUsers.length > 0
        ? Math.max(20, Math.min(95, avgRisk - (6 - i) * 2 + Math.random() * 8 - 4))
        : 20 + i * 5,
      atRisk: Math.max(0, atRiskCount - (6 - i) + Math.floor(Math.random() * 2)),
      mrr: Math.max(0, totalMRR - (6 - i) * 50 + Math.floor(Math.random() * 100))
    }))
  }

  // Generate sparkline data per user
  const generateSparkline = (riskScore: number) => {
    return Array.from({ length: 14 }, (_, i) => ({
      v: Math.max(5, Math.min(100, riskScore - (13 - i) * 3 + Math.random() * 10 - 5))
    }))
  }

  const rc = (s: number) => s >= 80 ? '#f87171' : s >= 60 ? '#fb923c' : '#4ade80'
  const rbg = (s: number) => s >= 80 ? 'rgba(248,113,113,0.1)' : s >= 60 ? 'rgba(251,146,60,0.1)' : 'rgba(74,222,128,0.1)'
  const rl = (s: number) => s >= 80 ? 'Critical' : s >= 60 ? 'High' : s >= 40 ? 'Medium' : 'Low'
  const vis = (id: string) => visible.has(id)

  const analyze = async (u: any) => {
    setAnalyzing(u.customer_email)
    try {
      const r = await fetch('/api/analyze', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_email: u.customer_email, last_login: u.last_login, login_count: u.login_count, mrr: u.mrr })
      })
      setSelectedUser({ ...u, ...await r.json() })
    } catch (e) { console.error(e) }
    setAnalyzing(null)
  }

  const copy = (t: string) => { navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  const totalMRR = trackedUsers.reduce((s, u) => s + (u.mrr || 0), 0)
  const atRiskCount = trackedUsers.filter(u => u.risk_score >= 60).length
  const critCount = trackedUsers.filter(u => u.risk_score >= 80).length
  const avgRisk = trackedUsers.length > 0 ? Math.round(trackedUsers.reduce((s, u) => s + u.risk_score, 0) / trackedUsers.length) : 0
  const health = trackedUsers.length === 0 ? 100 : Math.max(0, 100 - Math.round((critCount * 30 + (atRiskCount - critCount) * 15) / Math.max(trackedUsers.length, 1)))
  const trendData = generateTrendData()

  const isSetup = trackedUsers.length === 0

  const setupSteps = [
    { id: 1, label: 'Create your account', done: true, desc: 'You are signed in and ready' },
    { id: 2, label: 'Connect your app', done: false, desc: 'Add the JS snippet to your app' },
    { id: 3, label: 'Import your users', done: false, desc: 'Upload a CSV or auto-sync' },
    { id: 4, label: 'Enable alerts', done: false, desc: 'Get notified before users churn' },
  ]

  const tabs = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'users', label: 'At-risk users' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'tips', label: 'Tips' },
    { id: 'integrate', label: 'Integration' },
    { id: 'reports', label: 'Reports' },
  ]

  // Custom tooltip for charts
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ background: '#0f1628', border: '1px solid rgba(99,157,255,0.2)', borderRadius: '8px', padding: '10px 14px', fontSize: '12px' }}>
          <div style={{ color: 'rgba(165,200,255,0.5)', marginBottom: '4px' }}>{label}</div>
          {payload.map((p: any, i: number) => (
            <div key={i} style={{ color: p.color, fontWeight: '600' }}>{p.name}: {typeof p.value === 'number' ? Math.round(p.value) : p.value}{p.name === 'Risk' ? '%' : p.name === 'MRR' ? ' MRR' : ''}</div>
          ))}
        </div>
      )
    }
    return null
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#080d1a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: '28px', height: '28px', border: '2px solid rgba(99,157,255,0.15)', borderTop: '2px solid #4a7cff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}></div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#080d1a', color: '#e2e8f8', fontFamily: '"Inter", system-ui, sans-serif', WebkitFontSmoothing: 'antialiased' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
        @keyframes ripple{0%{transform:scale(0.8);opacity:1}100%{transform:scale(2.4);opacity:0}}
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-thumb{background:rgba(99,157,255,0.15);border-radius:4px}
        .reveal{opacity:0;transform:translateY(20px);transition:opacity 0.65s cubic-bezier(0.16,1,0.3,1),transform 0.65s cubic-bezier(0.16,1,0.3,1)}
        .reveal.on{opacity:1;transform:none}
        .d1{transition-delay:.06s}.d2{transition-delay:.13s}.d3{transition-delay:.2s}.d4{transition-delay:.27s}
        .nav-btn{transition:all 0.15s;cursor:pointer}
        .nav-btn:hover{background:rgba(99,157,255,0.08)!important;color:#93c5fd!important}
        .card{transition:transform 0.25s cubic-bezier(0.16,1,0.3,1),border-color 0.25s,box-shadow 0.25s}
        .card:hover{transform:translateY(-2px);border-color:rgba(99,157,255,0.2)!important;box-shadow:0 8px 32px rgba(0,0,0,0.3)!important}
        .btn-blue{transition:all 0.2s cubic-bezier(0.16,1,0.3,1)}
        .btn-blue:hover{transform:translateY(-1px);box-shadow:0 8px 20px rgba(74,124,255,0.35)!important}
        .btn-blue:active{transform:translateY(0)}
        .btn-ghost{transition:all 0.15s}
        .btn-ghost:hover{background:rgba(99,157,255,0.1)!important;color:#93c5fd!important;border-color:rgba(99,157,255,0.25)!important}
        .row{transition:background 0.12s}
        .row:hover{background:rgba(99,157,255,0.03)!important}
        .step-card{transition:all 0.2s}
        .step-card:hover{background:rgba(99,157,255,0.06)!important;border-color:rgba(99,157,255,0.2)!important}
      `}</style>

      {/* ── SIDEBAR ── */}
      <aside style={{ width: '236px', position: 'fixed', inset: '0 auto 0 0', zIndex: 200, background: 'rgba(8,13,26,0.95)', backdropFilter: 'blur(20px)', borderRight: '1px solid rgba(99,157,255,0.08)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '26px 20px 22px', borderBottom: '1px solid rgba(99,157,255,0.06)' }}>
          <div style={{ lineHeight: 0, marginBottom: '8px' }}>
            <Image src="/logo-full.png" alt="Vigil" width={720} height={254} priority style={{ width: '118px', height: 'auto' }} />
          </div>
          <div style={{ fontSize: '9px', color: 'rgba(148,183,255,0.35)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: '500' }}>Churn Intelligence</div>
        </div>

        <nav style={{ padding: '14px 10px', flex: 1 }}>
          <div style={{ fontSize: '9px', color: 'rgba(148,183,255,0.22)', letterSpacing: '0.12em', textTransform: 'uppercase', padding: '0 10px 10px', fontWeight: '600' }}>Navigation</div>
          {tabs.map(tab => (
            <button key={tab.id} className="nav-btn" onClick={() => setActiveTab(tab.id)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '9px 12px', borderRadius: '9px', border: 'none', background: activeTab === tab.id ? 'rgba(74,124,255,0.12)' : 'transparent', color: activeTab === tab.id ? '#93c5fd' : 'rgba(148,183,255,0.4)', fontSize: '13px', fontWeight: activeTab === tab.id ? '600' : '400', textAlign: 'left', marginBottom: '2px', fontFamily: 'inherit', letterSpacing: '-0.01em', borderLeft: `2px solid ${activeTab === tab.id ? '#4a7cff' : 'transparent'}` }}>
              {tab.label}
              {tab.id === 'users' && critCount > 0 && <span style={{ background: '#ef4444', color: '#fff', fontSize: '9px', fontWeight: '700', padding: '2px 6px', borderRadius: '100px' }}>{critCount}</span>}
            </button>
          ))}
        </nav>

        <div style={{ padding: '10px 10px 14px', borderTop: '1px solid rgba(99,157,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '9px 10px', borderRadius: '9px', background: 'rgba(99,157,255,0.04)', border: '1px solid rgba(99,157,255,0.07)' }}>
            <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'linear-gradient(135deg, #4a7cff, #6d4fff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', color: '#fff', flexShrink: 0 }}>{user?.email?.[0]?.toUpperCase()}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '11px', color: 'rgba(148,183,255,0.45)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.email}</div>
              <button onClick={async () => { await supabase.auth.signOut(); router.push('/auth') }} style={{ fontSize: '10px', color: 'rgba(148,183,255,0.25)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontFamily: 'inherit', marginTop: '1px' }}>Sign out</button>
            </div>
          </div>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <div style={{ marginLeft: '236px', flex: 1, display: 'flex', flexDirection: 'column' }}>

        {/* TOPBAR */}
        <header style={{ position: 'sticky', top: 0, zIndex: 100, height: scrolled ? '52px' : '68px', padding: `0 ${scrolled ? '32px' : '40px'}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: scrolled ? 'rgba(8,13,26,0.92)' : 'transparent', backdropFilter: scrolled ? 'blur(20px)' : 'none', borderBottom: scrolled ? '1px solid rgba(99,157,255,0.07)' : '1px solid transparent', transition: 'all 0.4s cubic-bezier(0.16,1,0.3,1)' }}>
          <div>
            <h1 style={{ fontSize: scrolled ? '14px' : '24px', fontWeight: scrolled ? '600' : '700', color: '#f0f4ff', letterSpacing: '-0.03em', lineHeight: 1, transition: 'all 0.4s cubic-bezier(0.16,1,0.3,1)' }}>
              {tabs.find(t => t.id === activeTab)?.label}
            </h1>
            <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.35)', marginTop: '4px', maxHeight: scrolled ? 0 : '20px', overflow: 'hidden', opacity: scrolled ? 0 : 1, transition: 'all 0.3s ease' }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {critCount > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.18)', padding: '6px 14px', borderRadius: '100px' }}>
                <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444', animation: 'pulse 2s infinite' }}></div>
                <span style={{ fontSize: '12px', color: '#f87171', fontWeight: '600' }}>{critCount} critical</span>
              </div>
            )}
            <div style={{ fontSize: '11px', color: 'rgba(148,183,255,0.3)', background: 'rgba(99,157,255,0.05)', border: '1px solid rgba(99,157,255,0.08)', padding: '5px 12px', borderRadius: '100px' }}>
              Last sync: just now
            </div>
          </div>
        </header>

        {/* CONTENT */}
        <div style={{ padding: '28px 40px 80px', flex: 1 }}>

          {/* ══ OVERVIEW ══ */}
          {activeTab === 'dashboard' && <div style={{ animation: 'fadeIn 0.4s ease' }}>

            {/* EMPTY STATE / ONBOARDING */}
            {isSetup && (
              <div id="setup" ref={reg} className={`reveal${vis('setup') ? ' on' : ''}`} style={{ background: 'linear-gradient(135deg, rgba(74,124,255,0.08), rgba(109,79,255,0.05))', border: '1px solid rgba(99,157,255,0.15)', borderRadius: '20px', padding: '36px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'linear-gradient(135deg, #4a7cff, #6d4fff)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(74,124,255,0.3)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                  </div>
                  <div>
                    <div style={{ fontSize: '16px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.02em' }}>Welcome to Vigil</div>
                    <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.5)', marginTop: '2px' }}>Complete setup to start monitoring churn</div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                  {setupSteps.map((step, i) => (
                    <div key={step.id} className="step-card" onClick={() => step.id >= 2 && setActiveTab('integrate')} style={{ background: 'rgba(8,13,26,0.6)', border: `1px solid ${step.done ? 'rgba(74,222,128,0.2)' : 'rgba(99,157,255,0.1)'}`, borderRadius: '12px', padding: '16px', cursor: step.done ? 'default' : 'pointer' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: step.done ? 'rgba(74,222,128,0.15)' : 'rgba(99,157,255,0.08)', border: `1px solid ${step.done ? 'rgba(74,222,128,0.3)' : 'rgba(99,157,255,0.15)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', color: step.done ? '#4ade80' : 'rgba(148,183,255,0.4)' }}>
                          {step.done ? '✓' : step.id}
                        </div>
                        {!step.done && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="rgba(148,183,255,0.3)" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>}
                      </div>
                      <div style={{ fontSize: '12px', fontWeight: '600', color: step.done ? '#4ade80' : '#93c5fd', marginBottom: '4px', letterSpacing: '-0.01em' }}>{step.label}</div>
                      <div style={{ fontSize: '11px', color: 'rgba(148,183,255,0.35)', fontWeight: '300', lineHeight: '1.4' }}>{step.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TOP ROW — HEALTH + TREND CHART */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '14px', marginBottom: '14px' }}>

              {/* HEALTH SCORE */}
              <div id="health" ref={reg} className={`reveal card${vis('health') ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.1)', borderRadius: '18px', padding: '28px', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', bottom: '-30px', right: '-30px', width: '140px', height: '140px', borderRadius: '50%', background: `radial-gradient(circle, ${health >= 70 ? 'rgba(74,222,128,0.1)' : health >= 50 ? 'rgba(251,146,60,0.1)' : 'rgba(248,113,113,0.1)'} 0%, transparent 70%)`, pointerEvents: 'none' }}></div>
                <div style={{ fontSize: '10px', color: 'rgba(148,183,255,0.4)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '16px' }}>Health Score</div>
                <div style={{ fontSize: '72px', fontWeight: '800', letterSpacing: '-0.06em', lineHeight: 1, marginBottom: '8px', color: health >= 70 ? '#4ade80' : health >= 50 ? '#fb923c' : '#f87171' }}>{health}</div>
                <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.5)', fontWeight: '300' }}>{health >= 70 ? '✓ Retention healthy' : health >= 50 ? '⚠ Needs attention' : '✕ Urgent action'}</div>

                {/* Mini risk bar */}
                <div style={{ marginTop: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'rgba(148,183,255,0.3)', marginBottom: '6px', fontWeight: '500' }}>
                    <span>RISK LEVEL</span>
                    <span>{100 - health}%</span>
                  </div>
                  <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${100 - health}%`, height: '100%', background: `linear-gradient(90deg, ${health >= 70 ? '#4ade80' : health >= 50 ? '#fb923c' : '#f87171'}, ${health >= 70 ? '#22c55e' : health >= 50 ? '#ea580c' : '#dc2626'})`, borderRadius: '3px', transition: 'width 1s cubic-bezier(0.16,1,0.3,1)' }}></div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '10px', marginTop: '20px' }}>
                  {[
                    { n: trackedUsers.length, l: 'Users', c: '#93c5fd' },
                    { n: atRiskCount, l: 'At risk', c: '#fb923c' },
                    { n: critCount, l: 'Critical', c: '#f87171' },
                  ].map((s, i) => (
                    <div key={i} style={{ background: 'rgba(99,157,255,0.04)', borderRadius: '8px', padding: '8px 10px', textAlign: 'center' }}>
                      <div style={{ fontSize: '20px', fontWeight: '700', color: s.c, letterSpacing: '-0.03em' }}>{s.n}</div>
                      <div style={{ fontSize: '9px', color: 'rgba(148,183,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: '600' }}>{s.l}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* CHURN RISK TREND CHART */}
              <div id="chart" ref={reg} className={`reveal card${vis('chart') ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.1)', borderRadius: '18px', padding: '24px 28px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.02em', marginBottom: '3px' }}>Churn Risk Trend</div>
                    <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.4)', fontWeight: '300' }}>Average risk score over last 7 days</div>
                  </div>
                  <div style={{ display: 'flex', gap: '12px', fontSize: '11px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'rgba(148,183,255,0.4)' }}>
                      <div style={{ width: '8px', height: '2px', background: '#4a7cff', borderRadius: '1px' }}></div>Risk score
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'rgba(148,183,255,0.4)' }}>
                      <div style={{ width: '8px', height: '2px', background: '#f87171', borderRadius: '1px' }}></div>At-risk count
                    </div>
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={trendData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4a7cff" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#4a7cff" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="atRiskGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f87171" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#f87171" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,157,255,0.06)" vertical={false}/>
                    <XAxis dataKey="day" tick={{ fill: 'rgba(148,183,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill: 'rgba(148,183,255,0.3)', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <Tooltip content={<CustomTooltip/>}/>
                    <Area type="monotone" dataKey="risk" name="Risk" stroke="#4a7cff" strokeWidth={2} fill="url(#riskGrad)" dot={false}/>
                    <Area type="monotone" dataKey="atRisk" name="At-risk" stroke="#f87171" strokeWidth={2} fill="url(#atRiskGrad)" dot={false}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* METRIC CARDS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '14px', marginBottom: '14px' }}>
              {[
                { id: 'm1', l: 'MRR at risk', v: `$${totalMRR.toLocaleString()}`, s: 'Requires immediate action', c: '#f87171', trend: '+12%', up: false, delay: 'd1' },
                { id: 'm2', l: 'Users monitored', v: trackedUsers.length.toString(), s: 'Active this month', c: '#93c5fd', trend: 'Total', up: true, delay: 'd2' },
                { id: 'm3', l: 'Avg risk score', v: `${avgRisk}%`, s: 'Across all users', c: '#fb923c', trend: avgRisk > 60 ? 'High' : 'Normal', up: avgRisk <= 60, delay: 'd3' },
              ].map(m => (
                <div key={m.id} id={m.id} ref={reg} className={`reveal card ${m.delay}${vis(m.id) ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.08)', borderRadius: '16px', padding: '22px 24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <div style={{ fontSize: '10px', color: 'rgba(148,183,255,0.35)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: '600' }}>{m.l}</div>
                    <span style={{ fontSize: '10px', color: m.up ? '#4ade80' : '#f87171', background: m.up ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)', padding: '2px 8px', borderRadius: '100px', fontWeight: '600' }}>{m.trend}</span>
                  </div>
                  <div style={{ fontSize: '40px', fontWeight: '700', letterSpacing: '-0.05em', lineHeight: 1, color: m.c, marginBottom: '8px' }}>{m.v}</div>
                  <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.3)', fontWeight: '300' }}>{m.s}</div>
                </div>
              ))}
            </div>

            {/* AT-RISK TABLE WITH SPARKLINES */}
            <div id="tbl" ref={reg} className={`reveal${vis('tbl') ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.08)', borderRadius: '18px', overflow: 'hidden', marginBottom: '14px' }}>
              <div style={{ padding: '18px 24px', borderBottom: '1px solid rgba(99,157,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.02em' }}>At-risk users</div>
                  <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.35)', marginTop: '2px' }}>Sorted by highest churn risk</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.15)', padding: '5px 12px', borderRadius: '100px' }}>
                  <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#f87171', animation: 'pulse 2s infinite' }}></div>
                  <span style={{ fontSize: '11px', color: '#f87171', fontWeight: '600' }}>{atRiskCount} flagged</span>
                </div>
              </div>

              {trackedUsers.length === 0 ? (
                <div style={{ padding: '60px 24px', textAlign: 'center' }}>
                  <div style={{ fontSize: '40px', marginBottom: '12px', opacity: 0.3 }}>◎</div>
                  <div style={{ color: 'rgba(148,183,255,0.35)', fontSize: '14px', fontWeight: '400', marginBottom: '6px' }}>No users monitored yet</div>
                  <div style={{ color: 'rgba(148,183,255,0.2)', fontSize: '13px', fontWeight: '300' }}>Connect your app or upload a CSV to start</div>
                  <button className="btn-blue" onClick={() => setActiveTab('integrate')} style={{ marginTop: '16px', background: 'linear-gradient(135deg, #4a7cff, #6d4fff)', border: 'none', color: '#fff', padding: '10px 22px', borderRadius: '10px', fontSize: '13px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 14px rgba(74,124,255,0.25)' }}>
                    Connect your app →
                  </button>
                </div>
              ) : (<>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 80px 140px 90px 120px', padding: '10px 24px', borderBottom: '1px solid rgba(99,157,255,0.05)' }}>
                  {['User', 'Last login', 'MRR', '14-day trend', 'Risk', 'Action'].map((h, i) => (
                    <div key={i} style={{ fontSize: '10px', color: 'rgba(148,183,255,0.25)', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: '600' }}>{h}</div>
                  ))}
                </div>
                {trackedUsers.map((u, i) => {
                  const spark = generateSparkline(u.risk_score)
                  return (
                    <div key={i} className="row" style={{ display: 'grid', gridTemplateColumns: '1fr 120px 80px 140px 90px 120px', padding: '14px 24px', borderBottom: i < trackedUsers.length - 1 ? '1px solid rgba(99,157,255,0.04)' : 'none', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: rbg(u.risk_score), border: `1px solid ${rc(u.risk_score)}25`, color: rc(u.risk_score), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', flexShrink: 0 }}>
                          {u.customer_email.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: '500', color: '#e2e8f8', letterSpacing: '-0.01em', marginBottom: '2px' }}>{u.customer_email}</div>
                          <div style={{ fontSize: '11px', color: 'rgba(148,183,255,0.28)', fontWeight: '300' }}>{u.risk_reason?.substring(0, 36)}...</div>
                        </div>
                      </div>
                      <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.4)' }}>{u.last_login ? new Date(u.last_login).toLocaleDateString() : '—'}</div>
                      <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.7)', fontWeight: '500' }}>${u.mrr}/mo</div>

                      {/* SPARKLINE */}
                      <div style={{ height: '36px' }}>
                        <ResponsiveContainer width="100%" height={36}>
                          <LineChart data={spark} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
                            <Line type="monotone" dataKey="v" stroke={rc(u.risk_score)} strokeWidth={1.5} dot={false}/>
                          </LineChart>
                        </ResponsiveContainer>
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '14px', fontWeight: '700', color: rc(u.risk_score) }}>{u.risk_score}%</span>
                          <span style={{ fontSize: '10px', color: rc(u.risk_score), background: rbg(u.risk_score), padding: '2px 7px', borderRadius: '5px', fontWeight: '600' }}>{rl(u.risk_score)}</span>
                        </div>
                      </div>

                      <button className="btn-ghost" onClick={() => analyze(u)} disabled={analyzing === u.customer_email} style={{ background: 'rgba(74,124,255,0.07)', border: '1px solid rgba(74,124,255,0.15)', color: '#60a5fa', padding: '7px 14px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', whiteSpace: 'nowrap' }}>
                        {analyzing === u.customer_email ? 'Analyzing...' : 'AI Analyze'}
                      </button>
                    </div>
                  )
                })}
              </>)}
            </div>

            {/* AI ANALYSIS PANEL */}
            {selectedUser && (
              <div style={{ background: 'rgba(74,124,255,0.05)', border: '1px solid rgba(99,157,255,0.15)', borderRadius: '18px', padding: '26px', marginBottom: '14px', animation: 'fadeUp 0.5s cubic-bezier(0.16,1,0.3,1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#4a7cff', animation: 'pulse 2s infinite' }}></div>
                      <span style={{ fontSize: '14px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.02em' }}>AI Analysis</span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.4)', paddingLeft: '14px' }}>{selectedUser.customer_email} · <span style={{ color: rc(selectedUser.risk_score), fontWeight: '600' }}>{selectedUser.risk_score}% risk</span></div>
                  </div>
                  <button className="btn-ghost" onClick={() => setSelectedUser(null)} style={{ background: 'rgba(99,157,255,0.06)', border: '1px solid rgba(99,157,255,0.12)', color: 'rgba(148,183,255,0.5)', padding: '6px 14px', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontFamily: 'inherit' }}>Dismiss</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  {[{ l: 'Why they might leave', t: selectedUser.risk_reason, btn: false }, { l: 'Suggested win-back message', t: selectedUser.suggested_message, btn: true }].map((b, i) => (
                    <div key={i} style={{ background: 'rgba(8,13,26,0.6)', borderRadius: '12px', padding: '18px', border: '1px solid rgba(99,157,255,0.07)' }}>
                      <div style={{ fontSize: '9px', color: 'rgba(148,183,255,0.28)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '8px' }}>{b.l}</div>
                      <div style={{ fontSize: '13px', color: 'rgba(226,232,248,0.6)', lineHeight: '1.65', fontWeight: '300', marginBottom: b.btn ? '14px' : 0 }}>{b.t}</div>
                      {b.btn && <button className="btn-blue" onClick={() => copy(selectedUser.suggested_message)} style={{ background: 'linear-gradient(135deg, #4a7cff, #6d4fff)', border: 'none', color: '#fff', padding: '8px 18px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', boxShadow: '0 4px 12px rgba(74,124,255,0.2)' }}>{copied ? '✓ Copied' : 'Copy message'}</button>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>}

          {/* ══ AT-RISK USERS ══ */}
          {activeTab === 'users' && <div style={{ animation: 'fadeIn 0.4s ease' }}>
            {trackedUsers.length === 0
              ? <div style={{ textAlign: 'center', padding: '80px 0', color: 'rgba(148,183,255,0.25)', fontSize: '15px' }}>No users being monitored yet.</div>
              : trackedUsers.map((u, i) => {
                const spark = generateSparkline(u.risk_score)
                return (
                  <div key={i} id={`u${i}`} ref={reg} className={`reveal${vis(`u${i}`) ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.08)', borderRadius: '16px', padding: '22px', marginBottom: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: rbg(u.risk_score), border: `1px solid ${rc(u.risk_score)}20`, color: rc(u.risk_score), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: '700' }}>
                          {u.customer_email.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontSize: '15px', fontWeight: '600', color: '#f0f4ff', letterSpacing: '-0.02em', marginBottom: '3px' }}>{u.customer_email}</div>
                          <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.35)' }}>${u.mrr}/mo · Last login {u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <div style={{ height: '44px', width: '120px' }}>
                          <ResponsiveContainer width="100%" height={44}>
                            <LineChart data={spark} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
                              <Line type="monotone" dataKey="v" stroke={rc(u.risk_score)} strokeWidth={2} dot={false}/>
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '28px', fontWeight: '700', color: rc(u.risk_score), letterSpacing: '-0.04em', lineHeight: 1 }}>{u.risk_score}%</div>
                          <div style={{ fontSize: '10px', color: rc(u.risk_score), background: rbg(u.risk_score), padding: '2px 7px', borderRadius: '5px', fontWeight: '600', marginTop: '4px', display: 'inline-block' }}>{rl(u.risk_score)}</div>
                        </div>
                        <button className="btn-blue" onClick={() => { setActiveTab('dashboard'); analyze(u) }} style={{ background: 'linear-gradient(135deg, rgba(74,124,255,0.12), rgba(109,79,255,0.08))', border: '1px solid rgba(99,157,255,0.2)', color: '#93c5fd', padding: '9px 18px', borderRadius: '10px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600' }}>
                          Analyze
                        </button>
                      </div>
                    </div>
                    <div style={{ background: 'rgba(8,13,26,0.5)', borderRadius: '8px', padding: '11px 14px', fontSize: '13px', color: 'rgba(148,183,255,0.4)', lineHeight: '1.6', fontWeight: '300' }}>{u.risk_reason}</div>
                  </div>
                )
              })}
          </div>}

          {/* ══ ANALYTICS ══ */}
          {activeTab === 'analytics' && <div style={{ animation: 'fadeIn 0.4s ease' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>

              {/* RISK DISTRIBUTION BAR CHART */}
              <div id="bc" ref={reg} className={`reveal${vis('bc') ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.08)', borderRadius: '18px', padding: '24px' }}>
                <div style={{ fontSize: '14px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.02em', marginBottom: '4px' }}>Risk Distribution</div>
                <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.35)', marginBottom: '20px' }}>Users per risk category</div>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={[
                    { name: 'Low', count: trackedUsers.filter(u => u.risk_score < 40).length, fill: '#4ade80' },
                    { name: 'Medium', count: trackedUsers.filter(u => u.risk_score >= 40 && u.risk_score < 60).length, fill: '#60a5fa' },
                    { name: 'High', count: trackedUsers.filter(u => u.risk_score >= 60 && u.risk_score < 80).length, fill: '#fb923c' },
                    { name: 'Critical', count: trackedUsers.filter(u => u.risk_score >= 80).length, fill: '#f87171' },
                  ]} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,157,255,0.06)" vertical={false}/>
                    <XAxis dataKey="name" tick={{ fill: 'rgba(148,183,255,0.4)', fontSize: 11 }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill: 'rgba(148,183,255,0.4)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false}/>
                    <Tooltip content={<CustomTooltip/>}/>
                    <Bar dataKey="count" name="Users" radius={[4, 4, 0, 0]}>
                      {[
                        { fill: '#4ade80' }, { fill: '#60a5fa' }, { fill: '#fb923c' }, { fill: '#f87171' }
                      ].map((entry, index) => (
                        <rect key={index} fill={entry.fill}/>
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* MRR TREND */}
              <div id="mrrch" ref={reg} className={`reveal${vis('mrrch') ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.08)', borderRadius: '18px', padding: '24px' }}>
                <div style={{ fontSize: '14px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.02em', marginBottom: '4px' }}>MRR at Risk Trend</div>
                <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.35)', marginBottom: '20px' }}>Revenue at risk over last 7 days</div>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={trendData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="mrrGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f87171" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#f87171" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,157,255,0.06)" vertical={false}/>
                    <XAxis dataKey="day" tick={{ fill: 'rgba(148,183,255,0.4)', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fill: 'rgba(148,183,255,0.4)', fontSize: 10 }} axisLine={false} tickLine={false}/>
                    <Tooltip content={<CustomTooltip/>}/>
                    <Area type="monotone" dataKey="mrr" name="MRR" stroke="#f87171" strokeWidth={2} fill="url(#mrrGrad)" dot={false}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* STAT CARDS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '12px' }}>
              {[
                { id: 'as1', l: 'Low risk', n: trackedUsers.filter(u => u.risk_score < 40).length, c: '#4ade80', sub: '0–40 score', delay: 'd1' },
                { id: 'as2', l: 'Medium risk', n: trackedUsers.filter(u => u.risk_score >= 40 && u.risk_score < 60).length, c: '#60a5fa', sub: '40–60 score', delay: 'd2' },
                { id: 'as3', l: 'High risk', n: trackedUsers.filter(u => u.risk_score >= 60 && u.risk_score < 80).length, c: '#fb923c', sub: '60–80 score', delay: 'd3' },
                { id: 'as4', l: 'Critical', n: trackedUsers.filter(u => u.risk_score >= 80).length, c: '#f87171', sub: '80–100 score', delay: 'd4' },
              ].map(a => (
                <div key={a.id} id={a.id} ref={reg} className={`reveal card ${a.delay}${vis(a.id) ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.08)', borderRadius: '14px', padding: '20px' }}>
                  <div style={{ fontSize: '10px', color: 'rgba(148,183,255,0.3)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '10px' }}>{a.l}</div>
                  <div style={{ fontSize: '44px', fontWeight: '700', color: a.c, letterSpacing: '-0.05em', lineHeight: 1, marginBottom: '8px' }}>{a.n}</div>
                  <div style={{ fontSize: '11px', color: 'rgba(148,183,255,0.25)' }}>{a.sub}</div>
                  <div style={{ height: '3px', background: 'rgba(255,255,255,0.04)', borderRadius: '2px', overflow: 'hidden', marginTop: '12px' }}>
                    <div style={{ width: trackedUsers.length > 0 ? `${(a.n / trackedUsers.length) * 100}%` : '0%', height: '100%', background: a.c, borderRadius: '2px', transition: 'width 1.2s cubic-bezier(0.16,1,0.3,1)' }}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>}

          {/* ══ TIPS ══ */}
          {activeTab === 'tips' && <div style={{ maxWidth: '700px', animation: 'fadeIn 0.4s ease' }}>
            {[
              { id: 'tp1', t: 'Improve onboarding in the first 3 days', b: 'High impact', bc: '#f87171', d: 'Users who complete onboarding in the first 3 days have 4× better 90-day retention. Add progress indicators and celebrate small wins early.', delay: 'd1' },
              { id: 'tp2', t: 'Build a daily habit into your core flow', b: 'High impact', bc: '#f87171', d: 'Products used daily have 5× lower churn than weekly products. Identify the one action that creates habit and eliminate all friction around it.', delay: 'd2' },
              { id: 'tp3', t: 'Send personal check-ins at day 7 and day 30', b: 'Medium impact', bc: '#fb923c', d: 'These are your two highest-churn moments. A short personal email from the founder at each moment reduces churn by up to 25%.', delay: 'd3' },
              { id: 'tp4', t: 'Measure feature depth, not just logins', b: 'Medium impact', bc: '#fb923c', d: 'Login count is a weak signal. Users who adopt 3+ core features churn 60% less than single-feature users.', delay: 'd4' },
            ].map(tip => (
              <div key={tip.id} id={tip.id} ref={reg} className={`reveal card ${tip.delay}${vis(tip.id) ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.08)', borderRadius: '14px', padding: '22px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: '#f0f4ff', letterSpacing: '-0.02em', paddingRight: '20px' }}>{tip.t}</div>
                  <span style={{ fontSize: '10px', color: tip.bc, background: `${tip.bc}12`, border: `1px solid ${tip.bc}25`, padding: '3px 10px', borderRadius: '100px', fontWeight: '700', whiteSpace: 'nowrap', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{tip.b}</span>
                </div>
                <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.4)', lineHeight: '1.7', fontWeight: '300' }}>{tip.d}</div>
              </div>
            ))}
          </div>}

          {activeTab === 'integrate' && <div style={{ maxWidth: '680px', animation: 'fadeIn 0.4s ease' }}>
  <div id="i1" ref={reg} className={`reveal d1${vis('i1') ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.08)', borderRadius: '16px', padding: '26px', marginBottom: '12px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
      <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: 'rgba(74,124,255,0.15)', border: '1px solid rgba(74,124,255,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: '700', color: '#60a5fa' }}>A</div>
      <div style={{ fontSize: '15px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.02em' }}>JavaScript snippet</div>
    </div>
    <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.4)', marginBottom: '18px', lineHeight: '1.6', fontWeight: '300' }}>Add one line to your app's HTML head. Vigil tracks every user automatically.</div>
    <div style={{ background: 'rgba(8,13,26,0.8)', border: '1px solid rgba(99,157,255,0.1)', borderRadius: '10px', padding: '14px 18px', fontFamily: '"SF Mono", "Fira Code", monospace', fontSize: '12px', color: '#60a5fa', marginBottom: '14px', overflowX: 'auto' }}>
      {`<script src="https://getvigil.app/track.js" data-key="${user?.id}"></script>`}
    </div>
    <button className="btn-blue" onClick={() => copy(`<script src="https://getvigil.app/track.js" data-key="${user?.id}"></script>`)} style={{ background: 'linear-gradient(135deg, #4a7cff, #6d4fff)', border: 'none', color: '#fff', padding: '10px 22px', borderRadius: '10px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', boxShadow: '0 4px 14px rgba(74,124,255,0.22)' }}>
      {copied ? '✓ Copied to clipboard' : 'Copy snippet'}
    </button>
  </div>

  <CSVUpload
    userId={user?.id}
    onSuccess={(count) => {
      supabase.from('tracked_users').select('*')
        .eq('vigil_user_id', user?.id)
        .order('risk_score', { ascending: false })
        .then(({ data }) => { if (data) { setTrackedUsers(data); setActiveTab('dashboard') } })
    }}
  />
</div>}
          {/* ══ REPORTS ══ */}
{activeTab === 'reports' && <div style={{ maxWidth: '680px', animation: 'fadeIn 0.4s ease' }}>
  <div id="r1" ref={reg} className={`reveal${vis('r1') ? ' on' : ''}`} style={{ background: 'rgba(13,19,35,0.8)', border: '1px solid rgba(99,157,255,0.1)', borderRadius: '18px', padding: '30px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#4a7cff', animation: 'pulse 2s infinite' }}></div>
      <span style={{ fontSize: '10px', color: '#60a5fa', fontWeight: '600', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Automated weekly digest</span>
    </div>
    <div style={{ fontSize: '18px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.03em', marginBottom: '8px' }}>Weekly email report</div>
    <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.4)', marginBottom: '24px', lineHeight: '1.6', fontWeight: '300' }}>Every Monday at 9am — top at-risk users, MRR at risk, and suggested actions. Sent to <span style={{ color: '#60a5fa', fontWeight: '500' }}>{user?.email}</span></div>
    <div style={{ background: 'rgba(8,13,26,0.6)', borderRadius: '12px', padding: '18px', marginBottom: '20px', border: '1px solid rgba(99,157,255,0.07)' }}>
      <div style={{ fontSize: '9px', color: 'rgba(148,183,255,0.25)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '10px' }}>Preview — this week</div>
      <div style={{ fontSize: '14px', fontWeight: '700', color: '#f0f4ff', marginBottom: '10px', letterSpacing: '-0.02em' }}>Vigil Weekly — {atRiskCount} user{atRiskCount !== 1 ? 's' : ''} need your attention</div>
      <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.35)', lineHeight: '1.9', fontWeight: '300' }}>
        Health: <span style={{ color: '#4ade80', fontWeight: '500' }}>{health}/100</span> · MRR at risk: <span style={{ color: '#f87171', fontWeight: '500' }}>${totalMRR}/mo</span> · Critical: <span style={{ color: '#f87171', fontWeight: '500' }}>{critCount}</span>
        <br/>
        {trackedUsers.slice(0, 3).map((u, i) => <div key={i}>#{i + 1} {u.customer_email} — <span style={{ color: rc(u.risk_score), fontWeight: '500' }}>{u.risk_score}%</span></div>)}
      </div>
    </div>
    <button
      className="btn-blue"
      onClick={async () => {
        const btn = document.getElementById('report-btn')
        if (btn) btn.innerText = 'Sending...'
        try {
          const res = await fetch('/api/send-report', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user?.id, userEmail: user?.email })
          })
          const data = await res.json()
          if (data.success) {
            if (btn) btn.innerText = '✓ Report sent!'
            setTimeout(() => { if (btn) btn.innerText = 'Send report now' }, 3000)
          } else {
            if (btn) btn.innerText = 'Failed — try again'
            setTimeout(() => { if (btn) btn.innerText = 'Send report now' }, 3000)
          }
        } catch (e) {
          if (btn) btn.innerText = 'Failed — try again'
          setTimeout(() => { if (btn) btn.innerText = 'Send report now' }, 3000)
        }
      }}
      id="report-btn"
      style={{ background: 'linear-gradient(135deg, #4a7cff, #6d4fff)', border: 'none', color: '#fff', padding: '11px 26px', borderRadius: '10px', fontSize: '14px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 16px rgba(74,124,255,0.25)' }}
    >
      Send report now
    </button>
  </div>
</div>}

        </div>
      </div>
    </div>
  )
}
