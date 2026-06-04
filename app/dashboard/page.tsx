'use client'

import Image from 'next/image'
import type { User } from '@supabase/supabase-js'
import { useEffect, useState, useRef, useCallback } from 'react'
import { supabase } from '../../utils/supabase'
import { useRouter } from 'next/navigation'

type TrackedUser = {
  customer_email: string
  last_login: string | null
  login_count: number | null
  mrr: number | null
  risk_score: number
  risk_reason: string
}

type AnalyzedUser = TrackedUser & {
  suggested_message: string
}

export default function Dashboard() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [trackedUsers, setTrackedUsers] = useState<TrackedUser[]>([])
  const [analyzing, setAnalyzing] = useState<string | null>(null)
  const [selectedUser, setSelectedUser] = useState<AnalyzedUser | null>(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [copied, setCopied] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [visible, setVisible] = useState<Set<string>>(new Set())
  const obsRef = useRef<IntersectionObserver | null>(null)
  const routerRef = useRef(router)

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])

  useEffect(() => {
    obsRef.current = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) setVisible(p => new Set([...p, e.target.id])) }),
      { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
    )
    return () => obsRef.current?.disconnect()
  }, [])

  const reg = useCallback((el: HTMLElement | null) => {
    if (el && obsRef.current) obsRef.current.observe(el)
  }, [])

  useEffect(() => {
    routerRef.current = router
  }, [router])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) routerRef.current.push('/auth')
      else {
        setUser(session.user)
        supabase.from('tracked_users').select('*').eq('vigil_user_id', session.user.id).order('risk_score', { ascending: false })
          .then(({ data }) => { if (data) setTrackedUsers(data as TrackedUser[]) })
        setLoading(false)
      }
    })
  }, [])

  const rc = (s: number) => s >= 80 ? '#ff6b81' : s >= 60 ? '#ffa94d' : '#69db7c'
  const rbg = (s: number) => s >= 80 ? 'rgba(255,107,129,0.12)' : s >= 60 ? 'rgba(255,169,77,0.12)' : 'rgba(105,219,124,0.12)'
  const rl = (s: number) => s >= 80 ? 'Critical' : s >= 60 ? 'High' : s >= 40 ? 'Medium' : 'Low'
  const vis = (id: string) => visible.has(id)

  const analyze = async (u: TrackedUser) => {
    setAnalyzing(u.customer_email)
    try {
      const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer_email: u.customer_email, last_login: u.last_login, login_count: u.login_count, mrr: u.mrr }) })
      setSelectedUser({ ...u, ...await r.json() } as AnalyzedUser)
    } catch (e) { console.error(e) }
    setAnalyzing(null)
  }

  const copy = (t: string) => { navigator.clipboard.writeText(t); setCopied(true); setTimeout(() => setCopied(false), 2000) }

  const mrr = trackedUsers.reduce((s, u) => s + (u.mrr || 0), 0)
  const atRisk = trackedUsers.filter(u => u.risk_score >= 60).length
  const crit = trackedUsers.filter(u => u.risk_score >= 80).length
  const health = trackedUsers.length === 0 ? 100 : Math.max(0, 100 - Math.round((crit * 30 + (atRisk - crit) * 15) / Math.max(trackedUsers.length, 1)))
  const avgRisk = trackedUsers.length > 0 ? Math.round(trackedUsers.reduce((s, u) => s + u.risk_score, 0) / trackedUsers.length) : 0

  const tabs = [
    { id: 'dashboard', label: 'Overview', icon: '⬡' },
    { id: 'users', label: 'At-risk users', icon: '◎' },
    { id: 'analytics', label: 'Analytics', icon: '◈' },
    { id: 'tips', label: 'Tips', icon: '◇' },
    { id: 'integrate', label: 'Integration', icon: '⟁' },
    { id: 'reports', label: 'Reports', icon: '▨' },
  ]

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#060b18', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: '32px', height: '32px', border: '2px solid rgba(99,157,255,0.2)', borderTop: '2px solid #639dff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}></div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#060b18', color: '#e8edf8', fontFamily: '"Inter", "SF Pro Display", system-ui, sans-serif', WebkitFontSmoothing: 'antialiased' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.5;transform:scale(0.8)}}
        @keyframes glow{0%,100%{box-shadow:0 0 20px rgba(99,157,255,0.3)}50%{box-shadow:0 0 40px rgba(99,157,255,0.6)}}
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:rgba(99,157,255,0.2);border-radius:4px}
        .reveal{opacity:0;transform:translateY(24px);transition:opacity 0.7s cubic-bezier(0.16,1,0.3,1),transform 0.7s cubic-bezier(0.16,1,0.3,1)}
        .reveal.on{opacity:1;transform:none}
        .reveal.d1{transition-delay:0.05s}.reveal.d2{transition-delay:0.12s}.reveal.d3{transition-delay:0.19s}.reveal.d4{transition-delay:0.26s}
        .nav-item{transition:all 0.2s cubic-bezier(0.16,1,0.3,1)}
        .nav-item:hover{background:rgba(99,157,255,0.08)!important;color:#a5c8ff!important}
        .card-hover{transition:all 0.3s cubic-bezier(0.16,1,0.3,1)}
        .card-hover:hover{transform:translateY(-3px);border-color:rgba(99,157,255,0.25)!important}
        .row-hover{transition:background 0.15s}
        .row-hover:hover{background:rgba(99,157,255,0.04)!important}
        .btn-primary{transition:all 0.2s cubic-bezier(0.16,1,0.3,1)}
        .btn-primary:hover{transform:translateY(-1px);box-shadow:0 8px 24px rgba(99,157,255,0.3)!important}
        .btn-primary:active{transform:translateY(0)}
        .btn-ghost{transition:all 0.15s}
        .btn-ghost:hover{background:rgba(99,157,255,0.1)!important;border-color:rgba(99,157,255,0.3)!important;color:#a5c8ff!important}
      `}</style>

      {/* ── SIDEBAR ── */}
      <aside style={{
        width: '240px', position: 'fixed', inset: '0 auto 0 0', zIndex: 200,
        background: 'rgba(6,11,24,0.9)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
        borderRight: '1px solid rgba(99,157,255,0.08)',
        display: 'flex', flexDirection: 'column'
      }}>
        {/* Sidebar glow */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '200px', background: 'linear-gradient(180deg, rgba(99,157,255,0.05) 0%, transparent 100%)', pointerEvents: 'none' }}></div>

        {/* Logo */}
        <div style={{ padding: '28px 20px 24px', borderBottom: '1px solid rgba(99,157,255,0.07)', position: 'relative' }}>
          <div style={{ marginBottom: '8px', lineHeight: 0 }}>
            <Image src="/logo-full.png" alt="Vigil" width={720} height={254} priority style={{ width: '112px', height: 'auto' }} />
          </div>
          <div style={{ fontSize: '9px', color: 'rgba(165,200,255,0.4)', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: '500' }}>Churn Intelligence</div>
        </div>

        {/* Nav */}
        <nav style={{ padding: '16px 12px', flex: 1, overflowY: 'auto' }}>
          <div style={{ fontSize: '9px', color: 'rgba(165,200,255,0.25)', letterSpacing: '0.14em', textTransform: 'uppercase', padding: '0 8px 12px', fontWeight: '600' }}>Main menu</div>
          {tabs.map(tab => (
            <button key={tab.id} className="nav-item" onClick={() => setActiveTab(tab.id)} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              width: '100%', padding: '10px 14px', borderRadius: '10px', border: 'none',
              background: activeTab === tab.id ? 'rgba(99,157,255,0.12)' : 'transparent',
              color: activeTab === tab.id ? '#a5c8ff' : 'rgba(165,200,255,0.4)',
              fontSize: '13px', fontWeight: activeTab === tab.id ? '600' : '400',
              cursor: 'pointer', textAlign: 'left', marginBottom: '2px', fontFamily: 'inherit',
              letterSpacing: '-0.01em',
              borderLeft: activeTab === tab.id ? '2px solid #4a7cff' : '2px solid transparent'
            }}>
              <span>{tab.label}</span>
              {tab.id === 'users' && crit > 0 && (
                <span style={{ background: 'linear-gradient(135deg, #ff453a, #ff6b6b)', color: '#fff', fontSize: '9px', fontWeight: '700', padding: '2px 7px', borderRadius: '100px', animation: 'glow 2s infinite' }}>{crit}</span>
              )}
            </button>
          ))}
        </nav>

        {/* User section */}
        <div style={{ padding: '12px 12px 16px', borderTop: '1px solid rgba(99,157,255,0.07)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(99,157,255,0.05)', border: '1px solid rgba(99,157,255,0.08)' }}>
            <div style={{
              width: '32px', height: '32px', borderRadius: '50%',
              background: 'linear-gradient(135deg, #4a7cff, #7c5cfc)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '12px', fontWeight: '700', color: '#fff', flexShrink: 0,
              boxShadow: '0 2px 8px rgba(74,124,255,0.3)'
            }}>{user?.email?.[0]?.toUpperCase()}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '11px', color: 'rgba(165,200,255,0.5)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.email}</div>
              <button onClick={async () => { await supabase.auth.signOut(); router.push('/auth') }} style={{ fontSize: '10px', color: 'rgba(165,200,255,0.3)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontFamily: 'inherit', marginTop: '2px' }}>Sign out</button>
            </div>
          </div>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <div style={{ marginLeft: '240px', flex: 1, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>

        {/* ── TOPBAR ── */}
        <header style={{
          position: 'sticky', top: 0, zIndex: 100,
          height: scrolled ? '54px' : '70px',
          padding: `0 ${scrolled ? '36px' : '44px'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: scrolled ? 'rgba(6,11,24,0.9)' : 'transparent',
          backdropFilter: scrolled ? 'blur(24px)' : 'none',
          WebkitBackdropFilter: scrolled ? 'blur(24px)' : 'none',
          borderBottom: scrolled ? '1px solid rgba(99,157,255,0.08)' : '1px solid transparent',
          transition: 'all 0.4s cubic-bezier(0.16,1,0.3,1)'
        }}>
          <div>
            <h1 style={{
              fontSize: scrolled ? '15px' : '26px',
              fontWeight: scrolled ? '600' : '700',
              color: '#f0f4ff', letterSpacing: scrolled ? '-0.01em' : '-0.04em',
              lineHeight: 1, transition: 'all 0.4s cubic-bezier(0.16,1,0.3,1)'
            }}>
              {tabs.find(t => t.id === activeTab)?.label}
            </h1>
            <div style={{
              fontSize: '12px', color: 'rgba(165,200,255,0.35)', fontWeight: '400',
              marginTop: scrolled ? 0 : '5px',
              maxHeight: scrolled ? 0 : '20px', overflow: 'hidden',
              opacity: scrolled ? 0 : 1, transition: 'all 0.35s ease',
              letterSpacing: '-0.01em'
            }}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </div>
          </div>
          {crit > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              background: 'rgba(255,107,129,0.1)', border: '1px solid rgba(255,107,129,0.2)',
              padding: '7px 16px', borderRadius: '100px'
            }}>
              <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ff6b81', animation: 'pulse 2s infinite' }}></div>
              <span style={{ fontSize: '12px', color: '#ff6b81', fontWeight: '600', letterSpacing: '-0.01em' }}>{crit} critical alert{crit > 1 ? 's' : ''}</span>
            </div>
          )}
        </header>

        {/* ── CONTENT ── */}
        <div style={{ padding: '32px 44px 80px', flex: 1 }}>

          {/* ══ OVERVIEW ══ */}
          {activeTab === 'dashboard' && <div style={{ animation: 'fadeIn 0.5s ease' }}>

            {/* HERO HEALTH CARD */}
            <div id="hero" ref={reg} className={`reveal${vis('hero') ? ' on' : ''}`} style={{
              borderRadius: '24px', marginBottom: '20px',
              background: 'linear-gradient(135deg, rgba(74,124,255,0.12) 0%, rgba(124,92,252,0.08) 50%, rgba(6,11,24,0) 100%)',
              border: '1px solid rgba(99,157,255,0.15)',
              padding: '44px 48px', position: 'relative', overflow: 'hidden'
            }}>
              {/* Background orbs */}
              <div style={{ position: 'absolute', top: '-80px', right: '-80px', width: '300px', height: '300px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(74,124,255,0.12) 0%, transparent 70%)', pointerEvents: 'none' }}></div>
              <div style={{ position: 'absolute', bottom: '-60px', right: '200px', width: '200px', height: '200px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(124,92,252,0.08) 0%, transparent 70%)', pointerEvents: 'none' }}></div>

              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', position: 'relative' }}>
                <div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(99,157,255,0.1)', border: '1px solid rgba(99,157,255,0.2)', padding: '4px 12px', borderRadius: '100px', marginBottom: '20px' }}>
                    <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: health >= 70 ? '#69db7c' : health >= 50 ? '#ffa94d' : '#ff6b81' }}></div>
                    <span style={{ fontSize: '11px', color: 'rgba(165,200,255,0.7)', fontWeight: '500', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Retention Health Score</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '14px' }}>
                    <span style={{
                      fontSize: '100px', fontWeight: '800', lineHeight: 1, letterSpacing: '-0.06em',
                      color: health >= 70 ? '#69db7c' : health >= 50 ? '#ffa94d' : '#ff6b81',
                      background: `linear-gradient(135deg, ${health >= 70 ? '#69db7c, #2ecc71' : health >= 50 ? '#ffa94d, #f39c12' : '#ff6b81, #e74c3c'})`,
                      WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text'
                    }}>{health}</span>
                    <span style={{ fontSize: '28px', fontWeight: '300', color: 'rgba(165,200,255,0.25)', letterSpacing: '-0.02em', paddingBottom: '10px' }}>/100</span>
                  </div>
                  <div style={{ fontSize: '15px', color: 'rgba(165,200,255,0.5)', fontWeight: '400', letterSpacing: '-0.02em' }}>
                    {health >= 70 ? '✓  Retention is healthy' : health >= 50 ? '⚠  Some users need attention' : '✕  Urgent action required'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '40px', paddingBottom: '8px' }}>
                  {[
                    { n: trackedUsers.length, l: 'Monitored', c: '#a5c8ff' },
                    { n: atRisk, l: 'At risk', c: '#ffa94d' },
                    { n: crit, l: 'Critical', c: '#ff6b81' },
                  ].map((s, i) => (
                    <div key={i} style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '48px', fontWeight: '700', color: s.c, letterSpacing: '-0.05em', lineHeight: 1, marginBottom: '6px' }}>{s.n}</div>
                      <div style={{ fontSize: '10px', color: 'rgba(165,200,255,0.3)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: '600' }}>{s.l}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* METRIC CARDS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '14px', marginBottom: '20px' }}>
              {[
                { id: 'mc1', l: 'MRR at risk', v: `$${mrr.toLocaleString()}`, s: 'From at-risk users', c: '#ff6b81', gc: '#ff6b81, #e74c3c', delay: 'd1' },
                { id: 'mc2', l: 'Users monitored', v: trackedUsers.length.toString(), s: 'Active this month', c: '#4a7cff', gc: '#4a7cff, #7c5cfc', delay: 'd2' },
                { id: 'mc3', l: 'Average risk score', v: `${avgRisk}%`, s: 'Across all users', c: '#ffa94d', gc: '#ffa94d, #f39c12', delay: 'd3' },
              ].map(m => (
                <div key={m.id} id={m.id} ref={reg} className={`reveal card-hover ${m.delay}${vis(m.id) ? ' on' : ''}`} style={{
                  background: `linear-gradient(135deg, rgba(${m.c === '#ff6b81' ? '255,107,129' : m.c === '#4a7cff' ? '74,124,255' : '255,169,77'},0.08) 0%, rgba(6,11,24,0) 100%)`,
                  border: `1px solid rgba(${m.c === '#ff6b81' ? '255,107,129' : m.c === '#4a7cff' ? '74,124,255' : '255,169,77'},0.15)`,
                  borderRadius: '18px', padding: '28px 30px', position: 'relative', overflow: 'hidden'
                }}>
                  <div style={{ position: 'absolute', top: '-20px', right: '-20px', width: '100px', height: '100px', borderRadius: '50%', background: `radial-gradient(circle, rgba(${m.c === '#ff6b81' ? '255,107,129' : m.c === '#4a7cff' ? '74,124,255' : '255,169,77'},0.1) 0%, transparent 70%)`, pointerEvents: 'none' }}></div>
                  <div style={{ fontSize: '10px', color: 'rgba(165,200,255,0.35)', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '16px' }}>{m.l}</div>
                  <div style={{ fontSize: '44px', fontWeight: '700', letterSpacing: '-0.05em', lineHeight: 1, marginBottom: '10px', background: `linear-gradient(135deg, ${m.gc})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>{m.v}</div>
                  <div style={{ fontSize: '12px', color: 'rgba(165,200,255,0.3)', fontWeight: '400' }}>{m.s}</div>
                </div>
              ))}
            </div>

            {/* AT-RISK TABLE */}
            <div id="tbl" ref={reg} className={`reveal${vis('tbl') ? ' on' : ''}`} style={{
              background: 'rgba(15,22,42,0.6)', border: '1px solid rgba(99,157,255,0.1)',
              borderRadius: '20px', overflow: 'hidden', marginBottom: '16px',
              backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)'
            }}>
              <div style={{ padding: '20px 28px', borderBottom: '1px solid rgba(99,157,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.03em' }}>At-risk users</div>
                  <div style={{ fontSize: '12px', color: 'rgba(165,200,255,0.35)', marginTop: '2px', fontWeight: '400' }}>Users showing churn signals</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,107,129,0.1)', border: '1px solid rgba(255,107,129,0.2)', padding: '6px 14px', borderRadius: '100px' }}>
                  <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#ff6b81', animation: 'pulse 2s infinite' }}></div>
                  <span style={{ fontSize: '11px', color: '#ff6b81', fontWeight: '600' }}>{atRisk} flagged</span>
                </div>
              </div>

              {trackedUsers.length === 0 ? (
                <div style={{ padding: '72px 28px', textAlign: 'center' }}>
                  <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'rgba(99,157,255,0.06)', border: '1px solid rgba(99,157,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', fontSize: '22px', color: 'rgba(165,200,255,0.3)' }}>◎</div>
                  <div style={{ color: 'rgba(165,200,255,0.4)', fontSize: '15px', fontWeight: '500', marginBottom: '6px' }}>No users monitored yet</div>
                  <div style={{ color: 'rgba(165,200,255,0.2)', fontSize: '13px', fontWeight: '300' }}>Connect your app to start tracking churn signals</div>
                </div>
              ) : (<>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 90px 100px 120px', padding: '10px 28px', borderBottom: '1px solid rgba(99,157,255,0.06)' }}>
                  {['User', 'Last login', 'MRR', 'Risk level', ''].map((h, i) => (
                    <div key={i} style={{ fontSize: '10px', color: 'rgba(165,200,255,0.25)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: '600' }}>{h}</div>
                  ))}
                </div>
                {trackedUsers.map((u, i) => (
                  <div key={i} className="row-hover" style={{ display: 'grid', gridTemplateColumns: '1fr 120px 90px 100px 120px', padding: '15px 28px', borderBottom: i < trackedUsers.length - 1 ? '1px solid rgba(99,157,255,0.05)' : 'none', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: rbg(u.risk_score), border: `1px solid ${rc(u.risk_score)}30`, color: rc(u.risk_score), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700', flexShrink: 0 }}>
                        {u.customer_email.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: '500', color: '#e8edf8', letterSpacing: '-0.01em', marginBottom: '3px' }}>{u.customer_email}</div>
                        <div style={{ fontSize: '11px', color: 'rgba(165,200,255,0.3)', fontWeight: '300' }}>{u.risk_reason?.substring(0, 42)}...</div>
                      </div>
                    </div>
                    <div style={{ fontSize: '13px', color: 'rgba(165,200,255,0.4)', fontWeight: '300' }}>{u.last_login ? new Date(u.last_login).toLocaleDateString() : '—'}</div>
                    <div style={{ fontSize: '13px', color: 'rgba(165,200,255,0.7)', fontWeight: '500' }}>${u.mrr}/mo</div>
                    <div>
                      <span style={{ fontSize: '11px', fontWeight: '600', color: rc(u.risk_score), background: rbg(u.risk_score), padding: '4px 10px', borderRadius: '6px', letterSpacing: '0.01em' }}>{rl(u.risk_score)}</span>
                    </div>
                    <button className="btn-ghost" onClick={() => analyze(u)} disabled={analyzing === u.customer_email} style={{ background: 'rgba(74,124,255,0.08)', border: '1px solid rgba(74,124,255,0.2)', color: '#639dff', padding: '7px 14px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', whiteSpace: 'nowrap' }}>
                      {analyzing === u.customer_email ? 'Analyzing...' : 'AI Analyze'}
                    </button>
                  </div>
                ))}
              </>)}
            </div>

            {/* AI ANALYSIS PANEL */}
            {selectedUser && (
              <div style={{ background: 'rgba(74,124,255,0.06)', border: '1px solid rgba(99,157,255,0.2)', borderRadius: '20px', padding: '28px', marginBottom: '16px', animation: 'fadeUp 0.5s cubic-bezier(0.16,1,0.3,1)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.03em', marginBottom: '4px' }}>AI Churn Analysis</div>
                    <div style={{ fontSize: '12px', color: 'rgba(165,200,255,0.4)' }}>{selectedUser.customer_email} · <span style={{ color: rc(selectedUser.risk_score), fontWeight: '600' }}>{selectedUser.risk_score}% risk</span></div>
                  </div>
                  <button className="btn-ghost" onClick={() => setSelectedUser(null)} style={{ background: 'rgba(99,157,255,0.06)', border: '1px solid rgba(99,157,255,0.15)', color: 'rgba(165,200,255,0.5)', padding: '7px 16px', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontFamily: 'inherit' }}>Dismiss</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  {[
                    { l: 'Why they might leave', t: selectedUser.risk_reason, btn: false },
                    { l: 'Suggested win-back message', t: selectedUser.suggested_message, btn: true }
                  ].map((b, i) => (
                    <div key={i} style={{ background: 'rgba(6,11,24,0.5)', borderRadius: '14px', padding: '20px', border: '1px solid rgba(99,157,255,0.08)' }}>
                      <div style={{ fontSize: '9px', color: 'rgba(165,200,255,0.3)', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '10px' }}>{b.l}</div>
                      <div style={{ fontSize: '14px', color: 'rgba(232,237,248,0.65)', lineHeight: '1.65', fontWeight: '300', marginBottom: b.btn ? '14px' : 0 }}>{b.t}</div>
                      {b.btn && (
                        <button className="btn-primary" onClick={() => copy(selectedUser.suggested_message)} style={{ background: 'linear-gradient(135deg, #4a7cff, #7c5cfc)', border: 'none', color: '#fff', padding: '8px 18px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', boxShadow: '0 4px 12px rgba(74,124,255,0.25)' }}>
                          {copied ? '✓ Copied' : 'Copy message'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>}

          {/* ══ AT-RISK USERS ══ */}
          {activeTab === 'users' && <div style={{ animation: 'fadeIn 0.4s ease' }}>
            {trackedUsers.length === 0
              ? <div style={{ textAlign: 'center', padding: '80px 0', color: 'rgba(165,200,255,0.25)', fontSize: '15px', fontWeight: '300' }}>No users being monitored yet.</div>
              : trackedUsers.map((u, i) => (
                <div key={i} id={`u${i}`} ref={reg} className={`reveal${vis(`u${i}`) ? ' on' : ''}`} style={{ background: 'rgba(15,22,42,0.5)', border: '1px solid rgba(99,157,255,0.1)', borderRadius: '16px', padding: '24px', marginBottom: '10px', backdropFilter: 'blur(8px)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                      <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: rbg(u.risk_score), border: `1px solid ${rc(u.risk_score)}25`, color: rc(u.risk_score), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: '700' }}>
                        {u.customer_email.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: '600', color: '#f0f4ff', letterSpacing: '-0.02em', marginBottom: '3px' }}>{u.customer_email}</div>
                        <div style={{ fontSize: '12px', color: 'rgba(165,200,255,0.35)', fontWeight: '300' }}>${u.mrr}/mo · {u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <span style={{ fontSize: '36px', fontWeight: '700', letterSpacing: '-0.04em', background: `linear-gradient(135deg, ${rc(u.risk_score)}, ${rc(u.risk_score)}88)`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>{u.risk_score}%</span>
                      <button className="btn-primary" onClick={() => { setActiveTab('dashboard'); analyze(u) }} style={{ background: 'linear-gradient(135deg, rgba(74,124,255,0.15), rgba(124,92,252,0.1))', border: '1px solid rgba(99,157,255,0.25)', color: '#639dff', padding: '9px 20px', borderRadius: '10px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600' }}>
                        Analyze
                      </button>
                    </div>
                  </div>
                  <div style={{ marginTop: '14px', background: 'rgba(6,11,24,0.5)', borderRadius: '10px', padding: '12px 16px', fontSize: '13px', color: 'rgba(165,200,255,0.4)', lineHeight: '1.6', fontWeight: '300' }}>{u.risk_reason}</div>
                </div>
              ))}
          </div>}

          {/* ══ ANALYTICS ══ */}
          {activeTab === 'analytics' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: '14px', maxWidth: '760px', animation: 'fadeIn 0.4s ease' }}>
            {[
              { id: 'a1', l: 'Low risk', sub: '0 – 40', n: trackedUsers.filter(u => u.risk_score < 40).length, c: '#69db7c', gc: '#69db7c, #2ecc71', delay: 'd1' },
              { id: 'a2', l: 'Medium risk', sub: '40 – 60', n: trackedUsers.filter(u => u.risk_score >= 40 && u.risk_score < 60).length, c: '#4a7cff', gc: '#4a7cff, #7c5cfc', delay: 'd2' },
              { id: 'a3', l: 'High risk', sub: '60 – 80', n: trackedUsers.filter(u => u.risk_score >= 60 && u.risk_score < 80).length, c: '#ffa94d', gc: '#ffa94d, #f39c12', delay: 'd3' },
              { id: 'a4', l: 'Critical risk', sub: '80 – 100', n: trackedUsers.filter(u => u.risk_score >= 80).length, c: '#ff6b81', gc: '#ff6b81, #e74c3c', delay: 'd4' },
            ].map(a => (
              <div key={a.id} id={a.id} ref={reg} className={`reveal card-hover ${a.delay}${vis(a.id) ? ' on' : ''}`} style={{
                background: `linear-gradient(135deg, rgba(${a.c === '#69db7c' ? '105,219,124' : a.c === '#4a7cff' ? '74,124,255' : a.c === '#ffa94d' ? '255,169,77' : '255,107,129'},0.07) 0%, rgba(15,22,42,0.4) 100%)`,
                border: `1px solid rgba(${a.c === '#69db7c' ? '105,219,124' : a.c === '#4a7cff' ? '74,124,255' : a.c === '#ffa94d' ? '255,169,77' : '255,107,129'},0.15)`,
                borderRadius: '18px', padding: '28px', position: 'relative', overflow: 'hidden'
              }}>
                <div style={{ position: 'absolute', top: 0, right: 0, width: '80px', height: '80px', borderRadius: '0 18px 0 80px', background: `linear-gradient(135deg, ${a.gc})`, opacity: 0.08 }}></div>
                <div style={{ fontSize: '10px', color: 'rgba(165,200,255,0.3)', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '4px' }}>{a.l}</div>
                <div style={{ fontSize: '11px', color: 'rgba(165,200,255,0.2)', marginBottom: '20px', fontWeight: '300' }}>Score {a.sub}</div>
                <div style={{ fontSize: '64px', fontWeight: '800', letterSpacing: '-0.06em', lineHeight: 1, marginBottom: '20px', background: `linear-gradient(135deg, ${a.gc})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>{a.n}</div>
                <div style={{ height: '3px', background: 'rgba(165,200,255,0.06)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: trackedUsers.length > 0 ? `${(a.n / trackedUsers.length) * 100}%` : '0%', height: '100%', background: `linear-gradient(90deg, ${a.gc})`, borderRadius: '2px', transition: 'width 1.2s cubic-bezier(0.16,1,0.3,1)' }}></div>
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(165,200,255,0.25)', marginTop: '8px', fontWeight: '300' }}>{trackedUsers.length > 0 ? `${Math.round((a.n / trackedUsers.length) * 100)}%` : '—'} of total</div>
              </div>
            ))}
          </div>}

          {/* ══ TIPS ══ */}
          {activeTab === 'tips' && <div style={{ maxWidth: '700px', animation: 'fadeIn 0.4s ease' }}>
            {[
              { id: 'tp1', t: 'Improve onboarding in the first 3 days', b: 'High impact', bc: '#ff6b81', d: 'Users who complete onboarding in the first 3 days have 4× better 90-day retention. Add progress indicators and celebrate small wins early.', delay: 'd1' },
              { id: 'tp2', t: 'Build a daily habit into your core flow', b: 'High impact', bc: '#ff6b81', d: 'Products used daily have 5× lower churn than weekly products. Identify the one action that creates habit and eliminate all friction around it.', delay: 'd2' },
              { id: 'tp3', t: 'Send personal check-ins at day 7 and day 30', b: 'Medium impact', bc: '#ffa94d', d: 'These are your two highest-churn moments. A short personal email from the founder at each moment reduces churn by up to 25%.', delay: 'd3' },
              { id: 'tp4', t: 'Measure feature depth, not just logins', b: 'Medium impact', bc: '#ffa94d', d: 'Login count is a weak signal. Users who adopt 3+ core features churn 60% less than single-feature users. Build for depth, not daily active.', delay: 'd4' },
            ].map(tip => (
              <div key={tip.id} id={tip.id} ref={reg} className={`reveal card-hover ${tip.delay}${vis(tip.id) ? ' on' : ''}`} style={{ background: 'rgba(15,22,42,0.5)', border: '1px solid rgba(99,157,255,0.1)', borderRadius: '16px', padding: '24px', marginBottom: '10px', backdropFilter: 'blur(8px)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <div style={{ fontSize: '15px', fontWeight: '600', color: '#f0f4ff', letterSpacing: '-0.02em', lineHeight: '1.3', paddingRight: '20px' }}>{tip.t}</div>
                  <span style={{ fontSize: '10px', color: tip.bc, background: `${tip.bc}15`, border: `1px solid ${tip.bc}30`, padding: '4px 12px', borderRadius: '100px', fontWeight: '700', whiteSpace: 'nowrap', letterSpacing: '0.04em', textTransform: 'uppercase' }}>{tip.b}</span>
                </div>
                <div style={{ fontSize: '13px', color: 'rgba(165,200,255,0.4)', lineHeight: '1.7', fontWeight: '300' }}>{tip.d}</div>
              </div>
            ))}
          </div>}

          {/* ══ INTEGRATION ══ */}
          {activeTab === 'integrate' && <div style={{ maxWidth: '680px', animation: 'fadeIn 0.4s ease' }}>
            {[
              { id: 'i1', title: 'JavaScript snippet', sub: "Add one line to your app's HTML head. Vigil tracks every user automatically in real time.", code: `<script src="https://getvigil.app/track.js" data-key="${user?.id}"></script>`, delay: 'd1' },
              { id: 'i2', title: 'CSV upload', sub: 'Export your users and upload here. Required: email, last_login, login_count, mrr', code: null, delay: 'd2' },
            ].map((item, i) => (
              <div key={item.id} id={item.id} ref={reg} className={`reveal card-hover ${item.delay}${vis(item.id) ? ' on' : ''}`} style={{ background: 'rgba(15,22,42,0.5)', border: '1px solid rgba(99,157,255,0.1)', borderRadius: '18px', padding: '28px', marginBottom: '12px', backdropFilter: 'blur(8px)' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(74,124,255,0.1)', border: '1px solid rgba(74,124,255,0.2)', padding: '3px 10px', borderRadius: '100px', marginBottom: '12px' }}>
                  <span style={{ fontSize: '10px', color: '#639dff', fontWeight: '600', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Option {i === 0 ? 'A' : 'B'}</span>
                </div>
                <div style={{ fontSize: '16px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.03em', marginBottom: '6px' }}>{item.title}</div>
                <div style={{ fontSize: '13px', color: 'rgba(165,200,255,0.4)', marginBottom: '20px', lineHeight: '1.6', fontWeight: '300' }}>{item.sub}</div>
                {item.code ? (<>
                  <div style={{ background: 'rgba(6,11,24,0.8)', border: '1px solid rgba(99,157,255,0.12)', borderRadius: '12px', padding: '16px 20px', fontFamily: '"SF Mono", "Fira Code", monospace', fontSize: '12px', color: '#639dff', marginBottom: '14px', overflowX: 'auto', letterSpacing: '0.02em' }}>{item.code}</div>
                  <button className="btn-primary" onClick={() => copy(item.code!)} style={{ background: 'linear-gradient(135deg, #4a7cff, #7c5cfc)', border: 'none', color: '#fff', padding: '10px 22px', borderRadius: '10px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '600', boxShadow: '0 4px 16px rgba(74,124,255,0.25)' }}>
                    {copied ? '✓ Copied' : 'Copy snippet'}
                  </button>
                </>) : (
                  <div style={{ border: '2px dashed rgba(99,157,255,0.1)', borderRadius: '12px', padding: '40px', textAlign: 'center', color: 'rgba(165,200,255,0.25)', fontSize: '14px', fontWeight: '300' }}>
                    CSV upload coming soon · <a href="mailto:hello@getvigil.com" style={{ color: '#639dff', textDecoration: 'none', fontWeight: '500' }}>hello@getvigil.com</a> for manual import
                  </div>
                )}
              </div>
            ))}
          </div>}

          {/* ══ REPORTS ══ */}
          {activeTab === 'reports' && <div style={{ maxWidth: '680px', animation: 'fadeIn 0.4s ease' }}>
            <div id="r1" ref={reg} className={`reveal${vis('r1') ? ' on' : ''}`} style={{ background: 'rgba(15,22,42,0.5)', border: '1px solid rgba(99,157,255,0.12)', borderRadius: '20px', padding: '32px', backdropFilter: 'blur(8px)' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(74,124,255,0.1)', border: '1px solid rgba(74,124,255,0.2)', padding: '4px 12px', borderRadius: '100px', marginBottom: '16px' }}>
                <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#4a7cff', animation: 'pulse 2s infinite' }}></div>
                <span style={{ fontSize: '10px', color: '#639dff', fontWeight: '600', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Automated</span>
              </div>
              <div style={{ fontSize: '20px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.03em', marginBottom: '8px' }}>Weekly email report</div>
              <div style={{ fontSize: '14px', color: 'rgba(165,200,255,0.4)', marginBottom: '24px', lineHeight: '1.6', fontWeight: '300' }}>Every Monday at 9am — top at-risk users, MRR at risk, and suggested actions. Sent to <span style={{ color: '#639dff', fontWeight: '500' }}>{user?.email}</span></div>
              <div style={{ background: 'rgba(6,11,24,0.6)', borderRadius: '14px', padding: '20px', marginBottom: '24px', border: '1px solid rgba(99,157,255,0.08)' }}>
                <div style={{ fontSize: '10px', color: 'rgba(165,200,255,0.25)', letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '12px' }}>Preview — this week</div>
                <div style={{ fontSize: '15px', fontWeight: '700', color: '#f0f4ff', marginBottom: '12px', letterSpacing: '-0.02em' }}>Vigil Weekly — {atRisk} user{atRisk !== 1 ? 's' : ''} need your attention</div>
                <div style={{ fontSize: '13px', color: 'rgba(165,200,255,0.35)', lineHeight: '1.9', fontWeight: '300' }}>
                  Retention health: <span style={{ color: '#69db7c', fontWeight: '500' }}>{health}/100</span> · MRR at risk: <span style={{ color: '#ff6b81', fontWeight: '500' }}>${mrr}/mo</span> · Critical: <span style={{ color: '#ff6b81', fontWeight: '500' }}>{crit}</span>
                  <br/>
                  {trackedUsers.slice(0, 3).map((u, i) => <div key={i}>#{i + 1} {u.customer_email} — <span style={{ color: rc(u.risk_score), fontWeight: '500' }}>{u.risk_score}%</span></div>)}
                </div>
              </div>
              <button className="btn-primary" style={{ background: 'linear-gradient(135deg, #4a7cff, #7c5cfc)', border: 'none', color: '#fff', padding: '12px 28px', borderRadius: '12px', fontSize: '14px', fontWeight: '700', cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '-0.01em', boxShadow: '0 6px 20px rgba(74,124,255,0.3)' }}>
                Enable weekly reports
              </button>
            </div>
          </div>}

        </div>
      </div>
    </div>
  )
}
