import { createClient } from '@supabase/supabase-js'

const verifyUrl = 'https://verify.twilio.com/v2/Services'

function isAllowedOrigin(req, res) {
  const origin = req.headers.origin
  if (!origin) return true

  const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)
  const requestHost = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()

  let sameOrigin = false
  try {
    sameOrigin = new URL(origin).host.toLowerCase() === requestHost.toLowerCase()
  } catch {
    return false
  }

  if (!sameOrigin && !configuredOrigins.includes(origin)) return false

  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Vary', 'Origin')
  return true
}

export default async function handler(req, res) {
  if (!isAllowedOrigin(req, res)) {
    return res.status(403).json({ error: 'This app is not allowed to use the verification service.' })
  }

  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS')
    return res.status(405).json({ error: 'Use POST to request verification.' })
  }

  let body = req.body
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      return res.status(400).json({ error: 'The request body must be valid JSON.' })
    }
  }

  const action = body?.action
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : ''
  const code = typeof body?.code === 'string' ? body.code.trim() : ''
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''

  if (action !== 'send' && action !== 'verify') {
    return res.status(400).json({ error: 'Choose a valid verification action.' })
  }
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    return res.status(400).json({ error: 'Enter a valid phone number in international format.' })
  }
  if (action === 'verify' && !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter the 6-digit verification code.' })
  }
  if (action === 'verify' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address before verifying your phone.' })
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID
  if (!accountSid || !authToken || !serviceSid) {
    return res.status(503).json({ error: 'WhatsApp verification is not configured on this deployment yet.' })
  }
  const supabaseUrl = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(503).json({ error: 'Supabase account creation is not configured on this deployment yet.' })
  }

  const path = action === 'send' ? 'Verifications' : 'VerificationCheck'
  const params = new URLSearchParams({ To: phone })
  if (action === 'send') params.set('Channel', 'whatsapp')
  else params.set('Code', code)

  let response
  try {
    response = await fetch(`${verifyUrl}/${encodeURIComponent(serviceSid)}/${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    })
  } catch (error) {
    console.error('Could not reach Twilio Verify:', error.message)
    return res.status(502).json({ error: 'Could not reach the WhatsApp verification service. Please try again.' })
  }

  let result
  try {
    result = await response.json()
  } catch {
    console.error('Twilio Verify returned an unreadable response:', response.status)
    return res.status(502).json({ error: 'The WhatsApp verification service returned an unexpected response.' })
  }

  if (!response.ok) {
    console.error('Twilio Verify rejected the request:', { status: response.status, code: result.code })
    if (response.status === 429) {
      return res.status(429).json({ error: 'Too many attempts. Please wait before trying again.' })
    }
    if (action === 'verify' && (response.status === 400 || response.status === 404)) {
      return res.status(400).json({ error: 'That code is incorrect or has expired. Request a new code and try again.' })
    }
    if (action === 'send' && response.status === 400) {
      return res.status(400).json({ error: 'Twilio could not send a WhatsApp code to this number. Check the number and WhatsApp sender setup.' })
    }
    return res.status(502).json({ error: 'WhatsApp verification failed. Check the Twilio Verify configuration and try again.' })
  }

  if (action === 'verify' && result.status !== 'approved') {
    return res.status(400).json({ error: 'That code is incorrect or has expired. Request a new code and try again.' })
  }

  if (action === 'verify') {
    let verification
    try {
      const supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
      const { data, error } = await supabase
        .from('phone_verification_tokens')
        .insert({
          email,
          phone,
          expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        })
        .select('token')
        .single()

      if (error) {
        console.error('Could not create a phone verification record:', error.code)
        return res.status(503).json({ error: 'Could not prepare account creation. Please request a new code and try again.' })
      }
      verification = data
    } catch (error) {
      console.error('Could not reach Supabase to create a phone verification record:', error.message)
      return res.status(503).json({ error: 'Could not prepare account creation. Please request a new code and try again.' })
    }

    return res.status(200).json({ verified: true, registrationToken: verification.token })
  }

  return res.status(200).json({ sent: true })
}
