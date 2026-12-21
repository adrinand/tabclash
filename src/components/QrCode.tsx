import { useMemo } from 'react'
import { renderSVG } from 'uqr'

export function QrCode({ value, label }: { value: string; label: string }) {
  const svg = useMemo(
    () =>
      renderSVG(value, {
        ecc: 'M',
        border: 2,
        pixelSize: 8,
        whiteColor: '#ffffff',
        blackColor: '#0f172a',
      }),
    [value],
  )

  const dataUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    [svg],
  )

  return (
    <div className="inline-block rounded-lg border border-slate-200 bg-white p-2">
      <img src={dataUrl} alt={label} className="h-36 w-36" />
    </div>
  )
}
