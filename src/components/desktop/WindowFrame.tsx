import { useLanguage } from '../../i18n/useLanguage'
import { useRef } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { apps } from './apps'
import type { AppId } from './apps'
import { Icon } from './Icon'

export type WindowState = {
  id: AppId
  x: number
  y: number
  minimized: boolean
  maximized: boolean
}
type Props = {
  window: WindowState
  active: boolean
  order: number
  children: ReactNode
  onFocus: () => void
  onClose: () => void
  onMinimize: () => void
  onMaximize: () => void
  onMove: (x: number, y: number) => void
}

export function WindowFrame({
  window: win,
  active,
  order,
  children,
  onFocus,
  onClose,
  onMinimize,
  onMaximize,
  onMove,
}: Props) {
  const { t } = useLanguage()
  const drag = useRef<{
    x: number
    y: number
    pointerX: number
    pointerY: number
    width: number
    height: number
  } | null>(null)
  const app = apps[win.id]
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (
      win.maximized ||
      event.button !== 0 ||
      (event.target as HTMLElement).closest('button')
    )
      return
    const bounds = event.currentTarget.parentElement!.getBoundingClientRect()
    drag.current = {
      x: win.x,
      y: win.y,
      pointerX: event.clientX,
      pointerY: event.clientY,
      width: bounds.width,
      height: bounds.height,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  return (
    <section
      className={`win-window ${active ? 'active' : ''} ${win.maximized ? 'maximized' : ''}`}
      role="dialog"
      aria-label={t(app.title)}
      hidden={win.minimized}
      style={{
        left: win.x,
        top: win.y,
        width: app.width,
        height: app.height,
        zIndex: order + 10,
      }}
      onPointerDown={onFocus}
    >
      <div
        className="win-titlebar"
        onPointerDown={startDrag}
        onDoubleClick={onMaximize}
        onPointerMove={(event) => {
          const current = drag.current
          if (!current) return
          onMove(
            Math.max(
              0,
              Math.min(
                window.innerWidth - current.width,
                current.x + event.clientX - current.pointerX,
              ),
            ),
            Math.max(
              0,
              Math.min(
                window.innerHeight - 28 - current.height,
                current.y + event.clientY - current.pointerY,
              ),
            ),
          )
        }}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        <Icon name={app.icon} size={16} />
        <span className="win-title">{t(app.title)}</span>
        <div
          className="win-window-controls"
          onPointerDown={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <button
            className="win-button window-control"
            aria-label={t('Minimize {title}', { title: t(app.title) })}
            onClick={onMinimize}
          >
            <span className="control-minimize" />
          </button>
          <button
            className="win-button window-control"
            aria-label={t(
              win.maximized ? 'Restore {title}' : 'Maximize {title}',
              { title: t(app.title) },
            )}
            onClick={onMaximize}
          >
            <span
              className={win.maximized ? 'control-restore' : 'control-maximize'}
            />
          </button>
          <button
            className="win-button window-control close-control"
            aria-label={t('Close {title}', { title: t(app.title) })}
            onClick={onClose}
          >
            <span className="control-close" />
          </button>
        </div>
      </div>
      {children}
    </section>
  )
}
