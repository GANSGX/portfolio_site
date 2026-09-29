import { useLanguage } from '../../i18n/useLanguage'
import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Icon } from './Icon'
import type { AppId } from './apps'

const groups: Record<string, { label: string; icon: string; app: AppId }[]> = {
  Programs: [
    { label: 'My Showcase', icon: 'showcase', app: 'showcase' },
    { label: 'About me', icon: 'profile', app: 'profile' },
    { label: 'Skills', icon: 'skills', app: 'skills' },
    { label: 'Notepad', icon: 'notepad', app: 'notepad' },
    { label: 'MS-DOS Prompt', icon: 'windows', app: 'dos' },
  ],
  Documents: [{ label: 'My Briefcase', icon: 'briefcase', app: 'briefcase' }],
  Settings: [
    { label: 'Display', icon: 'settings', app: 'settings' },
    { label: 'About Windows', icon: 'windows', app: 'about' },
  ],
  Find: [{ label: 'Files or Folders...', icon: 'find', app: 'find' }],
}

export function StartMenu({
  onOpen,
  onClose,
}: {
  onOpen: (id: AppId) => void
  onClose: () => void
}) {
  const { t } = useLanguage()
  const [submenu, setSubmenu] = useState<string | null>(null)
  const keyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]',
      ),
    )
    const current = items.indexOf(document.activeElement as HTMLButtonElement)
    const index =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) %
            items.length
    items[index]?.focus()
  }
  return (
    <div
      className="start-menu win-raised"
      role="menu"
      aria-label={t('Start menu')}
      onKeyDown={keyboard}
    >
      <div className="start-brand">
        <span>
          <b>Windows</b>95
        </span>
      </div>
      <div className="start-items">
        {(['Programs', 'Documents', 'Settings', 'Find'] as const).map(
          (label, index) => (
            <div
              className="start-item-group"
              key={label}
              onPointerEnter={() => setSubmenu(label)}
            >
              <button
                role="menuitem"
                className={`start-item ${submenu === label ? 'selected' : ''}`}
                aria-haspopup="menu"
                aria-expanded={submenu === label}
                onClick={() => setSubmenu(label)}
              >
                <Icon
                  name={['programs', 'documents', 'settings', 'find'][index]}
                />
                <span>{t(label)}</span>
                <span className="menu-arrow">▶</span>
              </button>
              {submenu === label && (
                <div
                  role="menu"
                  aria-label={t(label)}
                  className="start-submenu win-raised"
                >
                  {groups[label].map((item) => (
                    <button
                      role="menuitem"
                      key={item.app}
                      className="start-item"
                      onClick={() => onOpen(item.app)}
                    >
                      <Icon name={item.icon} size={16} />
                      <span>{t(item.label)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        <button
          role="menuitem"
          className="start-item"
          onPointerEnter={() => setSubmenu(null)}
          onClick={() => onOpen('help')}
        >
          <Icon name="help" />
          <span>{t('Help')}</span>
        </button>
        <button
          role="menuitem"
          className="start-item"
          onPointerEnter={() => setSubmenu(null)}
          onClick={() => onOpen('run')}
        >
          <Icon name="windows" />
          <span>{t('Run...')}</span>
        </button>
        <div className="win-separator" />
        <button
          role="menuitem"
          className="start-item"
          onPointerEnter={() => setSubmenu(null)}
          onClick={() => onOpen('shutdown')}
        >
          <Icon name="shutdown" />
          <span>{t('Shut Down...')}</span>
        </button>
      </div>
    </div>
  )
}
