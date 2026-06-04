'use client'

import { useState, useRef } from 'react'
import Papa from 'papaparse'
import { supabase } from '../../utils/supabase'

interface CSVRow {
  email?: string
  customer_email?: string
  last_login?: string
  login_count?: string | number
  mrr?: string | number
  [key: string]: string | number | undefined
}

interface ParsedUser {
  customer_email: string
  last_login: string
  login_count: number
  mrr: number
  risk_score: number
  risk_reason: string
}

interface Props {
  userId: string
  onSuccess: (count: number) => void
}

function calculateRisk(lastLogin: string, loginCount: number, mrr: number): { score: number; reason: string } {
  let score = 0
  const reasons: string[] = []

  // Days since last login (30% weight)
  const daysSince = Math.floor((new Date().getTime() - new Date(lastLogin).getTime()) / (1000 * 60 * 60 * 24))
  if (daysSince > 30) { score += 30; reasons.push(`No login in ${daysSince} days`) }
  else if (daysSince > 14) { score += 20; reasons.push(`Login gap of ${daysSince} days`) }
  else if (daysSince > 7) { score += 10; reasons.push(`${daysSince} days since last login`) }

  // Login frequency (25% weight)
  if (loginCount <= 1) { score += 25; reasons.push('Logged in only once') }
  else if (loginCount <= 3) { score += 18; reasons.push('Very low login frequency') }
  else if (loginCount <= 6) { score += 10; reasons.push('Below average logins') }

  // MRR size risk (15% weight - smaller MRR = higher churn risk)
  if (mrr < 20) { score += 15; reasons.push('Low monthly spend') }
  else if (mrr < 50) { score += 8 }

  // Add some variance based on days
  score += Math.min(30, Math.floor(daysSince / 2))
  score = Math.min(98, Math.max(5, score))

  const reason = reasons.length > 0
    ? reasons.slice(0, 2).join(', ')
    : 'User showing healthy engagement patterns'

  return { score, reason }
}

export default function CSVUpload({ userId, onSuccess }: Props) {
  const [dragging, setDragging] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ParsedUser[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploaded, setUploaded] = useState(false)
  const [uploadCount, setUploadCount] = useState(0)
  const [progress, setProgress] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const processFile = (f: File) => {
    setFile(f)
    setErrors([])
    setPreview([])
    setUploaded(false)

    Papa.parse<CSVRow>(f, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const errs: string[] = []
        const rows = results.data

        if (rows.length === 0) {
          setErrors(['CSV file is empty'])
          return
        }

        // Check required columns
        const firstRow = rows[0]
        const keys = Object.keys(firstRow).map(k => k.toLowerCase().trim())
        const hasEmail = keys.some(k => k.includes('email'))
        const hasLogin = keys.some(k => k.includes('login'))
        const hasMrr = keys.some(k => k.includes('mrr') || k.includes('revenue') || k.includes('amount'))

        if (!hasEmail) errs.push('Missing column: email or customer_email')
        if (!hasLogin) errs.push('Missing column: last_login or login_count')
        if (!hasMrr) errs.push('Missing column: mrr, revenue, or amount')

        if (errs.length > 0) {
          setErrors(errs)
          return
        }

        // Parse and calculate risk for each row
        const parsed: ParsedUser[] = rows.slice(0, 500).map(row => {
          // Find email column flexibly
          const email = row.email || row.customer_email || row.Email || row['Customer Email'] || ''
          
          // Find last_login column
          const lastLoginRaw = row.last_login || row.last_seen || row.lastLogin || row['Last Login'] || row['Last Seen'] || new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString()
          
          // Find login_count
          const loginCountRaw = row.login_count || row.logins || row['Login Count'] || row['Sessions'] || '5'
          
          // Find MRR
          const mrrRaw = row.mrr || row.MRR || row.revenue || row.amount || row['Monthly Revenue'] || '0'

          const loginCount = parseInt(String(loginCountRaw)) || 5
          const mrr = parseFloat(String(mrrRaw).replace(/[$,]/g, '')) || 0

          let lastLogin = String(lastLoginRaw)
          if (!lastLogin || isNaN(new Date(lastLogin).getTime())) {
            lastLogin = new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString()
          }

          const { score, reason } = calculateRisk(lastLogin, loginCount, mrr)

          return {
            customer_email: String(email).trim().toLowerCase(),
            last_login: lastLogin,
            login_count: loginCount,
            mrr: Math.round(mrr),
            risk_score: score,
            risk_reason: reason
          }
        }).filter(u => u.customer_email && u.customer_email.includes('@'))

        if (parsed.length === 0) {
          setErrors(['No valid users found. Make sure your CSV has an email column.'])
          return
        }

        setPreview(parsed)
      },
      error: (err) => {
        setErrors([`Failed to parse CSV: ${err.message}`])
      }
    })
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f && f.name.endsWith('.csv')) processFile(f)
    else setErrors(['Please upload a .csv file'])
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) processFile(f)
  }

  const uploadToSupabase = async () => {
    if (preview.length === 0) return
    setUploading(true)
    setProgress(0)

    const batchSize = 20
    let successCount = 0

    // First delete existing tracked users for this vigil account
    await supabase.from('tracked_users').delete().eq('vigil_user_id', userId)

    // Upload in batches
    for (let i = 0; i < preview.length; i += batchSize) {
      const batch = preview.slice(i, i + batchSize).map(u => ({
        vigil_user_id: userId,
        customer_email: u.customer_email,
        last_login: u.last_login,
        login_count: u.login_count,
        mrr: u.mrr,
        risk_score: u.risk_score,
        risk_reason: u.risk_reason
      }))

      const { error } = await supabase.from('tracked_users').insert(batch)
      if (!error) successCount += batch.length

      setProgress(Math.round(((i + batchSize) / preview.length) * 100))
      await new Promise(r => setTimeout(r, 100))
    }

    setUploading(false)
    setUploaded(true)
    setUploadCount(successCount)
    onSuccess(successCount)
  }

  const reset = () => {
    setFile(null)
    setPreview([])
    setErrors([])
    setUploaded(false)
    setProgress(0)
    if (inputRef.current) inputRef.current.value = ''
  }

  const rc = (s: number) => s >= 80 ? '#f87171' : s >= 60 ? '#fb923c' : '#4ade80'
  const rl = (s: number) => s >= 80 ? 'Critical' : s >= 60 ? 'High' : s >= 40 ? 'Medium' : 'Low'

  const cardStyle: React.CSSProperties = {
    background: 'rgba(13,19,35,0.8)',
    border: '1px solid rgba(99,157,255,0.1)',
    borderRadius: '16px',
    padding: '28px',
    fontFamily: '"Inter", system-ui, sans-serif',
  }

  const btnBlue: React.CSSProperties = {
    background: 'linear-gradient(135deg, #4a7cff, #6d4fff)',
    border: 'none',
    color: '#fff',
    padding: '11px 24px',
    borderRadius: '10px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    fontFamily: 'inherit',
    boxShadow: '0 4px 14px rgba(74,124,255,0.25)',
    transition: 'all 0.2s'
  }

  // SUCCESS STATE
  if (uploaded) return (
    <div style={cardStyle}>
      <div style={{ textAlign: 'center', padding: '20px 0' }}>
        <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(74,222,128,0.12)', border: '2px solid rgba(74,222,128,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', fontSize: '24px' }}>✓</div>
        <div style={{ fontSize: '18px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.03em', marginBottom: '6px' }}>{uploadCount} users imported</div>
        <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.45)', marginBottom: '20px', fontWeight: '300' }}>Risk scores calculated and saved. Go to Overview to see your dashboard.</div>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <button onClick={reset} style={{ background: 'rgba(99,157,255,0.08)', border: '1px solid rgba(99,157,255,0.15)', color: '#93c5fd', padding: '9px 20px', borderRadius: '9px', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '500' }}>
            Upload another file
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <div style={{ width: '22px', height: '22px', borderRadius: '6px', background: 'rgba(74,124,255,0.15)', border: '1px solid rgba(74,124,255,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: '700', color: '#60a5fa' }}>B</div>
        <div style={{ fontSize: '15px', fontWeight: '700', color: '#f0f4ff', letterSpacing: '-0.02em' }}>CSV upload</div>
      </div>
      <div style={{ fontSize: '13px', color: 'rgba(148,183,255,0.4)', marginBottom: '20px', fontWeight: '300', lineHeight: '1.6' }}>
        Export your users from your database and upload here. Vigil auto-calculates risk scores.
        <br/>Required: <code style={{ color: '#60a5fa', fontSize: '11px', background: 'rgba(74,124,255,0.08)', padding: '1px 6px', borderRadius: '4px' }}>email</code> · 
        Optional: <code style={{ color: '#60a5fa', fontSize: '11px', background: 'rgba(74,124,255,0.08)', padding: '1px 6px', borderRadius: '4px' }}>last_login</code>
        <code style={{ color: '#60a5fa', fontSize: '11px', background: 'rgba(74,124,255,0.08)', padding: '1px 6px', borderRadius: '4px', marginLeft: '4px' }}>login_count</code>
        <code style={{ color: '#60a5fa', fontSize: '11px', background: 'rgba(74,124,255,0.08)', padding: '1px 6px', borderRadius: '4px', marginLeft: '4px' }}>mrr</code>
      </div>

      {/* DOWNLOAD TEMPLATE */}
      <div style={{ marginBottom: '16px' }}>
        <button
          onClick={() => {
            const csv = 'customer_email,last_login,login_count,mrr\njohn@example.com,2026-05-20,3,49\nsarah@acme.com,2026-04-10,1,99\nraj@startup.io,2026-05-28,12,29\n'
            const blob = new Blob([csv], { type: 'text/csv' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url; a.download = 'vigil-template.csv'; a.click()
          }}
          style={{ fontSize: '12px', color: '#60a5fa', background: 'rgba(74,124,255,0.06)', border: '1px solid rgba(74,124,255,0.12)', padding: '6px 14px', borderRadius: '7px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: '500' }}
        >
          ↓ Download template CSV
        </button>
      </div>

      {/* DROP ZONE */}
      {!file && (
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          style={{
            border: `2px dashed ${dragging ? 'rgba(74,124,255,0.5)' : 'rgba(99,157,255,0.15)'}`,
            borderRadius: '12px',
            padding: '40px',
            textAlign: 'center',
            cursor: 'pointer',
            background: dragging ? 'rgba(74,124,255,0.06)' : 'rgba(99,157,255,0.02)',
            transition: 'all 0.2s'
          }}
        >
          <div style={{ fontSize: '28px', marginBottom: '10px', opacity: 0.5 }}>📄</div>
          <div style={{ fontSize: '14px', color: 'rgba(148,183,255,0.6)', fontWeight: '500', marginBottom: '4px' }}>
            {dragging ? 'Drop your CSV here' : 'Drag & drop your CSV file here'}
          </div>
          <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.3)', fontWeight: '300', marginBottom: '14px' }}>or click to browse</div>
          <div style={{ display: 'inline-block', background: 'rgba(74,124,255,0.08)', border: '1px solid rgba(74,124,255,0.18)', color: '#60a5fa', padding: '7px 18px', borderRadius: '8px', fontSize: '12px', fontWeight: '600' }}>Choose file</div>
          <input ref={inputRef} type="file" accept=".csv" onChange={handleFileInput} style={{ display: 'none' }}/>
        </div>
      )}

      {/* ERRORS */}
      {errors.length > 0 && (
        <div style={{ background: 'rgba(248,113,113,0.06)', border: '1px solid rgba(248,113,113,0.15)', borderRadius: '10px', padding: '14px 16px', marginTop: '14px' }}>
          {errors.map((e, i) => <div key={i} style={{ fontSize: '13px', color: '#f87171', marginBottom: i < errors.length - 1 ? '4px' : 0 }}>✕ {e}</div>)}
          <button onClick={reset} style={{ fontSize: '12px', color: 'rgba(148,183,255,0.4)', background: 'none', border: 'none', cursor: 'pointer', marginTop: '8px', fontFamily: 'inherit', padding: 0 }}>Try another file</button>
        </div>
      )}

      {/* PREVIEW TABLE */}
      {preview.length > 0 && !uploading && (
        <div style={{ marginTop: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: '600', color: '#f0f4ff', letterSpacing: '-0.02em' }}>Preview — {preview.length} users found</div>
              <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.35)', marginTop: '2px', fontWeight: '300' }}>Risk scores calculated automatically</div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={reset} style={{ background: 'rgba(99,157,255,0.06)', border: '1px solid rgba(99,157,255,0.12)', color: 'rgba(148,183,255,0.5)', padding: '7px 14px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit' }}>Cancel</button>
              <button onClick={uploadToSupabase} style={btnBlue}>
                Import {preview.length} users →
              </button>
            </div>
          </div>

          {/* Stats row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '14px' }}>
            {[
              { l: 'Total users', v: preview.length, c: '#93c5fd' },
              { l: 'At risk', v: preview.filter(u => u.risk_score >= 60).length, c: '#fb923c' },
              { l: 'Critical', v: preview.filter(u => u.risk_score >= 80).length, c: '#f87171' },
              { l: 'MRR at risk', v: `$${preview.filter(u => u.risk_score >= 60).reduce((s, u) => s + u.mrr, 0)}`, c: '#f87171' },
            ].map((s, i) => (
              <div key={i} style={{ background: 'rgba(8,13,26,0.6)', border: '1px solid rgba(99,157,255,0.07)', borderRadius: '8px', padding: '10px 12px', textAlign: 'center' }}>
                <div style={{ fontSize: '16px', fontWeight: '700', color: s.c, letterSpacing: '-0.03em' }}>{s.v}</div>
                <div style={{ fontSize: '9px', color: 'rgba(148,183,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: '600', marginTop: '3px' }}>{s.l}</div>
              </div>
            ))}
          </div>

          {/* Preview rows */}
          <div style={{ background: 'rgba(8,13,26,0.5)', borderRadius: '10px', border: '1px solid rgba(99,157,255,0.07)', overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 70px 90px', padding: '9px 16px', borderBottom: '1px solid rgba(99,157,255,0.06)' }}>
              {['Email', 'MRR', 'Logins', 'Risk'].map(h => <div key={h} style={{ fontSize: '9px', color: 'rgba(148,183,255,0.25)', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: '600' }}>{h}</div>)}
            </div>
            {preview.slice(0, 8).map((u, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 80px 70px 90px', padding: '10px 16px', borderBottom: i < Math.min(preview.length, 8) - 1 ? '1px solid rgba(99,157,255,0.05)' : 'none', alignItems: 'center' }}>
                <div style={{ fontSize: '12px', color: '#e2e8f8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.customer_email}</div>
                <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.6)' }}>${u.mrr}/mo</div>
                <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.5)' }}>{u.login_count}x</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: rc(u.risk_score) }}>{u.risk_score}%</span>
                  <span style={{ fontSize: '9px', color: rc(u.risk_score), background: `${rc(u.risk_score)}15`, padding: '2px 6px', borderRadius: '4px', fontWeight: '600' }}>{rl(u.risk_score)}</span>
                </div>
              </div>
            ))}
            {preview.length > 8 && (
              <div style={{ padding: '10px 16px', fontSize: '12px', color: 'rgba(148,183,255,0.3)', borderTop: '1px solid rgba(99,157,255,0.05)', fontWeight: '300' }}>
                + {preview.length - 8} more users will be imported
              </div>
            )}
          </div>
        </div>
      )}

      {/* UPLOAD PROGRESS */}
      {uploading && (
        <div style={{ marginTop: '20px', textAlign: 'center', padding: '20px' }}>
          <div style={{ fontSize: '14px', fontWeight: '600', color: '#f0f4ff', marginBottom: '12px', letterSpacing: '-0.02em' }}>Importing users...</div>
          <div style={{ height: '6px', background: 'rgba(99,157,255,0.08)', borderRadius: '3px', overflow: 'hidden', marginBottom: '8px' }}>
            <div style={{ width: `${Math.min(progress, 100)}%`, height: '100%', background: 'linear-gradient(90deg, #4a7cff, #6d4fff)', borderRadius: '3px', transition: 'width 0.3s ease' }}></div>
          </div>
          <div style={{ fontSize: '12px', color: 'rgba(148,183,255,0.35)', fontWeight: '300' }}>{Math.min(progress, 100)}% complete</div>
        </div>
      )}
    </div>
  )
}
