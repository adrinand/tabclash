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
      className="hidden rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 transition-colors enabled:hover:bg-slate-50 disabled:opacity-50 lg:inline-flex"
    >
      {loading ? 'Refreshing…' : label}
    </button>
  )
}
