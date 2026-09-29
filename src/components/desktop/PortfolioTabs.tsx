import type { KeyboardEvent } from 'react'
import { useLanguage } from '../../i18n/useLanguage'

export function PortfolioTabs({
  id,
  label,
  tabs,
  selected,
  onChange,
}: {
  id: string
  label: string
  tabs: { id: string; label: string }[]
  selected: string
  onChange: (id: string) => void
}) {
  const { t } = useLanguage()
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.id === selected)
    let next: number
    switch (event.key) {
      case 'ArrowRight':
        next = (index + 1) % tabs.length
        break
      case 'ArrowLeft':
        next = (index - 1 + tabs.length) % tabs.length
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = tabs.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    onChange(tabs[next].id)
    event.currentTarget
      .querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [next]?.focus()
  }

  return (
    <div
      className="portfolio-tabs"
      role="tablist"
      aria-label={t(label)}
      onKeyDown={onKeyDown}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`${id}-tab-${tab.id}`}
          type="button"
          role="tab"
          aria-selected={selected === tab.id}
          aria-controls={`${id}-panel`}
          tabIndex={selected === tab.id ? 0 : -1}
          onClick={() => onChange(tab.id)}
        >
          {t(tab.label)}
        </button>
      ))}
    </div>
  )
}
