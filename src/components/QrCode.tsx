import { useMemo } from 'react'
import { renderSVG } from 'uqr'

export function QrCode({
  value,
  label,
  size = 104,
}: {
  value: string
  label: string
  size?: number
}) {
  const svg = useMemo(
    () =>
      renderSVG(value, {
        ecc: 'M',
        border: 2,
        pixelSize: 8,
        whiteColor: '#ffffff',
        blackColor: '#1E1B4B',
      }),
    [value],
  )

  const dataUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    [svg],
  )

  return (
    <div className="inline-block shrink-0 rounded-xl border-[1.5px] border-line bg-white p-1.5">
      <img
        src={dataUrl}
        alt={label}
        width={size}
        height={size}
        style={{ width: size, height: size }}
      />
    </div>
  )
}
