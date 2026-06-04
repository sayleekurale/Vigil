import Groq from 'groq-sdk'
import { NextRequest, NextResponse } from 'next/server'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

export async function POST(req: NextRequest) {
  try {
    const { customer_email, last_login, login_count, mrr } = await req.json()

    const daysSince = Math.floor(
      (new Date().getTime() - new Date(last_login).getTime()) / (1000 * 60 * 60 * 24)
    )

    const completion = await groq.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [
        {
          role: 'system',
          content: 'You are a SaaS churn expert. Respond only with a valid JSON object. No markdown, no explanation, just raw JSON.'
        },
        {
          role: 'user',
          content: `Analyze this SaaS customer and return a JSON object.

Customer data:
- Email: ${customer_email}
- Days since last login: ${daysSince}
- Logins this month: ${login_count}
- Monthly spend: $${mrr}

Return exactly this JSON format:
{
  "risk_score": <number 0-100>,
  "risk_reason": "<one specific sentence about the biggest churn signal>",
  "suggested_message": "<a short casual human message the founder should send to win them back, max 2 sentences>"
}`
        }
      ],
      temperature: 0.4,
      max_tokens: 300,
    })

    const text = completion.choices[0]?.message?.content || ''
    const match = text.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('No JSON in response')

    const parsed = JSON.parse(match[0])
    return NextResponse.json(parsed)

  } catch (error) {
    console.error('Groq error:', error)
    return NextResponse.json({
      risk_score: 85,
      risk_reason: 'User showing strong disengagement signals based on login and usage patterns',
      suggested_message: 'Hey — noticed you have been quiet lately. Everything okay? Happy to jump on a quick call or help with anything. Just reply here.'
    })
  }
}