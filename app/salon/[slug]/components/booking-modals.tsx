'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { GoogleAuthButton } from '@/components/google-auth-button'
import type { RecenzijaItem, Usluga } from '../types'

interface BookingAuthChoiceModalProps {
  slug: string
  canonicalPath?: string
  salonNaziv: string
  gold: string
  goldBorder: string
  onContinueAsGuest: () => void
  onGoogleError: (msg: string) => void
  onClose: () => void
}

export function BookingAuthChoiceModal({
  slug,
  canonicalPath,
  salonNaziv,
  gold,
  goldBorder,
  onContinueAsGuest,
  onGoogleError,
  onClose,
}: BookingAuthChoiceModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const targetBasePath = canonicalPath || `/salon/${slug}`
  const nextWithBooking = encodeURIComponent(`${targetBasePath}?zakazi=1`)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-auth-choice-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 210,
        background: 'rgba(0,0,0,.76)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 440,
          width: '100%',
          background: '#141414',
          border: `0.5px solid ${goldBorder}`,
          borderRadius: 18,
          padding: '24px 22px 20px',
          boxShadow: '0 24px 70px rgba(0,0,0,.7)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8 }}>
          <h2
            id="booking-auth-choice-title"
            style={{ fontSize: '19px', fontWeight: 600, color: '#f5f0e8', lineHeight: 1.25 }}
          >
            Rezervacija termina
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori"
            style={{
              background: 'transparent',
              border: '0.5px solid rgba(245,240,232,.18)',
              color: 'rgba(245,240,232,.65)',
              borderRadius: 8,
              minWidth: 34,
              minHeight: 34,
              fontSize: 14,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        <p style={{ fontSize: '13px', color: 'rgba(245,240,232,.6)', lineHeight: 1.55, marginBottom: '18px' }}>
          Prijavite se ili kreirajte nalog kupca za praćenje termina u salonu {salonNaziv}, automatska obavještenja i program lojalnosti — ili zakažite odmah kao gost.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <GoogleAuthButton
            intent="customer"
            nextPath={`${targetBasePath}?zakazi=1`}
            variant="compact"
            label="Nastavi sa Google-om"
            onBeforeRedirect={onClose}
            onError={onGoogleError}
          />

          <Link
            href={`/kupac/registracija?next=${nextWithBooking}`}
            onClick={onClose}
            style={{
              textAlign: 'center',
              background: `linear-gradient(135deg,${gold},#b8960c)`,
              color: '#0a0a0a',
              padding: '12px 16px',
              minHeight: 44,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 11,
              fontWeight: 600,
              fontSize: 14,
              textDecoration: 'none',
            }}
          >
            Kreiraj nalog kupca
          </Link>

          <Link
            href={`/kupac/prijava?next=${nextWithBooking}`}
            onClick={onClose}
            style={{
              textAlign: 'center',
              background: 'transparent',
              color: gold,
              border: `0.5px solid ${goldBorder}`,
              padding: '11px 16px',
              minHeight: 44,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 11,
              fontWeight: 600,
              fontSize: 14,
              textDecoration: 'none',
            }}
          >
            Već imaš nalog? Prijavi se
          </Link>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0' }}>
          <div style={{ flex: 1, height: '0.5px', background: 'rgba(245,240,232,.12)' }} />
          <span style={{ fontSize: 11, color: 'rgba(245,240,232,.4)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>ili</span>
          <div style={{ flex: 1, height: '0.5px', background: 'rgba(245,240,232,.12)' }} />
        </div>

        <button
          type="button"
          onClick={onContinueAsGuest}
          style={{
            width: '100%',
            minHeight: 46,
            padding: '12px 16px',
            background: 'rgba(255,255,255,.05)',
            color: '#f5f0e8',
            border: '0.5px solid rgba(245,240,232,.22)',
            borderRadius: 11,
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Nastavi kao gost →
        </button>
      </div>
    </div>
  )
}

interface BookingPickerModalProps {
  gold: string
  goldBorder: string
  bookingPickerKategorija: string
  setBookingPickerKategorija: (k: string) => void
  uslugeKategorije: string[]
  uslugeUFokusu: Usluga[]
  izaberiUsluguIzPickera: (u: Usluga) => void
  onClose: () => void
}

export function BookingPickerModal({
  gold,
  goldBorder,
  bookingPickerKategorija,
  setBookingPickerKategorija,
  uslugeKategorije,
  uslugeUFokusu,
  izaberiUsluguIzPickera,
  onClose,
}: BookingPickerModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-picker-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'rgba(0,0,0,.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 440,
          width: '100%',
          background: '#141414',
          border: `0.5px solid ${goldBorder}`,
          borderRadius: 18,
          padding: '22px 20px',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        <h2
          id="booking-picker-title"
          style={{ fontSize: '18px', fontWeight: 600, color: '#f5f0e8', marginBottom: '6px' }}
        >
          Izbor kategorije i usluge
        </h2>
        <p style={{ fontSize: '12px', color: 'rgba(245,240,232,.45)', marginBottom: '16px', lineHeight: 1.5 }}>
          Izaberite kategoriju, zatim uslugu — otvoriće se forma za datum i vrijeme.
        </p>
        <label
          style={{ fontSize: '10px', color: 'rgba(245,240,232,.45)', display: 'block', marginBottom: '6px' }}
        >
          KATEGORIJA
        </label>
        <select
          value={bookingPickerKategorija}
          onChange={(e) => setBookingPickerKategorija(e.target.value)}
          style={{
            width: '100%',
            marginBottom: '16px',
            padding: '10px 12px',
            borderRadius: 10,
            border: `0.5px solid ${goldBorder}`,
            background: '#1a1a1a',
            color: '#f5f0e8',
            fontSize: '14px',
          }}
        >
          {uslugeKategorije.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <div style={{ fontSize: '11px', color: 'rgba(245,240,232,.4)', marginBottom: '8px' }}>USLUGA</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {uslugeUFokusu.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'rgba(245,240,232,.45)' }}>Nema usluga u ovoj kategoriji.</p>
          ) : (
            uslugeUFokusu.map((u) => {
              const ini = (u.naziv || '?').trim().charAt(0).toUpperCase() || '•'
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => izaberiUsluguIzPickera(u)}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: `0.5px solid ${goldBorder}`,
                    background: '#1a1a1a',
                    color: '#f5f0e8',
                    cursor: 'pointer',
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    width: '100%',
                  }}
                >
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 12,
                      overflow: 'hidden',
                      flexShrink: 0,
                      background: 'linear-gradient(145deg,rgba(212,175,55,.15),rgba(24,22,18,.95))',
                      border: '0.5px solid rgba(212,175,55,.2)',
                    }}
                  >
                    {u.slika_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={u.slika_url} alt="" width={52} height={52} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} loading="lazy" decoding="async" />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '18px',
                          fontWeight: 700,
                          color: 'rgba(212,175,55,.35)',
                        }}
                        aria-hidden
                      >
                        {ini}
                      </div>
                    )}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ fontWeight: 600, display: 'block' }}>{u.naziv}</span>
                    <span style={{ display: 'block', marginTop: 4, color: gold, fontWeight: 600 }}>
                      {Number(u.cijena).toLocaleString('sr-Latn-RS')} {u.valuta || 'RSD'}
                    </span>
                    <div style={{ fontSize: '11px', color: 'rgba(245,240,232,.38)', marginTop: '4px' }}>{u.trajanje} min</div>
                  </div>
                </button>
              )
            })
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{
            marginTop: '16px',
            width: '100%',
            padding: '10px',
            background: 'transparent',
            border: '0.5px solid rgba(245,240,232,.15)',
            color: 'rgba(245,240,232,.55)',
            borderRadius: 10,
            cursor: 'pointer',
            fontSize: '13px',
          }}
        >
          Zatvori
        </button>
      </div>
    </div>
  )
}

interface RecenzijaModalProps {
  salonId: string
  gold: string
  recOcjena: number
  setRecOcjena: (n: number) => void
  recKomentar: string
  setRecKomentar: (s: string) => void
  recSalje: boolean
  setRecSalje: (b: boolean) => void
  setRecenzije: React.Dispatch<React.SetStateAction<RecenzijaItem[]>>
  setInAppToast: (t: { title: string; body: string } | null) => void
  onClose: () => void
}

export function RecenzijaModal({
  salonId,
  gold,
  recOcjena,
  setRecOcjena,
  recKomentar,
  setRecKomentar,
  recSalje,
  setRecSalje,
  setRecenzije,
  setInAppToast,
  onClose,
}: RecenzijaModalProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 300,
        background: 'rgba(0,0,0,.72)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 420,
          width: '100%',
          background: '#141414',
          border: '0.5px solid rgba(212,175,55,.2)',
          borderRadius: 18,
          padding: '22px 20px',
        }}
      >
        <h3 style={{ fontSize: '18px', fontWeight: 600, color: '#f5f0e8', marginBottom: '16px' }}>
          ✏️ Ostavi recenziju
        </h3>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '16px', fontSize: '28px' }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              onClick={() => setRecOcjena(i)}
              style={{ cursor: 'pointer', color: i <= recOcjena ? gold : 'rgba(255,255,255,.15)', transition: 'color .2s' }}
            >
              ★
            </span>
          ))}
        </div>
        <textarea
          placeholder="Tvoje mišljenje (opciono)..."
          value={recKomentar}
          onChange={(e) => setRecKomentar(e.target.value)}
          rows={4}
          style={{
            width: '100%',
            background: '#1a1a1a',
            border: '0.5px solid rgba(255,255,255,.1)',
            borderRadius: 10,
            padding: '12px 14px',
            fontSize: '13px',
            color: '#f5f0e8',
            resize: 'vertical',
            boxSizing: 'border-box',
          }}
        />
        <div style={{ display: 'flex', gap: '10px', marginTop: '16px', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              color: 'rgba(245,240,232,.5)',
              border: '0.5px solid rgba(255,255,255,.15)',
              borderRadius: 10,
              padding: '10px 18px',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Odustani
          </button>
          <button
            type="button"
            disabled={recSalje}
            onClick={async () => {
              setRecSalje(true)
              try {
                const { data: sessionData } = await supabase.auth.getSession()
                const token = sessionData.session?.access_token
                if (!token) throw new Error('Niste prijavljeni.')
                const res = await fetch('/api/recenzije', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({
                    salon_id: salonId,
                    ocjena: recOcjena,
                    komentar: recKomentar.trim(),
                  }),
                })
                if (!res.ok) {
                  const errData = (await res.json()) as { error?: string }
                  throw new Error(errData.error || 'Greška')
                }
                onClose()
                setRecOcjena(5)
                setRecKomentar('')
                setInAppToast({ title: 'Hvala!', body: 'Recenzija je uspješno postavljena.' })
                const { data: recData } = await supabase
                  .from('recenzije' as never)
                  .select('id, client_id, ocjena, komentar, odgovor, odgovor_created_at, created_at, salon_clients ( ime )')
                  .eq('salon_id', salonId)
                  .order('created_at', { ascending: false })
                if (recData) setRecenzije(recData as unknown as RecenzijaItem[])
              } catch (err) {
                setInAppToast({
                  title: 'Greška',
                  body: err instanceof Error ? err.message : 'Greška pri slanju recenzije.',
                })
              } finally {
                setRecSalje(false)
              }
            }}
            style={{
              background: `linear-gradient(135deg,${gold},#b8960c)`,
              color: '#0a0a0a',
              border: 'none',
              borderRadius: 10,
              padding: '10px 22px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: recSalje ? 'not-allowed' : 'pointer',
              opacity: recSalje ? 0.6 : 1,
            }}
          >
            {recSalje ? 'Slanje...' : 'Pošalji'}
          </button>
        </div>
      </div>
    </div>
  )
}
