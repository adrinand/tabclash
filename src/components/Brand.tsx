export function LogoMark({
  size = 40,
  className = '',
}: {
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <g transform="rotate(-5 60 60)">
        <rect x="12" y="18" width="96" height="96" rx="28" fill="#1E1B4B" />
        <rect x="10" y="12" width="96" height="96" rx="28" fill="#F97316" />
        <path
          d="M66 12 H78 Q106 12 106 40 V80 Q106 108 78 108 H46 Z"
          fill="#4F46E5"
        />
        <rect
          x="10"
          y="12"
          width="96"
          height="96"
          rx="28"
          fill="none"
          stroke="#1E1B4B"
          strokeWidth="4"
        />
        <path
          d="M67 24 L38 63 H58 L50 98 L84 53 H63 Z"
          fill="#FFC83D"
          stroke="#1E1B4B"
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d="M26 28v10M21 33h10"
          stroke="#FFF8EE"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="92" cy="92" r="4" fill="#FFF8EE" />
      </g>
    </svg>
  )
}

export function BrandLockup({
  size = 36,
  dark = false,
  className = '',
}: {
  size?: number
  dark?: boolean
  className?: string
}) {
  const fontSize = Math.round(size * 0.6)
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      <span
        className={`font-display font-bold leading-none tracking-tight ${
          dark ? 'text-white' : 'text-ink'
        }`}
        style={{ fontSize }}
      >
        tab
        <span className={dark ? 'text-gold' : 'text-brand'}>clash</span>
      </span>
    </span>
  )
}

function poseExtras(pose: 'wave' | 'trophy') {
  if (pose === 'trophy') {
    return (
      <>
        <g transform="translate(56 -10)">
          <path
            d="M12 8 H56 V22 C56 33 47 40 34 40 C21 40 12 33 12 22 Z"
            fill="#FBBF24"
            stroke="#1E1B4B"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M12 14 H2 a7 7 0 0 0 7 13 M56 14 h10 a7 7 0 0 1 -7 13"
            fill="none"
            stroke="#1E1B4B"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect
            x="29"
            y="39"
            width="10"
            height="9"
            fill="#F59E0B"
            stroke="#1E1B4B"
            strokeWidth="2.5"
          />
          <rect x="20" y="47" width="28" height="7" rx="3.5" fill="#1E1B4B" />
        </g>
        <circle cx="20" cy="20" r="4.5" fill="#FF5A36" />
        <circle cx="180" cy="18" r="4.5" fill="#0D9488" />
        <path
          d="M10 44l8 3M190 42l-8 4M32 2l4 7M168 0l-4 8"
          stroke="#F59E0B"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </>
    )
  }
  return (
    <>
      <g transform="translate(164 54) rotate(22)">
        <rect x="-5" y="14" width="10" height="26" rx="5" fill="#1E1B4B" />
        <ellipse
          cx="0"
          cy="0"
          rx="19"
          ry="21"
          fill="#FF5A36"
          stroke="#1E1B4B"
          strokeWidth="3.5"
        />
        <ellipse
          cx="0"
          cy="0"
          rx="13"
          ry="15"
          fill="none"
          stroke="#FFF"
          strokeOpacity="0.35"
          strokeWidth="2.5"
        />
      </g>
      <circle cx="26" cy="30" r="5" fill="#4F46E5" />
      <circle cx="182" cy="18" r="4.5" fill="#FF5A36" />
      <path
        d="M14 50l8-4M182 102l9 3M58 14l4 8"
        stroke="#F59E0B"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </>
  )
}

export function MascotSticker({
  pose = 'wave',
  size = 140,
  className = '',
}: {
  pose?: 'wave' | 'trophy'
  size?: number
  className?: string
}) {
  const isTrophy = pose === 'trophy'
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {poseExtras(pose)}
      <ellipse cx="66" cy="166" rx="16" ry="9" fill="#1E1B4B" />
      <ellipse cx="114" cy="166" rx="16" ry="9" fill="#1E1B4B" />
      <path
        d={isTrophy ? 'M50 106 L36 46' : 'M48 108 Q24 94 22 74'}
        stroke="#1E1B4B"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={isTrophy ? 'M130 106 L144 46' : 'M130 110 Q154 98 160 80'}
        stroke="#1E1B4B"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />
      <circle
        cx="90"
        cy="102"
        r="52"
        fill="#FFD23F"
        stroke="#1E1B4B"
        strokeWidth="4.5"
      />
      <ellipse
        cx="74"
        cy="76"
        rx="14"
        ry="8"
        transform="rotate(-20 74 76)"
        fill="#FFF"
        opacity="0.32"
      />
      <path
        d="M41 76 C58 66 122 66 139 76 L137 58 C120 49 60 49 43 58 Z"
        fill="#4F46E5"
        stroke="#1E1B4B"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M139 60 L162 50 C168 56 167 65 159 68 L139 70 Z"
        fill="#4F46E5"
        stroke="#1E1B4B"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M140 68 L164 72 C167 80 162 85 155 82 L138 76 Z"
        fill="#4F46E5"
        stroke="#1E1B4B"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M60 63 Q90 57 120 63"
        stroke="#FFF"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.85"
      />
      {isTrophy ? (
        <>
          <path
            d="M62 92 q6 -7 12 0 M106 92 q6 -7 12 0"
            stroke="#1E1B4B"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M78 105 Q90 120 102 105 Z" fill="#1E1B4B" />
        </>
      ) : (
        <>
          <circle cx="68" cy="92" r="5.2" fill="#1E1B4B" />
          <circle cx="112" cy="92" r="5.2" fill="#1E1B4B" />
          <circle cx="70" cy="90" r="1.8" fill="#FFF" />
          <circle cx="114" cy="90" r="1.8" fill="#FFF" />
          <path d="M80 106 Q90 118 100 106 Z" fill="#1E1B4B" />
          <path
            d="M85 111 Q90 114 95 111"
            stroke="#FF6B8A"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
      <ellipse cx="58" cy="105" rx="7" ry="4.5" fill="#FF8A65" opacity="0.55" />
      <ellipse
        cx="122"
        cy="105"
        rx="7"
        ry="4.5"
        fill="#FF8A65"
        opacity="0.55"
      />
    </svg>
  )
}
