import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import handler from '../api/whatsapp-verification.js'

const originalFetch = globalThis.fetch
const originalEnv = {
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
  TWILIO_VERIFY_SERVICE_SID: process.env.TWILIO_VERIFY_SERVICE_SID,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
}

function configureTwilio() {
  process.env.TWILIO_ACCOUNT_SID = 'ACtest'
  process.env.TWILIO_AUTH_TOKEN = 'test-token'
  process.env.TWILIO_VERIFY_SERVICE_SID = 'VAtest'
  process.env.SUPABASE_URL = 'https://project.supabase.co'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test-key'
}

function makeResponse() {
  return {
    headers: {},
    statusCode: 200,
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
    end() { this.ended = true; return this },
  }
}

function makeRequest(body) {
  return {
    method: 'POST',
    headers: { host: 'campuslive.vercel.app', origin: 'https://campuslive.vercel.app' },
    body,
  }
}

afterEach(() => {
  globalThis.fetch = originalFetch
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

test('requires Twilio credentials before sending a code', async () => {
  delete process.env.TWILIO_ACCOUNT_SID
  delete process.env.TWILIO_AUTH_TOKEN
  delete process.env.TWILIO_VERIFY_SERVICE_SID

  const res = makeResponse()
  await handler(makeRequest({ action: 'send', phone: '+2348012345678' }), res)

  assert.equal(res.statusCode, 503)
})

test('sends a WhatsApp verification through Twilio Verify', async () => {
  configureTwilio()
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://verify.twilio.com/v2/Services/VAtest/Verifications')
    assert.equal(new URLSearchParams(options.body).get('To'), '+2348012345678')
    assert.equal(new URLSearchParams(options.body).get('Channel'), 'whatsapp')
    return Response.json({ status: 'pending' }, { status: 201 })
  }

  const res = makeResponse()
  await handler(makeRequest({ action: 'send', phone: '+2348012345678' }), res)

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.body, { sent: true })
})

test('accepts a code only after Twilio approves it', async () => {
  configureTwilio()
  globalThis.fetch = async (url, options) => {
    if (url.startsWith('https://verify.twilio.com/')) {
      assert.equal(url, 'https://verify.twilio.com/v2/Services/VAtest/VerificationCheck')
      assert.equal(new URLSearchParams(options.body).get('Code'), '123456')
      return Response.json({ status: 'approved' })
    }

    assert.equal(url, 'https://project.supabase.co/rest/v1/phone_verification_tokens?select=token')
    const verificationRecord = JSON.parse(options.body)
    assert.equal(verificationRecord.email, 'user@example.com')
    assert.equal(verificationRecord.phone, '+2348012345678')
    assert.ok(Date.parse(verificationRecord.expires_at) > Date.now())
    return Response.json({ token: '660e8400-e29b-41d4-a716-446655440000' }, { status: 201 })
  }

  const res = makeResponse()
  await handler(makeRequest({ action: 'verify', phone: '+2348012345678', email: 'User@Example.com', code: '123456' }), res)

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.body, { verified: true, registrationToken: '660e8400-e29b-41d4-a716-446655440000' })
})

test('requires a one-time Supabase registration token after code approval', async () => {
  configureTwilio()
  delete process.env.SUPABASE_SERVICE_ROLE_KEY
  globalThis.fetch = async () => {
    throw new Error('Twilio should not be called without Supabase account setup')
  }

  const res = makeResponse()
  await handler(makeRequest({ action: 'verify', phone: '+2348012345678', email: 'user@example.com', code: '123456' }), res)

  assert.equal(res.statusCode, 503)
})

test('rejects invalid codes without calling Twilio', async () => {
  configureTwilio()
  globalThis.fetch = async () => {
    throw new Error('Twilio should not be called for invalid codes')
  }

  const res = makeResponse()
  await handler(makeRequest({ action: 'verify', phone: '+2348012345678', code: '123' }), res)

  assert.equal(res.statusCode, 400)
  assert.equal(res.body.error, 'Enter the 6-digit verification code.')
})
