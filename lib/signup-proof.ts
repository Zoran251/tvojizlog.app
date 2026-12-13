import crypto from 'node:crypto'

export interface SignupProofPayload {
  uid: string
  email: string
  role: string
  exp: number
}

function getSignupProofKey(): Buffer {
  const dedicated = process.env.SIGNUP_PROOF_SECRET?.trim()
  if (dedicated) {
    return crypto.createHash('sha256').update(dedicated).digest()
  }

  const baseSecret =
    process.env.SUPABASE_SERVICE_ROLE_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim()

  if (baseSecret) {
    return crypto.createHmac('sha256', baseSecret).update('salon-pro:signup-proof:v1').digest()
  }

  const g = globalThis as unknown as { __salonProSignupProofKey?: Buffer }
  if (!g.__salonProSignupProofKey) {
    g.__salonProSignupProofKey = crypto.randomBytes(32)
  }
  return g.__salonProSignupProofKey
}

export function signSignupProof(
  payload: { uid: string; email: string; role?: string },
  ttlMinutes = 15,
): string {
  const full: SignupProofPayload = {
    uid: payload.uid,
    email: payload.email.trim().toLowerCase(),
    role: payload.role || 'salon_owner',
    exp: Date.now() + ttlMinutes * 60_000,
  }
  const body = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url')
  const sig = crypto.createHmac('sha256', getSignupProofKey()).update(body).digest('base64url')
  return `${body}.${sig}`
}

export function verifySignupProof(
  token: string | null | undefined,
  expectedUid: string,
  expectedEmail?: string | null,
): SignupProofPayload | null {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [body, sig] = parts
  if (!body || !sig) return null

  const expectedSig = crypto.createHmac('sha256', getSignupProofKey()).update(body).digest('base64url')
  const sigBuf = Buffer.from(sig)
  const expBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignupProofPayload
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null
    }
    if (!parsed.uid || parsed.uid !== expectedUid) {
      return null
    }
    if (expectedEmail && parsed.email !== expectedEmail.trim().toLowerCase()) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}
