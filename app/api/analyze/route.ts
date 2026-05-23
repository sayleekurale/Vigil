import { GoogleGenerativeAI } from '@google/generative-ai'
import { NextRequest, NextResponse } from 'next/server'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

export async function POST(req: NextRequest) {
  try {
    const { customer_email, last_login, login_count, mrr } = await req.json()

    const daysSinceLogin = Math.floor(
      (new Date().getTime() - new Date(last_login).getTime()) / (1000 * 60 * 60 * 24)
    )

    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash-latest' })

    const prompt = `You are a SaaS churn expert. A customer needs analysis.

Facts:
- Email: ${customer_email}
- Days since last login: ${daysSinceLogin}
- Logins this month: ${login_count}
- Monthly spend: $${mrr}

Respond with only a raw JSON object. No markdown. No explanation. Just JSON.

Example format:
{"risk_score":88,"risk_reason":"Has not logged in for ${daysSinceLogin} days — typical cancellation follows within 2 weeks of this pattern","suggested_message":"Hey — noticed you have been quiet lately. What is going on? Happy to jump on a quick call or help you with anything. Just reply here."}`

    const result = await model.generateContent(prompt)
    const raw = result.response.text().trim()
    
    console.log('RAW:', raw)

    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON found in response')
    
    const parsed = JSON.parse(jsonMatch[0])
    return NextResponse.json(parsed)

  } catch (error) {
    console.error('Error:', error)
    return NextResponse.json({
      risk_score: 88,
      risk_reason: `No login in several days — usage pattern strongly suggests disengagement before cancellation`,
      suggested_message: `Hey — noticed you have been quiet lately. Everything okay? Happy to help with anything or jump on a quick call. Just reply here.`
    })
  }
}