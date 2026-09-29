import { useLanguage } from '../../i18n/useLanguage'
import { useState } from 'react'
import { bootLines } from '../../config/bootSequence'
import type { StartupSound } from '../../hooks/useStartupSound'
import { apps, desktopApps } from './apps'
import type { AppId } from './apps'
import { Icon } from './Icon'
import { Showcase } from './Showcase'
import { Profile } from './Profile'
import { Skills } from './Skills'
import './portfolio.css'

type Props = {
  id: AppId
  onOpen: (id: AppId) => void
  onClose: () => void
  onRestart: () => void
  onShutdown: () => void
  background: string
  setBackground: (color: string) => void
  sound: StartupSound
}

export function WindowContent({
  id,
  onOpen,
  onClose,
  onRestart,
  onShutdown,
  background,
  setBackground,
  sound,
}: Props) {
  const { t } = useLanguage()
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [shutdownAction, setShutdownAction] = useState('restart')

  if (id === 'showcase')
    return <Showcase onOpen={onOpen} onClose={onClose} sound={sound} />

  if (id === 'profile') return <Profile onOpen={onOpen} />

  if (id === 'skills') return <Skills />

  if (id === 'notepad')
    return (
      <>
        <div className="win-menubar">
          <button
            onClick={() => {
              setText('')
            }}
          >
            {t('New')}
          </button>
          <button
            onClick={() => {
              const blob = new Blob([text], { type: 'text/plain' })
              const link = document.createElement('a')
              link.href = URL.createObjectURL(blob)
              link.download = t('Untitled.txt')
              link.click()
              setTimeout(() => URL.revokeObjectURL(link.href), 1000)
            }}
          >
            {t('Save as...')}
          </button>
          <button onClick={() => onOpen('help')}>{t('Help')}</button>
        </div>
        <textarea
          className="notepad-content win-inset"
          aria-label={t('Notepad text')}
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
        />
      </>
    )
  if (id === 'dos')
    return (
      <div className="dos-window-content">
        <p>
          Microsoft(R) Windows 95
          <br />
          (C)Copyright Microsoft Corp 1981-1995.
        </p>
        <pre>
          {bootLines
            .filter((line) => line.text)
            .slice(-7)
            .map((line) => line.text)
            .join('\n')}
        </pre>
        <p>
          C:\WINDOWS&gt;<span className="bios-cursor">_</span>
        </p>
      </div>
    )
  if (id === 'shutdown')
    return (
      <div className="dialog-content">
        <div className="dialog-row">
          <Icon name="shutdown" />
          <div>
            <p>{t('Are you sure you want to:')}</p>
            <label className="win-radio">
              <input
                type="radio"
                name="shutdown"
                checked={shutdownAction === 'shutdown'}
                onChange={() => setShutdownAction('shutdown')}
              />
              {t('Shut down the computer?')}
            </label>
            <label className="win-radio">
              <input
                type="radio"
                name="shutdown"
                checked={shutdownAction === 'restart'}
                onChange={() => setShutdownAction('restart')}
              />
              {t('Restart the computer?')}
            </label>
          </div>
        </div>
        <div className="dialog-actions">
          <button
            className="win-button"
            onClick={() =>
              shutdownAction === 'restart' ? onRestart() : onShutdown()
            }
          >
            {t('Yes')}
          </button>
          <button className="win-button" onClick={onClose}>
            {t('No')}
          </button>
          <button className="win-button" onClick={() => onOpen('help')}>
            {t('Help')}
          </button>
        </div>
      </div>
    )
  if (id === 'run')
    return (
      <form
        className="dialog-content"
        onSubmit={(event) => {
          event.preventDefault()
          const command = query
            .trim()
            .toLowerCase()
            .replace(/\.exe$/, '')
          const commands: Record<string, AppId> = {
            showcase: 'showcase',
            notepad: 'notepad',
            explorer: 'computer',
            command: 'dos',
            cmd: 'dos',
            winver: 'about',
            control: 'settings',
          }
          if (commands[command]) {
            onOpen(commands[command])
            onClose()
          } else setError(query)
        }}
      >
        <div className="dialog-row">
          <Icon name="windows" />
          <p>
            {t('Type the name of a program, and Windows will open it for you.')}
          </p>
        </div>
        <label className="run-field">
          {t('Open:')}
          <input
            className="win-inset"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setError('')
            }}
          />
        </label>
        {error && (
          <p className="run-error" role="alert">
            {t('Cannot find the file “{name}”. Check the name and try again.', {
              name: error,
            })}
          </p>
        )}
        <div className="dialog-actions">
          <button className="win-button" type="submit" disabled={!query.trim()}>
            {t('OK')}
          </button>
          <button className="win-button" type="button" onClick={onClose}>
            {t('Cancel')}
          </button>
        </div>
      </form>
    )
  if (id === 'settings')
    return (
      <div className="dialog-content display-properties">
        <div className="win-tabs">
          <span className="active-tab">{t('Background')}</span>
        </div>
        <div className="display-preview">
          <div style={{ background }}>
            <div className="mini-taskbar" />
          </div>
        </div>
        <fieldset>
          <legend>{t('Desktop color')}</legend>
          <div className="color-options">
            {[
              '#008080',
              '#008000',
              '#000080',
              '#808080',
              '#000000',
              '#800080',
            ].map((color) => (
              <button
                key={color}
                aria-label={t('Desktop color {color}', { color })}
                aria-pressed={background === color}
                style={{ background: color }}
                onClick={() => setBackground(color)}
              />
            ))}
          </div>
        </fieldset>
        <label className="sound-checkbox">
          <input
            type="checkbox"
            checked={sound.ready && !sound.muted}
            onChange={sound.toggleMute}
          />
          {t('Enable sound')}
        </label>
        <div className="dialog-actions">
          <button className="win-button" onClick={onClose}>
            {t('OK')}
          </button>
        </div>
      </div>
    )
  if (id === 'about' || id === 'msn')
    return (
      <div className="dialog-content">
        <div className="about-brand">
          <Icon name="windows" size={48} />
          <div>
            Microsoft
            <br />
            <strong>Windows</strong>
            <span>95</span>
          </div>
        </div>
        <hr className="win-separator" />
        <p>
          Microsoft Windows 95
          <br />
          4.00.950
        </p>
        <p>
          {t(
            id === 'msn'
              ? 'The Microsoft Network is not connected.'
              : 'A personal desktop on the web.',
          )}
        </p>
        <div className="dialog-actions">
          <button className="win-button" onClick={onClose}>
            {t('OK')}
          </button>
        </div>
      </div>
    )
  if (id === 'help')
    return (
      <div className="dialog-content">
        <div className="dialog-row">
          <Icon name="help" />
          <strong>{t('Welcome to Windows 95')}</strong>
        </div>
        <p>
          {t('To begin, click the Start button at the bottom of the screen.')}
        </p>
        <p>
          {t(
            'Double-click an icon to open it. On a tablet, tap once. Drag a window by its title bar. Use the buttons in the upper-right corner to minimize, maximize, or close it.',
          )}
        </p>
        <p>
          {t('To watch the startup again, choose Start → Shut Down → Restart.')}
        </p>
        <div className="dialog-actions">
          <button className="win-button" onClick={onClose}>
            {t('Close')}
          </button>
        </div>
      </div>
    )

  let items: { title: string; icon: string; app: AppId }[] = []
  if (id === 'computer')
    items = [
      { title: '3½ Floppy (A:)', icon: 'floppy', app: 'briefcase' },
      { title: '(C:)', icon: 'drive', app: 'drive' },
      { title: 'Control Panel', icon: 'settings', app: 'settings' },
    ]
  if (id === 'drive')
    items = [
      { title: 'Windows', icon: 'folder', app: 'about' },
      { title: 'My Documents', icon: 'documents', app: 'briefcase' },
      { title: 'Notepad', icon: 'notepad', app: 'notepad' },
    ]
  if (id === 'find')
    items = desktopApps
      .filter((app) =>
        t(apps[app].desktopTitle ?? apps[app].title)
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
      .map((app) => ({ ...apps[app], app }))

  return (
    <>
      <div className="win-menubar">
        <button onClick={onClose}>{t('Close')}</button>
        <button onClick={() => onOpen('about')}>{t('About')}</button>
        <button onClick={() => onOpen('help')}>{t('Help')}</button>
      </div>
      {id === 'find' && (
        <label className="find-field">
          {t('Named:')}
          <input
            className="win-inset"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </label>
      )}
      <div className="explorer-content win-inset">
        {items.map((item, index) => (
          <button
            key={index}
            className="folder-item"
            onDoubleClick={() => onOpen(item.app)}
            onPointerUp={(e) => {
              if (e.pointerType === 'touch') onOpen(item.app)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onOpen(item.app)
            }}
          >
            <Icon name={item.icon} />
            <span>{t(item.title)}</span>
          </button>
        ))}
        {items.length === 0 && (
          <span className="empty-folder">
            {t(
              id === 'network'
                ? 'The network is not connected.'
                : id === 'inbox'
                  ? 'There are no items in this folder.'
                  : '',
            )}
          </span>
        )}
      </div>
      <div className="window-status win-inset">
        {t('{count} object(s)', { count: items.length })}
      </div>
    </>
  )
}
