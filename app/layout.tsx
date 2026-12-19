import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthSessionRecovery } from "@/app/auth-session-recovery";
import { GaRouteTracker } from "@/components/analytics/ga-route-tracker";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { getGoogleMapsEmbedApiKey } from "@/lib/env-google-maps";
import {
  ANALYTICS_CONSENT_COOKIE,
  AnalyticsConsentStatus,
  getGa4MeasurementId,
} from "@/lib/ga4";
import { getPublicSupabaseEnv } from "@/lib/env-supabase";
import "./globals.css";

export const dynamic = "force-dynamic";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://www.tvojizlog.app"
).replace(/\/$/, "");

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Tvoj Izlog",
  description: "Tvoj biznis zaslužuje izlog. — platforma za salone, online zakazivanje i portal kupaca.",
  openGraph: {
    title: "Tvoj Izlog",
    description: "Tvoj biznis zaslužuje izlog. — platforma za salone, online zakazivanje i portal kupaca.",
    siteName: "Tvoj Izlog",
    type: "website",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Tvoj Izlog logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tvoj Izlog",
    description: "Tvoj biznis zaslužuje izlog. — platforma za salone, online zakazivanje i portal kupaca.",
    images: ["/twitter-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [headersList, cookieStore] = await Promise.all([headers(), cookies()]);
  const nonce = headersList.get("x-nonce") ?? "";
  const rawConsent = cookieStore.get(ANALYTICS_CONSENT_COOKIE)?.value;
  const initialConsent: AnalyticsConsentStatus =
    rawConsent === "granted" || rawConsent === "denied" ? rawConsent : "unset";
  const gaMeasurementId = getGa4MeasurementId();

  const { url, anonKey } = getPublicSupabaseEnv();
  const supabaseBootstrap = JSON.stringify({ url, anonKey }).replace(/</g, "\\u003c");
  const mapsKey = JSON.stringify(getGoogleMapsEmbedApiKey()).replace(/</g, "\\u003c");
  const serializedGaId = gaMeasurementId
    ? JSON.stringify(gaMeasurementId).replace(/</g, "\\u003c")
    : "null";

  const gaInitSnippet =
    gaMeasurementId && initialConsent === "granted"
      ? `window.__tiGa4Loaded=true;window.__tiGa4Configured=true;window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};window.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});window.gtag('js',new Date());window.gtag('config',${serializedGaId},{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});`
      : "";

  return (
    <html
      lang="sr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM Context (llms.txt)" />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `window.__SALON_SUPABASE__=${supabaseBootstrap};window.__GOOGLE_MAPS_EMBED_KEY__=${mapsKey};`,
          }}
        />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker'in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(e){console.error('[sw]',e)})})}`,
          }}
        />
        {gaMeasurementId && initialConsent === "granted" ? (
          <>
            <script
              nonce={nonce}
              dangerouslySetInnerHTML={{ __html: gaInitSnippet }}
            />
            <script
              id="ti-ga4-gtag-js"
              async
              nonce={nonce}
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaMeasurementId)}`}
            />
          </>
        ) : null}
      </head>
      <body className="min-h-full flex flex-col">
        <AuthSessionRecovery />
        {gaMeasurementId ? (
          <Suspense fallback={null}>
            <GaRouteTracker initialConsent={initialConsent} />
          </Suspense>
        ) : null}
        {children}
        {gaMeasurementId ? (
          <CookieConsentBanner initialConsent={initialConsent} />
        ) : null}
      </body>
    </html>
  );
}
