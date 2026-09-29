import { useLanguage } from './i18n/useLanguage'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { BiosBoot } from './components/BiosBoot'
import { BootEntry } from './components/BootEntry'
import { CrtTransition } from './components/CrtTransition'
import { Desktop } from './components/desktop/Desktop'
import {
  BOOT_DURATION,
  BOOT_LEAD_IN,
  BOOT_TIME_SCALE,
  CRT_DURATION,
} from './config/bootSequence'
import { useBootSequence } from './hooks/useBootSequence'
import { useStartupSound } from './hooks/useStartupSound'
import './App.css'

export default function App() {
  const { t } = useLanguage()
  const {
    elapsed,
    start: startSequence,
    restart: restartSequence,
    run,
  } = useBootSequence()
  const sound = useStartupSound()
  const { stop, playBoot, playPowerOn, unlock, setDesktopActive, playKey } =
    sound
  const [off, setOff] = useState(false)
  const [desktopReady, setDesktopReady] = useState(false)
  const [monitorStarted, setMonitorStarted] = useState(false)
  const [bootStarted, setBootStarted] = useState(false)
  const [entryRequested, setEntryRequested] = useState(false)
  const entryLocked = useRef(false)
  const terminalComplete = elapsed >= BOOT_DURATION
  const terminalElapsed = Math.max(
    0,
    (elapsed - BOOT_LEAD_IN) / BOOT_TIME_SCALE,
  )
  const phase = off
    ? 'off'
    : !bootStarted
      ? 'entry'
      : !monitorStarted
        ? 'boot'
        : desktopReady
          ? 'desktop'
          : 'crt'

  useEffect(() => {
    setDesktopActive(phase === 'desktop')
    return () => setDesktopActive(false)
  }, [phase, setDesktopActive])

  useEffect(() => {
    if (phase !== 'desktop') return
    const onKey = (event: KeyboardEvent) => {
      // React to physical presses only; never inspect or store typed text.
      if (
        event.repeat ||
        event.isComposing ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return
      if (
        ['Meta', 'Control', 'Alt', 'Dead', 'Unidentified'].includes(event.key)
      )
        return
      playKey(['Enter', 'Backspace', ' '].includes(event.key))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [phase, playKey])

  useEffect(() => {
    const url = new URL(window.location.href)
    if (url.searchParams.has('boot')) {
      url.searchParams.delete('boot')
      window.history.replaceState(null, '', url)
    }
  }, [])

  useEffect(() => {
    document.title = t(
      phase === 'boot'
        ? 'Starting MS-DOS...'
        : phase === 'entry'
          ? 'Welcome to my portfolio'
          : 'Vadim Anokhin — Portfolio',
    )
  }, [phase, t])

  // Time the reveal from its actual mount, even after an inactive browser tab resumes.
  useEffect(() => {
    if (phase !== 'crt') return
    const timer = window.setTimeout(() => setDesktopReady(true), CRT_DURATION)
    return () => window.clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'entry' || !entryRequested) return
    if (!sound.ready && sound.available && !sound.muted) return
    const frame = requestAnimationFrame(() => {
      // The PC sound and terminal timer share the same start frame.
      playBoot()
      startSequence()
      setBootStarted(true)
    })
    return () => cancelAnimationFrame(frame)
  }, [
    phase,
    entryRequested,
    sound.ready,
    sound.available,
    sound.muted,
    playBoot,
    startSequence,
  ])

  useEffect(() => {
    if (phase !== 'boot' || !terminalComplete) return
    const frame = requestAnimationFrame(() => {
      // Switching tracks stops the PC recording before the monitor effect starts.
      playPowerOn()
      setMonitorStarted(true)
    })
    return () => cancelAnimationFrame(frame)
  }, [phase, terminalComplete, playPowerOn])

  const enterSite = useCallback(() => {
    if (phase !== 'entry' || entryLocked.current) return
    entryLocked.current = true
    setEntryRequested(true)
    // resume() is invoked directly inside the click/key gesture, before any await.
    void unlock()
  }, [phase, unlock])

  const restart = useCallback(() => {
    stop()
    setOff(false)
    setDesktopReady(false)
    setMonitorStarted(false)
    setBootStarted(false)
    setEntryRequested(false)
    entryLocked.current = false
    restartSequence()
  }, [restartSequence, stop])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey) return
      if (
        phase === 'entry' &&
        !(
          event.target instanceof Element &&
          event.target.closest('[data-entry-settings]')
        ) &&
        !event.ctrlKey &&
        !event.altKey &&
        !['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(event.key)
      ) {
        event.preventDefault()
        enterSite()
        return
      }
      if (
        (phase === 'boot' &&
          !event.ctrlKey &&
          !event.altKey &&
          event.key.toLowerCase() === 'r') ||
        (event.ctrlKey && event.altKey && event.code === 'KeyR') ||
        (phase === 'off' && event.key === 'Enter')
      ) {
        event.preventDefault()
        restart()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, restart, enterSite])

  useEffect(() => {
    if (phase !== 'entry') return
    const onClick = (event: MouseEvent) => {
      if (
        event.button === 0 &&
        !(
          event.target instanceof Element &&
          event.target.closest('[data-entry-settings]')
        )
      )
        enterSite()
    }
    window.addEventListener('click', onClick)
    return () => window.removeEventListener('click', onClick)
  }, [phase, enterSite])

  return (
    <main
      className={`computer-screen phase-${phase}`}
      style={{ '--crt-duration': `${CRT_DURATION}ms` } as CSSProperties}
      aria-label={t('Personal computer')}
      data-audio-state={sound.status}
      data-audio-track={sound.activeTrack ?? 'none'}
      data-ambience-state={sound.desktopStatus}
      data-boot-elapsed={Math.round(elapsed)}
    >
      {phase === 'boot' && (
        <div className="bios boot-stage">
          {elapsed < BOOT_LEAD_IN ? (
            <span
              className="power-on-cursor bios-cursor"
              aria-label={t('Powering on the computer')}
            >
              _
            </span>
          ) : (
            <BiosBoot elapsed={terminalElapsed} />
          )}
        </div>
      )}
      {phase === 'entry' && (
        <BootEntry
          entering={entryRequested}
          onContinue={enterSite}
          sound={sound}
        />
      )}
      {phase !== 'off' && (
        <div
          className="desktop-stage"
          inert={phase !== 'desktop'}
          aria-hidden={phase !== 'desktop'}
        >
          <Desktop
            key={run}
            onRestart={restart}
            onShutdown={() => {
              stop()
              setOff(true)
            }}
            sound={sound}
          />
        </div>
      )}
      {phase === 'crt' && <CrtTransition />}
      {phase === 'off' && (
        <div className="shutdown-screen">
          <p>{t("It's now safe to turn off your computer.")}</p>
          <button onClick={restart}>{t('[ Start again ]')}</button>
        </div>
      )}
      <span className="visually-hidden" role="status">
        {t(
          phase === 'desktop'
            ? 'Windows 95 desktop ready.'
            : phase === 'crt'
              ? 'Monitor powering on.'
              : phase === 'entry'
                ? 'Welcome to my portfolio. Press any key or click to start the computer.'
                : phase === 'off'
                  ? 'Computer turned off.'
                  : '',
        )}
      </span>
    </main>
  )
}
