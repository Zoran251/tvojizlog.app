import type { Metadata } from 'next'
import Link from 'next/link'
import { BrandLogo } from '@/components/brand-logo'
import { CookieSettingsTrigger } from '@/components/cookie-settings-trigger'
import { PilotSurveyForm } from '@/components/survey/pilot-survey-form'

export const metadata: Metadata = {
  title: 'Pilot Anketa | Tvoj Izlog',
  description:
    'Pomozite nam da razvijemo platformu Tvoj Izlog prema stvarnim potrebama vlasnika salona i klijenata. Anketa traje oko 2 minuta.',
  alternates: {
    canonical: '/anketa',
  },
}

export default function AnketaPage() {
  return (
    <main className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] flex flex-col">
      <nav className="sticky top-0 z-40 flex items-center justify-between gap-4 px-4 sm:px-8 py-4 border-b border-[#d4af37]/20 bg-[#0a0a0a]/95 backdrop-blur">
        <Link href="/" className="no-underline shrink-0">
          <BrandLogo variant="nav" />
        </Link>
        <Link
          href="/"
          className="text-xs sm:text-sm text-[#f5f0e8]/60 hover:text-[#d4af37] transition-colors whitespace-nowrap"
        >
          ← Nazad na početnu
        </Link>
      </nav>

      <div className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-14">
        <PilotSurveyForm />
      </div>

      <footer className="border-t border-white/10 py-6 px-4 text-center text-xs text-[#f5f0e8]/40">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-center gap-4">
          <span>© {new Date().getFullYear()} Tvoj Izlog. Sva prava zadržana.</span>
          <Link href="/privacy" className="text-[#f5f0e8]/55 hover:text-[#d4af37] transition-colors">
            Pravila privatnosti
          </Link>
          <CookieSettingsTrigger className="bg-transparent border-none p-0 text-[#f5f0e8]/55 hover:text-[#d4af37] text-xs cursor-pointer underline" />
        </div>
      </footer>
    </main>
  )
}
