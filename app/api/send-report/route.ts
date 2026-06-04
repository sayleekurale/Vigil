import nodemailer from 'nodemailer'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  }
})

export async function POST(req: NextRequest) {
  try {
    const { userId, userEmail } = await req.json()

    const { data: users } = await supabase
      .from('tracked_users')
      .select('*')
      .eq('vigil_user_id', userId)
      .order('risk_score', { ascending: false })

    if (!users || users.length === 0) {
      return NextResponse.json({ error: 'No users to report on' }, { status: 400 })
    }

    const critical = users.filter((u: any) => u.risk_score >= 80)
    const atRisk = users.filter((u: any) => u.risk_score >= 60)
    const totalMRR = users.reduce((s: number, u: any) => s + (u.mrr || 0), 0)
    const health = Math.max(0, 100 - Math.round((critical.length * 30 + (atRisk.length - critical.length) * 15) / Math.max(users.length, 1)))

    const userRows = users.slice(0, 5).map((u: any) => `
      <tr>
        <td style="padding:12px 16px;border-bottom:1px solid #1e293b;color:#e2e8f8;font-size:13px;">${u.customer_email}</td>
        <td style="padding:12px 16px;border-bottom:1px solid #1e293b;color:#e2e8f8;font-size:13px;">$${u.mrr}/mo</td>
        <td style="padding:12px 16px;border-bottom:1px solid #1e293b;font-size:13px;">
          <span style="color:${u.risk_score >= 80 ? '#f87171' : u.risk_score >= 60 ? '#fb923c' : '#4ade80'};font-weight:600;">${u.risk_score}%</span>
        </td>
        <td style="padding:12px 16px;border-bottom:1px solid #1e293b;font-size:13px;">
          <span style="background:${u.risk_score >= 80 ? 'rgba(248,113,113,0.15)' : 'rgba(251,146,60,0.15)'};color:${u.risk_score >= 80 ? '#f87171' : '#fb923c'};padding:3px 8px;border-radius:4px;font-size:11px;font-weight:600;">
            ${u.risk_score >= 80 ? 'Critical' : u.risk_score >= 60 ? 'High' : 'Medium'}
          </span>
        </td>
      </tr>
    `).join('')

    const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#060b18;font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;">
  <div style="max-width:600px;margin:0 auto;padding:40px 20px;">
    
    <div style="margin-bottom:32px;">
      <span style="color:#f0f4ff;font-size:20px;font-weight:700;letter-spacing:-0.03em;">Vigil</span>
      <span style="color:rgba(148,183,255,0.4);font-size:12px;margin-left:8px;">Weekly Report</span>
    </div>

    <div style="background:linear-gradient(135deg,rgba(74,124,255,0.1),rgba(109,79,255,0.05));border:1px solid rgba(99,157,255,0.15);border-radius:16px;padding:32px;margin-bottom:20px;">
      <div style="font-size:11px;color:rgba(148,183,255,0.5);letter-spacing:0.1em;text-transform:uppercase;margin-bottom:12px;">Retention Health Score</div>
      <div style="font-size:72px;font-weight:800;color:${health >= 70 ? '#4ade80' : health >= 50 ? '#fb923c' : '#f87171'};letter-spacing:-0.05em;line-height:1;margin-bottom:8px;">${health}</div>
      <div style="font-size:14px;color:rgba(148,183,255,0.5);">${health >= 70 ? '✓ Retention is healthy' : health >= 50 ? '⚠ Some users need attention' : '✕ Urgent action required'}</div>
    </div>

    <table style="width:100%;border-collapse:separate;border-spacing:0 0;margin-bottom:20px;">
      <tr>
        <td style="width:33%;padding:16px;background:rgba(13,19,35,0.8);border:1px solid rgba(99,157,255,0.08);border-radius:12px;text-align:center;">
          <div style="font-size:32px;font-weight:700;color:#f87171;">$${totalMRR}</div>
          <div style="font-size:10px;color:rgba(148,183,255,0.3);text-transform:uppercase;letter-spacing:0.1em;margin-top:4px;">MRR at risk</div>
        </td>
        <td style="width:4px;"></td>
        <td style="width:33%;padding:16px;background:rgba(13,19,35,0.8);border:1px solid rgba(99,157,255,0.08);border-radius:12px;text-align:center;">
          <div style="font-size:32px;font-weight:700;color:#93c5fd;">${users.length}</div>
          <div style="font-size:10px;color:rgba(148,183,255,0.3);text-transform:uppercase;letter-spacing:0.1em;margin-top:4px;">Monitored</div>
        </td>
        <td style="width:4px;"></td>
        <td style="width:33%;padding:16px;background:rgba(13,19,35,0.8);border:1px solid rgba(99,157,255,0.08);border-radius:12px;text-align:center;">
          <div style="font-size:32px;font-weight:700;color:#f87171;">${critical.length}</div>
          <div style="font-size:10px;color:rgba(148,183,255,0.3);text-transform:uppercase;letter-spacing:0.1em;margin-top:4px;">Critical</div>
        </td>
      </tr>
    </table>

    <div style="background:rgba(13,19,35,0.8);border:1px solid rgba(99,157,255,0.08);border-radius:12px;overflow:hidden;margin-bottom:24px;">
      <div style="padding:16px;border-bottom:1px solid rgba(99,157,255,0.08);">
        <span style="font-size:14px;font-weight:700;color:#f0f4ff;">Top at-risk users</span>
      </div>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr>
            <th style="padding:10px 16px;text-align:left;font-size:10px;color:rgba(148,183,255,0.3);font-weight:600;letter-spacing:0.1em;text-transform:uppercase;">User</th>
            <th style="padding:10px 16px;text-align:left;font-size:10px;color:rgba(148,183,255,0.3);font-weight:600;letter-spacing:0.1em;text-transform:uppercase;">MRR</th>
            <th style="padding:10px 16px;text-align:left;font-size:10px;color:rgba(148,183,255,0.3);font-weight:600;letter-spacing:0.1em;text-transform:uppercase;">Risk</th>
            <th style="padding:10px 16px;text-align:left;font-size:10px;color:rgba(148,183,255,0.3);font-weight:600;letter-spacing:0.1em;text-transform:uppercase;">Level</th>
          </tr>
        </thead>
        <tbody>${userRows}</tbody>
      </table>
    </div>

    <div style="text-align:center;margin-bottom:32px;">
      <a href="https://vigil-ivory.vercel.app/dashboard" style="display:inline-block;background:linear-gradient(135deg,#4a7cff,#6d4fff);color:#fff;text-decoration:none;padding:14px 32px;border-radius:10px;font-size:14px;font-weight:600;">
        View full dashboard →
      </a>
    </div>

    <div style="text-align:center;font-size:12px;color:rgba(148,183,255,0.25);">
      Vigil · Churn Intelligence · vigil-ivory.vercel.app
    </div>
  </div>
</body>
</html>`

    await transporter.sendMail({
      from: `"Vigil" <${process.env.GMAIL_USER}>`,
      to: userEmail,
      subject: `Vigil Weekly — ${critical.length > 0 ? `${critical.length} critical alert${critical.length > 1 ? 's' : ''}` : `${atRisk.length} users need attention`}`,
      html
    })

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Email error:', error)
    return NextResponse.json({ error: 'Failed to send email' }, { status: 500 })
  }
}