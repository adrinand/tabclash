import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

export interface SelectMenuOption {
  value: string
  label: string
}

interface SelectMenuProps {
  id?: string
  value: string
  options: SelectMenuOption[]
  onChange: (value: string) => void
  ariaLabel?: string
  placeholder?: string
  disabled?: boolean
  className?: string
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={`h-4 w-4 shrink-0 text-muted transition-transform ${
        open ? 'rotate-180' : ''
      }`}
    >
      <path
        d="m5 7.5 5 5 5-5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="h-4 w-4 shrink-0 text-ink"
    >
      <path
        d="m4.5 10.5 3.5 3.5 7.5-8"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SelectMenu({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  placeholder = 'Select an option',
  disabled = false,
  className,
}: SelectMenuProps) {
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const listboxId = `${triggerId}-listbox`

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState<'bottom' | 'top'>('bottom')
  const [activeIndex, setActiveIndex] = useState(-1)

  const selectedIndex = options.findIndex((option) => option.value === value)
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null

  function openMenu(initialIndex?: number) {
    const rect = triggerRef.current?.getBoundingClientRect()

    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom
      setPlacement(spaceBelow < 240 && rect.top > spaceBelow ? 'top' : 'bottom')
    }

    setActiveIndex(
      initialIndex ??
        (selectedIndex >= 0 ? selectedIndex : options.length ? 0 : -1),
    )
    setOpen(true)
  }

  function closeMenu() {
    setOpen(false)
    setActiveIndex(-1)
  }

  function selectOption(option: SelectMenuOption) {
    onChange(option.value)
    closeMenu()
    triggerRef.current?.focus()
  }

  useEffect(() => {
    if (!open) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        closeMenu()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) {
      return
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (!open) {
          openMenu()
        } else {
          setActiveIndex((current) =>
            current >= options.length - 1 ? 0 : current + 1,
          )
        }
        break
      case 'ArrowUp':
        event.preventDefault()
        if (!open) {
          openMenu(options.length - 1)
        } else {
          setActiveIndex((current) =>
            current <= 0 ? options.length - 1 : current - 1,
          )
        }
        break
      case 'Enter':
      case ' ':
        if (open) {
          event.preventDefault()
          if (activeIndex >= 0 && options[activeIndex]) {
            selectOption(options[activeIndex])
          }
        }
        break
      case 'Escape':
        if (open) {
          event.preventDefault()
          closeMenu()
        }
        break
      case 'Tab':
        if (open) {
          closeMenu()
        }
        break
      default:
        break
    }
  }

  return (
    <div ref={containerRef} className={`relative ${className ?? 'w-full'}`}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={
          open && activeIndex >= 0
            ? `${listboxId}-option-${activeIndex}`
            : undefined
        }
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={handleKeyDown}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-[1.5px] border-line-strong bg-white px-3 py-2 text-left text-sm font-bold text-ink transition hover:border-line-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:cursor-not-allowed disabled:bg-sand disabled:text-muted"
      >
        <span className={`truncate ${selectedOption ? '' : 'text-muted'}`}>
          {selectedOption?.label ?? placeholder}
        </span>
        <ChevronIcon open={open} />
      </button>

      {open ? (
        <div
          id={listboxId}
          role="listbox"
          aria-labelledby={triggerId}
          className={`absolute left-0 z-30 max-h-64 w-full min-w-full overflow-y-auto rounded-2xl border-[1.5px] border-line bg-white p-1.5 shadow-[0_6px_20px_rgba(30,27,75,0.12)] ring-1 ring-ink/5 ${
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {options.map((option, index) => {
            const selected = option.value === value
            const active = index === activeIndex

            return (
              <div
                key={option.value}
                id={`${listboxId}-option-${index}`}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(option)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                  selected || active
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-ink hover:bg-sand hover:text-ink'
                } ${selected ? 'font-bold' : ''}`}
              >
                <span className="truncate">{option.label}</span>
                {selected ? <CheckIcon /> : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
