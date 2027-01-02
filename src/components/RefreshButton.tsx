export function RefreshButton({
  onClick,
  disabled = false,
  loading = false,
  label = 'Refresh',
}: {
  onClick: () => void
  disabled?: boolean
  loading?: boolean
  label?: string
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className="hidden h-8 shrink-0 items-center gap-1.5 rounded-xl border-[1.5px] border-line-strong bg-white px-2.5 text-xs font-extrabold text-ink shadow-[0_2px_0_#EAE2D3] transition enabled:hover:bg-sand disabled:opacity-50 lg:inline-flex"
    >
      {loading ? 'Refreshing…' : label}
    </button>
  )
}
