'use client'

import React from 'react'

export const TVOJ_IZLOG_LOGO_SRC =
  '/assets/aistudio/Gemini_Generated_Image_erygh3erygh3eryg_c9e830bd.jpeg'

type BrandLogoProps = {
  variant?: 'nav' | 'card' | 'compact'
  suffix?: string
  showText?: boolean
}

export function BrandLogo({ variant = 'nav', suffix, showText = true }: BrandLogoProps) {
  if (variant === 'card') {
    return (
      <div
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div
          style={{
            width: 196,
            aspectRatio: '16 / 9',
            borderRadius: 14,
            overflow: 'hidden',
            border: '0.5px solid rgba(212,175,55,.38)',
            background: '#090a0c',
            boxShadow: '0 10px 30px rgba(0,0,0,.5)',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={TVOJ_IZLOG_LOGO_SRC}
            alt="Tvoj Izlog logo"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        </div>
        {showText ? (
          <span
            style={{
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: '0.06em',
              color: '#d4af37',
              fontFamily: 'Georgia, serif',
            }}
          >
            Tvoj Izlog{suffix ? ` ${suffix}` : ''}
          </span>
        ) : null}
      </div>
    )
  }

  const imgWidth = variant === 'compact' ? 46 : 54
  const imgHeight = variant === 'compact' ? 28 : 32
  const fontSize = variant === 'compact' ? 18 : 20

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        verticalAlign: 'middle',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={TVOJ_IZLOG_LOGO_SRC}
        alt="Tvoj Izlog"
        width={imgWidth}
        height={imgHeight}
        style={{
          width: imgWidth,
          height: imgHeight,
          borderRadius: 7,
          objectFit: 'cover',
          objectPosition: 'center 32%',
          border: '0.5px solid rgba(212,175,55,.42)',
          background: '#090a0c',
          display: 'block',
          flexShrink: 0,
        }}
      />
      {showText ? (
        <span
          style={{
            fontSize,
            fontWeight: 600,
            letterSpacing: '0.03em',
            background: 'linear-gradient(90deg,#d4af37,#f5e17a,#d4af37)',
            backgroundSize: '200% auto',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
          }}
        >
          Tvoj Izlog{suffix ? ` ${suffix}` : ''}
        </span>
      ) : null}
    </span>
  )
}
