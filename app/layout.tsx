import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthSessionRecovery } from "@/app/auth-session-recovery";
import { getGoogleMapsEmbedApiKey } from "@/lib/env-google-maps";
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
  const headersList = await headers();
  const nonce = headersList.get("x-nonce") ?? "";
  const { url, anonKey } = getPublicSupabaseEnv();
  const supabaseBootstrap = JSON.stringify({ url, anonKey }).replace(/</g, "\\u003c");
  const mapsKey = JSON.stringify(getGoogleMapsEmbedApiKey()).replace(/</g, "\\u003c");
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
      </head>
      <body className="min-h-full flex flex-col">
        <AuthSessionRecovery />
        {children}
      </body>
    </html>
  );
}
