import { useCallback, useEffect, useRef, useState } from 'react'
import { DesktopAudio } from '../audio/DesktopAudio'
import type { DesktopAudioStatus } from '../audio/DesktopAudio'
import { BOOT_DURATION, MONITOR_SOUND_DURATION } from '../config/bootSequence'

type AudioTrack = 'pc' | 'monitor'
type Playback = { source: AudioBufferSourceNode; envelope: GainNode }
const audioFiles: Record<AudioTrack, string> = {
  pc: '/audio/pc-startup.mp3',
  monitor: '/audio/monitor-flicker.wav',
}

const defaults = {
  muted: false,
  volume: 0.85,
  effectsEnabled: true,
  ambienceEnabled: true,
  ambienceVolume: 0.35,
}
function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('win95.sound') ?? '{}')
    return {
      // Each fresh visit starts with sound on, even after an earlier mute.
      muted: false,
      effectsEnabled: saved.effectsEnabled !== false,
      ambienceEnabled: saved.ambienceEnabled !== false,
      ambienceVolume:
        typeof saved.ambienceVolume === 'number' &&
        Number.isFinite(saved.ambienceVolume)
          ? Math.min(1, Math.max(0, saved.ambienceVolume))
          : defaults.ambienceVolume,
      volume:
        typeof saved.volume === 'number' &&
        Number.isFinite(saved.volume) &&
        saved.volume > 0
          ? Math.min(1, saved.volume)
          : defaults.volume,
    }
  } catch {
    return defaults
  }
}

export function useStartupSound() {
  const desktopRef = useRef<DesktopAudio | null>(null)
  const desktopActiveRef = useRef(false)
  const [desktopStatus, setDesktopStatus] =
    useState<DesktopAudioStatus>('loading')
  const contextRef = useRef<AudioContext | null>(null)
  const gainRef = useRef<GainNode | null>(null)
  const playbackRef = useRef<Playback | null>(null)
  const buffersRef = useRef<Record<AudioTrack, AudioBuffer | null>>({
    pc: null,
    monitor: null,
  })
  const [preferences, setPreferences] = useState(readPreferences)
  const { muted, volume } = preferences
  const preferencesRef = useRef(preferences)
  const [running, setRunning] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [activeTrack, setActiveTrack] = useState<AudioTrack | null>(null)
  const [available, setAvailable] = useState(true)
  const ready = available && running && loaded

  const getContext = useCallback(() => {
    if (contextRef.current && contextRef.current.state !== 'closed')
      return contextRef.current
    try {
      const context = new AudioContext()
      const gain = context.createGain()
      gain.gain.value = preferencesRef.current.muted
        ? 0
        : preferencesRef.current.volume
      gain.connect(context.destination)
      contextRef.current = context
      gainRef.current = gain
      desktopRef.current?.dispose()
      desktopRef.current = new DesktopAudio(
        context,
        gain,
        preferencesRef.current,
        (status) => {
          if (contextRef.current === context) setDesktopStatus(status)
        },
      )
      desktopRef.current.setVisible(!document.hidden)
      desktopRef.current.setActive(desktopActiveRef.current)
      buffersRef.current = { pc: null, monitor: null }
      const syncState = () => {
        if (contextRef.current === context)
          setRunning(context.state === 'running')
        if (contextRef.current === context)
          desktopRef.current?.setActive(desktopActiveRef.current)
      }
      context.onstatechange = syncState
      queueMicrotask(() => {
        if (contextRef.current === context) {
          setLoaded(false)
          syncState()
        }
      })
      // Both tracks preload silently while the initial START screen is visible.
      const tracks = (Object.entries(audioFiles) as [AudioTrack, string][]).map(
        async ([track, url]) => {
          const response = await fetch(url, {
            signal: AbortSignal.timeout(8000),
          })
          if (!response.ok) throw new Error(`Audio unavailable: ${track}`)
          const buffer = await context.decodeAudioData(
            await response.arrayBuffer(),
          )
          if (contextRef.current === context) buffersRef.current[track] = buffer
        },
      )
      void Promise.allSettled(tracks).then(() => {
        if (contextRef.current !== context) return
        setLoaded(true)
        setAvailable(Object.values(buffersRef.current).some(Boolean))
      })
      return context
    } catch {
      queueMicrotask(() => setAvailable(false))
      return null
    }
  }, [])

  const unlock = useCallback(async () => {
    const context = getContext()
    if (!context) return false
    try {
      // Called inside the initial click/key gesture, before boot or playback begins.
      await context.resume()
      if (contextRef.current !== context) return false
      const active = context.state === 'running'
      setRunning(active)
      return active
    } catch {
      if (contextRef.current === context) {
        setRunning(false)
        setAvailable(false)
      }
      return false
    }
  }, [getContext])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      getContext()
    })
    return () => {
      cancelAnimationFrame(frame)
      const context = contextRef.current
      desktopRef.current?.dispose()
      desktopRef.current = null
      contextRef.current = null
      gainRef.current = null
      buffersRef.current = { pc: null, monitor: null }
      const playback = playbackRef.current
      playbackRef.current = null
      if (playback) {
        playback.source.onended = null
        playback.source.stop()
        playback.source.disconnect()
        playback.envelope.disconnect()
      }
      if (context && context.state !== 'closed') {
        context.onstatechange = null
        void context.close()
      }
    }
  }, [getContext])

  useEffect(() => {
    preferencesRef.current = preferences
    desktopRef.current?.setPreferences(preferences)
    const context = contextRef.current
    if (context && gainRef.current)
      gainRef.current.gain.setTargetAtTime(
        muted ? 0 : volume,
        context.currentTime,
        0.025,
      )
    try {
      localStorage.setItem(
        'win95.sound',
        JSON.stringify({
          volume: preferences.volume,
          effectsEnabled: preferences.effectsEnabled,
          ambienceEnabled: preferences.ambienceEnabled,
          ambienceVolume: preferences.ambienceVolume,
        }),
      )
    } catch {
      /* Storage is optional. */
    }
  }, [preferences, muted, volume, ready])

  useEffect(() => {
    const visibility = () => desktopRef.current?.setVisible(!document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])

  const setDesktopActive = useCallback((active: boolean) => {
    desktopActiveRef.current = active
    desktopRef.current?.setActive(active)
  }, [])
  const playClick = useCallback(() => desktopRef.current?.click(), [])
  const playKey = useCallback(
    (heavy = false) => desktopRef.current?.key(heavy),
    [],
  )
  const toggleEffects = useCallback(
    () => setPreferences((p) => ({ ...p, effectsEnabled: !p.effectsEnabled })),
    [],
  )
  const toggleAmbience = useCallback(
    () =>
      setPreferences((p) => ({ ...p, ambienceEnabled: !p.ambienceEnabled })),
    [],
  )
  const setAmbienceVolume = useCallback(
    (value: number) =>
      setPreferences((p) => ({
        ...p,
        ambienceVolume: Math.min(1, Math.max(0, value)),
      })),
    [],
  )

  const stop = useCallback(() => {
    desktopActiveRef.current = false
    desktopRef.current?.setActive(false)
    const playback = playbackRef.current
    playbackRef.current = null
    if (playback) {
      playback.source.onended = null
      playback.source.stop()
      playback.source.disconnect()
      playback.envelope.disconnect()
    }
    setActiveTrack(null)
  }, [])

  const playTrack = useCallback(
    (track: AudioTrack, durationMs: number, fadeOut = 0) => {
      // Exactly one track at a time, including when the next file is unavailable.
      stop()
      const context = contextRef.current
      const buffer = buffersRef.current[track]
      if (
        !context ||
        context.state !== 'running' ||
        !gainRef.current ||
        !buffer ||
        muted
      )
        return false
      const source = context.createBufferSource()
      const envelope = context.createGain()
      source.buffer = buffer
      source.connect(envelope)
      envelope.connect(gainRef.current)
      const duration = Math.min(buffer.duration, durationMs / 1000)
      const now = context.currentTime
      if (fadeOut > 0) {
        envelope.gain.setValueAtTime(1, now)
        envelope.gain.setValueAtTime(1, now + Math.max(0, duration - fadeOut))
        envelope.gain.linearRampToValueAtTime(0, now + duration)
      }
      const playback = { source, envelope }
      source.onended = () => {
        source.disconnect()
        envelope.disconnect()
        if (playbackRef.current === playback) {
          playbackRef.current = null
          setActiveTrack(null)
        }
      }
      playbackRef.current = playback
      source.start(now, 0, duration)
      setActiveTrack(track)
      return true
    },
    [muted, stop],
  )

  const playBoot = useCallback(
    () => playTrack('pc', BOOT_DURATION, 0.4),
    [playTrack],
  )
  const playPowerOn = useCallback(
    () => playTrack('monitor', MONITOR_SOUND_DURATION),
    [playTrack],
  )

  const setMuted = useCallback((muted: boolean) => {
    setPreferences((current) => ({ ...current, muted }))
  }, [])

  const toggleMute = useCallback(() => {
    if (!running) {
      void unlock()
      setPreferences((current) => ({ ...current, muted: false }))
    } else setPreferences((current) => ({ ...current, muted: !current.muted }))
  }, [running, unlock])
  const setVolume = useCallback(
    (value: number) =>
      setPreferences((current) => ({
        ...current,
        volume: Math.min(1, Math.max(0, value)),
      })),
    [],
  )
  const status = !available
    ? 'unavailable'
    : !loaded
      ? 'loading'
      : !running
        ? 'blocked'
        : muted
          ? 'muted'
          : activeTrack
            ? 'playing'
            : 'ready'

  return {
    desktopStatus,
    effectsEnabled: preferences.effectsEnabled,
    ambienceEnabled: preferences.ambienceEnabled,
    ambienceVolume: preferences.ambienceVolume,
    toggleEffects,
    toggleAmbience,
    setAmbienceVolume,
    setDesktopActive,
    playClick,
    playKey,
    ready,
    available,
    status,
    activeTrack,
    muted,
    volume,
    setVolume,
    toggleMute,
    setMuted,
    unlock,
    playBoot,
    playPowerOn,
    stop,
  }
}

export type StartupSound = ReturnType<typeof useStartupSound>
