import { useLanguage } from '../../i18n/useLanguage'
import { useCallback, useEffect, useState } from 'react'
import type { StartupSound } from '../../hooks/useStartupSound'
import { apps, desktopApps } from './apps'
import type { AppId } from './apps'
import { Icon } from './Icon'
import { StartMenu } from './StartMenu'
import { WindowFrame } from './WindowFrame'
import type { WindowState } from './WindowFrame'
import { WindowContent } from './WindowContent'
import '../../desktop.css'

type Props = {
  onRestart: () => void
  onShutdown: () => void
  sound: StartupSound
}

export function Desktop({ onRestart, onShutdown, sound }: Props) {
  const { t, language, setLanguage } = useLanguage()
  const [windows, setWindows] = useState<WindowState[]>(() => [
    {
      id: 'showcase',
      x: Math.max(4, Math.round((window.innerWidth - apps.showcase.width) / 2)),
      y: Math.max(
        4,
        Math.round((window.innerHeight - 28 - apps.showcase.height) / 2),
      ),
      minimized: false,
      maximized: false,
    },
  ])
  const [active, setActive] = useState<AppId | null>('showcase')
  const [selected, setSelected] = useState<AppId | null>(null)
  const [startOpen, setStartOpen] = useState(false)
  const [volumeOpen, setVolumeOpen] = useState(false)
  const [background, setBackground] = useState(
    "#008080 url('/wallpapers/bliss-original.jpg') center / cover no-repeat",
  )
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const resize = () =>
      setWindows((current) =>
        current.map((win) => ({
          ...win,
          x: Math.max(
            0,
            Math.min(
              win.x,
              window.innerWidth -
                Math.min(apps[win.id].width, window.innerWidth - 8),
            ),
          ),
          y: Math.max(
            0,
            Math.min(
              win.y,
              window.innerHeight -
                28 -
                Math.min(apps[win.id].height, window.innerHeight - 36),
            ),
          ),
        })),
      )
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  const focus = useCallback((id: AppId) => {
    setActive(id)
    setWindows((current) => {
      const win = current.find((item) => item.id === id)
      if (!win || (current.at(-1)?.id === id && !win.minimized)) return current
      return [
        ...current.filter((item) => item.id !== id),
        { ...win, minimized: false },
      ]
    })
  }, [])

  const open = useCallback((id: AppId) => {
    setStartOpen(false)
    setVolumeOpen(false)
    setActive(id)
    setWindows((current) => {
      const existing = current.find((item) => item.id === id)
      if (existing)
        return [
          ...current.filter((item) => item.id !== id),
          { ...existing, minimized: false },
        ]
      const app = apps[id]
      const offset = (current.length % 4) * 20
      const x = Math.max(
        4,
        Math.min(
          window.innerWidth - app.width - 4,
          Math.round((window.innerWidth - app.width) / 2) + offset,
        ),
      )
      const y = Math.max(
        4,
        Math.min(
          window.innerHeight - app.height - 32,
          Math.round((window.innerHeight - 28 - app.height) / 2) + offset,
        ),
      )
      return [...current, { id, x, y, minimized: false, maximized: false }]
    })
  }, [])

  const close = (id: AppId) => {
    setWindows((current) => current.filter((win) => win.id !== id))
    if (active === id)
      setActive(
        windows.filter((win) => win.id !== id && !win.minimized).at(-1)?.id ??
          null,
      )
  }
  const minimize = (id: AppId) => {
    setWindows((current) =>
      current.map((win) => (win.id === id ? { ...win, minimized: true } : win)),
    )
    setActive(
      windows.filter((win) => win.id !== id && !win.minimized).at(-1)?.id ??
        null,
    )
  }

  return (
    <div
      className="win-desktop"
      style={{ background }}
      aria-label={t('Windows 95 desktop')}
      onPointerDownCapture={() => sound.playClick()}
      onPointerDown={(event) => {
        const target = event.target as HTMLElement
        if (!target.closest('.start-menu, .start-button')) setStartOpen(false)
        if (!target.closest('.volume-popup, .volume-button'))
          setVolumeOpen(false)
        if (target === event.currentTarget) {
          setSelected(null)
          setActive(null)
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setStartOpen(false)
          setVolumeOpen(false)
        }
      }}
    >
      <div className="desktop-icons" aria-label={t('Desktop icons')}>
        {desktopApps.map((id) => (
          <button
            key={id}
            className={`desktop-icon ${selected === id ? 'selected' : ''}`}
            onClick={() => setSelected(id)}
            onDoubleClick={() => open(id)}
            onPointerUp={(event) => {
              if (event.pointerType === 'touch') open(id)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') open(id)
            }}
          >
            <Icon name={apps[id].icon} />
            <span>{t(apps[id].desktopTitle ?? apps[id].title)}</span>
          </button>
        ))}
      </div>
      {windows.map((win, index) => (
        <WindowFrame
          key={win.id}
          window={win}
          active={active === win.id}
          order={index}
          onFocus={() => focus(win.id)}
          onClose={() => close(win.id)}
          onMinimize={() => minimize(win.id)}
          onMaximize={() => {
            focus(win.id)
            setWindows((current) =>
              current.map((item) =>
                item.id === win.id
                  ? { ...item, maximized: !item.maximized }
                  : item,
              ),
            )
          }}
          onMove={(x, y) =>
            setWindows((current) =>
              current.map((item) =>
                item.id === win.id ? { ...item, x, y } : item,
              ),
            )
          }
        >
          <WindowContent
            id={win.id}
            onOpen={open}
            onClose={() => close(win.id)}
            onRestart={onRestart}
            onShutdown={onShutdown}
            background={background}
            setBackground={setBackground}
            sound={sound}
          />
        </WindowFrame>
      ))}
      {startOpen && (
        <StartMenu onOpen={open} onClose={() => setStartOpen(false)} />
      )}
      {volumeOpen && (
        <div
          className="volume-popup win-raised"
          role="dialog"
          aria-label={t('Volume control')}
        >
          <label htmlFor="volume">{t('Volume')}</label>
          <input
            id="volume"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={sound.volume}
            onChange={(event) => sound.setVolume(Number(event.target.value))}
          />
          <label>
            <input
              type="checkbox"
              checked={sound.muted}
              onChange={sound.toggleMute}
            />
            {t('Mute')}
          </label>
          <hr className="win-separator" />
          <label>
            <input
              type="checkbox"
              checked={sound.effectsEnabled}
              onChange={sound.toggleEffects}
            />
            {t('Mouse & keyboard')}
          </label>
          <label>
            <input
              type="checkbox"
              checked={sound.ambienceEnabled}
              onChange={sound.toggleAmbience}
            />
            {t('Office ambience')}
          </label>
          <label htmlFor="ambience-volume">{t('Office volume')}</label>
          <input
            id="ambience-volume"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={sound.ambienceVolume}
            disabled={!sound.ambienceEnabled}
            onChange={(event) =>
              sound.setAmbienceVolume(Number(event.target.value))
            }
          />
          {!sound.ready && (
            <button className="win-button" onClick={() => void sound.unlock()}>
              {t('Enable sound')}
            </button>
          )}
        </div>
      )}
      <footer className="taskbar">
        <button
          className={`start-button win-button ${startOpen ? 'pressed' : ''}`}
          aria-label={t('Start')}
          aria-haspopup="menu"
          aria-expanded={startOpen}
          onClick={() => setStartOpen((current) => !current)}
        >
          <Icon name="windows" size={16} />
          <b>{t('Start')}</b>
        </button>
        <div className="task-buttons">
          {windows.map((win) => (
            <button
              key={win.id}
              className={`task-button win-button ${active === win.id && !win.minimized ? 'pressed active' : ''}`}
              aria-label={t('Task: {title}', { title: t(apps[win.id].title) })}
              aria-pressed={active === win.id && !win.minimized}
              onClick={() =>
                active === win.id && !win.minimized
                  ? minimize(win.id)
                  : focus(win.id)
              }
            >
              <Icon name={apps[win.id].icon} size={16} />
              <span>{t(apps[win.id].title)}</span>
            </button>
          ))}
        </div>
        <div className="system-tray win-inset">
          <button
            className="tray-language"
            aria-label={
              language === 'ru'
                ? t('Switch to English')
                : t('Switch to Russian')
            }
            title={t('Website language')}
            onClick={() => setLanguage(language === 'ru' ? 'en' : 'ru')}
          >
            {language.toUpperCase()}
          </button>
          <button
            className="volume-button"
            aria-label={t('Volume')}
            aria-expanded={volumeOpen}
            onClick={() => {
              void sound.unlock()
              setVolumeOpen((current) => !current)
            }}
          >
            <Icon
              name={
                !sound.ready || sound.muted || sound.volume === 0
                  ? 'muted'
                  : 'speaker'
              }
              size={16}
            />
          </button>
          <time
            title={now.toLocaleDateString(
              language === 'ru' ? 'ru-RU' : 'en-US',
            )}
            dateTime={now.toISOString()}
          >
            {now.toLocaleTimeString(language === 'ru' ? 'ru-RU' : 'en-US', {
              hour: 'numeric',
              minute: '2-digit',
            })}
          </time>
        </div>
      </footer>
    </div>
  )
}
