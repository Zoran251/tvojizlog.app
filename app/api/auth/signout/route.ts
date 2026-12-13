import { NextResponse } from 'next/server'
import { clearAuthCookies } from '@/lib/auth-cookies'
import { verifySameOrigin } from '@/lib/csrf-origin'

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Nedozvoljeno porijeklo zahtjeva.' }, { status: 403 })
  }

  const response = NextResponse.json({ ok: true })
  clearAuthCookies(response)
  return response
}
