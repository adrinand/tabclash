import type { ReactNode } from 'react'

const STROKE_PATHS: Record<string, ReactNode> = {
  home: (
    <>
      <path d="m3 10.5 9-7 9 7" />
      <path d="M5 9.5V20h14V9.5" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M16.5 14.6a4.6 4.6 0 0 1 4.5 4.6" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.8" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  matches: (
    <>
      <circle cx="8" cy="15" r="3" />
      <path d="m10.5 12.5 8-8 2 2-8 8" />
      <path d="m14 9 2 2" />
      <circle cx="17" cy="16" r="2" />
    </>
  ),
  bell: (
    <>
      <path d="M18 9a6 6 0 0 0-12 0c0 6.5-2.5 7-2.5 8.5h17C20.5 16 18 15.5 18 9Z" />
      <path d="M10 21h4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.2 2.8 2.8L16.5 9" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4.5a2.5 2.5 0 0 0 2.8 4.2M17 6h2.5a2.5 2.5 0 0 1-2.8 4.2" />
      <path d="M12 14v3.5M8.5 20h7M9.5 17.5h5V20h-5z" />
    </>
  ),
  flame: (
    <path d="M12 3c1.2 3.4 5 5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.8 2.2-4.8.2 1.2.9 2 1.8 2.3C11 8.5 11 5.5 12 3Z" />
  ),
  bolt: <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z" />,
  star: (
    <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.2l-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
  ),
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.5 1.5" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.5-1.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </>
  ),
  heart: (
    <path d="M20.8 5.8a5.2 5.2 0 0 0-7.4 0L12 7.2l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z" />
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" />
      <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
    </>
  ),
  share: (
    <>
      <path d="M12 15V3" />
      <path d="m7.5 7.5 4.5-4.5 4.5 4.5" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </>
  ),
  arrowLeft: (
    <>
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  chevronRight: <path d="m9 6 6 6-6 6" />,
  chevronLeft: <path d="m15 6-6 6 6 6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  shield: (
    <>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.1 7.7 7.5 9.5 4.4-1.8 7.5-4.9 7.5-9.5V6L12 3Z" />
      <path d="m8.8 12 2.2 2.2 4.2-4.4" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.3-4L4 9" />
      <path d="M4 4v5h5" />
      <path d="M4 13a8 8 0 0 0 14.3 4L20 15" />
      <path d="M20 20v-5h-5" />
    </>
  ),
  edit: (
    <>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4L16.5 3.5Z" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
      <path d="M10 11v5M14 11v5" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </>
  ),
  sword: (
    <>
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="m13 19 6-6" />
      <path d="m16 16 4 4" />
      <path d="m19 21 2-2" />
    </>
  ),
  sparkles: (
    <>
      <path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3Z" />
      <path d="m19 15 .8 1.7L21.5 18l-1.7.8L19 21l-.8-2.2L16.5 18l1.7-1.3L19 15Z" />
      <path d="m5 14 .7 1.5L7 16.2l-1.3.7L5 18.5l-.7-1.6L3 16.2l1.3-.7L5 14Z" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4h11l-2 4 2 4H5" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 8 8 5 8-5" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="8" cy="12" r="2" />
      <circle cx="14" cy="18" r="2" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3 2.5 20h19L12 3Z" />
      <path d="M12 9v5M12 17h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5h.01" />
    </>
  ),
}

const SOLID_PATHS: Record<string, ReactNode> = {
  trophySolid: (
    <>
      <path d="M7 3.5h10a1 1 0 0 1 1 1V9a6 6 0 0 1-5 5.92V18h3a1 1 0 0 1 1 1v1.5H7V19a1 1 0 0 1 1-1h3v-3.08A6 6 0 0 1 6 9V4.5a1 1 0 0 1 1-1Z" />
      <path
        d="M6 6H4a2.5 2.5 0 0 0 2.5 4.5M18 6h2a2.5 2.5 0 0 1-2.5 4.5"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  flameSolid: (
    <path d="M12.3 2.4c.8 3.8 6.2 5.9 6.2 11.6a6.5 6.5 0 0 1-13 0c0-2.6 1.2-4.6 2.8-5.9.2 1.5.9 2.5 2 3 .2-2.8-.4-5.6 2-8.7Z" />
  ),
  boltSolid: (
    <path d="M13.2 2.2 3.8 13.8c-.3.4 0 .9.5.9H11l-1 7.2c-.1.6.7.9 1 .4l9.4-11.6c.3-.4 0-.9-.5-.9H13l1-7.2c.1-.6-.7-.9-1-.4Z" />
  ),
}

export type IconName = keyof typeof STROKE_PATHS | keyof typeof SOLID_PATHS

export function Icon({
  name,
  size = 20,
  className = '',
}: {
  name: IconName
  size?: number
  className?: string
}) {
  const solid = name in SOLID_PATHS
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={solid ? 'currentColor' : 'none'}
      stroke={solid ? undefined : 'currentColor'}
      strokeWidth={solid ? undefined : 2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {solid ? SOLID_PATHS[name] : STROKE_PATHS[name]}
    </svg>
  )
}

export function SportIcon({
  sport,
  size = 20,
  className = '',
}: {
  sport: 'foosball' | 'table_tennis'
  size?: number
  className?: string
}) {
  if (sport === 'foosball') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M2 9h20" />
        <circle cx="8" cy="6.5" r="1.8" fill="currentColor" stroke="none" />
        <path d="M8 9v5.5M6 11.5h4M6.8 14.5 6 18.5M9.2 14.5l1.2 3" />
        <circle cx="16.5" cy="6.5" r="1.8" fill="currentColor" stroke="none" />
        <path d="M16.5 9v5.5M14.5 11.5h4M15.3 14.5 14.5 18.5M17.7 14.5l1.2 3" />
        <path d="M4 20.5h16" />
      </svg>
    )
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M13.4 14.6 19 20.2"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <circle cx="9.5" cy="10.5" r="6.8" fill="currentColor" />
      <circle cx="19.2" cy="5.2" r="2.4" fill="currentColor" />
    </svg>
  )
}

export function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}

export function SlackIcon({ size = 20 }: { size?: number }) {
  const colors = ['#36C5F0', '#2EB67D', '#ECB22E', '#E01E5A']
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="shrink-0"
    >
      {colors.map((color, index) => (
        <g key={color} transform={`rotate(${index * 90} 24 24)`}>
          <rect x="20" y="2" width="8" height="18" rx="4" fill={color} />
          <rect x="9" y="10" width="8" height="8" rx="4" fill={color} />
        </g>
      ))}
    </svg>
  )
}
