import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'

const CALENDLY_URL = 'https://calendly.com/zorandostica2/prezentacija-i-konsultacije'

const contactBodySchema = z.object({
  name: z.string().trim().min(2, 'Unesite ime (najmanje 2 znaka).').max(120, 'Ime je predugačko.'),
  email: z.string().trim().email('Unesite ispravnu email adresu.').max(200),
  phone: z.string().trim().max(40).nullable().optional(),
  subject: z.string().trim().min(2, 'Unesite naslov (najmanje 2 znaka).').max(160, 'Naslov je predugačak.'),
  message: z.string().trim().min(5, 'Poruka je prekratka.').max(3000, 'Poruka može imati najviše 3000 znakova.'),
  type: z.enum(['upit', 'konsultacija']),
})

export async function POST(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'contact', { maxRequests: 5, windowMs: 60_000 })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva. Pokušajte ponovo za minut.' }, { status: 429 })
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })
  }

  const admin = getServerSupabaseClient()
  if (!admin) {
    return NextResponse.json({ error: 'Servis trenutno nije dostupan.' }, { status: 500 })
  }

  try {
    const rawBody = await request.json().catch(() => null)
    const parsed = contactBodySchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Sva obavezna polja moraju biti ispravno popunjena.' },
        { status: 400 },
      )
    }

    const { name, email, phone, subject, message, type } = parsed.data

    const { data, error } = await admin
      .from('contact_messages')
      .insert({
        name,
        email: email.toLowerCase(),
        phone: phone || null,
        subject,
        message,
        type,
        status: 'novo',
      })
      .select('id')
      .single()

    if (error) {
      console.error('[contact] insert error:', error.message)
      return NextResponse.json({ error: 'Slanje poruke nije uspjelo.' }, { status: 400 })
    }

    const isConsultation = type === 'konsultacija'
    return NextResponse.json({
      success: true,
      message: isConsultation
        ? 'Hvala na zahtjevu za konsultaciju. Preusmjeravamo vas na zakazivanje...'
        : 'Hvala na upitu. Odgovorićemo u najkraćem roku.',
      redirectUrl: isConsultation ? CALENDLY_URL : null,
      id: data?.id ?? null,
    })
  } catch (e) {
    console.error('[contact] unexpected error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}