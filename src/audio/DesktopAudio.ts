export type DesktopAudioPreferences = {
  muted: boolean
  volume: number
  effectsEnabled: boolean
  ambienceEnabled: boolean
  ambienceVolume: number
}
export type DesktopAudioStatus =
  'loading' | 'ready' | 'playing' | 'paused' | 'unavailable'
type Voice = { source: AudioBufferSourceNode; gain: GainNode }
const files = {
  mouse: '/audio/mouse-click.wav',
  key1: '/audio/keyboard-1.wav',
  key2: '/audio/keyboard-2.wav',
  key3: '/audio/keyboard-3.wav',
  key4: '/audio/keyboard-4.wav',
  office: '/audio/office-ambience.m4a',
}
type Sample = keyof typeof files

/** Desktop foley shares the startup AudioContext and master volume. */
export class DesktopAudio {
  private context: AudioContext
  private output: GainNode
  private preferences: DesktopAudioPreferences
  private onStatus: (status: DesktopAudioStatus) => void
  private buffers: Partial<Record<Sample, AudioBuffer>> = {}
  private voices = new Set<Voice>()
  private ambience: Voice | null = null
  private ambienceOffset = 0
  private ambienceStartedAt = 0
  private active = false
  private visible = true
  private disposed = false
  private loaded = false
  private keyIndex = 0
  private status: DesktopAudioStatus = 'loading'
  private request = new AbortController()
  private roomFilter: BiquadFilterNode

  constructor(
    context: AudioContext,
    output: GainNode,
    preferences: DesktopAudioPreferences,
    onStatus: (status: DesktopAudioStatus) => void,
  ) {
    this.context = context
    this.output = output
    this.preferences = preferences
    this.onStatus = onStatus
    this.roomFilter = context.createBiquadFilter()
    this.roomFilter.type = 'lowpass'
    this.roomFilter.frequency.value = 3400
    this.roomFilter.Q.value = 0.5
    this.roomFilter.connect(output)
    // These assets never block the initial START screen or the boot timeline.
    void Promise.allSettled(
      Object.entries(files).map(async ([name, url]) => {
        const response = await fetch(url, {
          signal: AbortSignal.any([
            this.request.signal,
            AbortSignal.timeout(15000),
          ]),
        })
        if (!response.ok) throw new Error(`Desktop audio unavailable: ${name}`)
        const buffer = await context.decodeAudioData(
          await response.arrayBuffer(),
        )
        if (!this.disposed) this.buffers[name as Sample] = buffer
      }),
    ).then(() => {
      if (!this.disposed) {
        this.loaded = true
        this.syncAmbience()
      }
    })
  }

  private report(status: DesktopAudioStatus) {
    if (status === this.status || this.disposed) return
    this.status = status
    this.onStatus(status)
  }

  setActive(active: boolean) {
    this.active = active
    if (!active) this.stopVoices()
    this.syncAmbience()
  }

  setVisible(visible: boolean) {
    this.visible = visible
    if (!visible) this.stopVoices()
    this.syncAmbience()
  }

  setPreferences(preferences: DesktopAudioPreferences) {
    this.preferences = preferences
    if (!preferences.effectsEnabled || preferences.muted) this.stopVoices()
    this.syncAmbience()
  }

  private canPlay() {
    return (
      !this.disposed &&
      this.active &&
      this.visible &&
      this.context.state === 'running'
    )
  }

  private play(sample: Sample, level: number, rate = 1) {
    const buffer = this.buffers[sample]
    if (
      !this.canPlay() ||
      !this.preferences.effectsEnabled ||
      this.preferences.muted ||
      this.preferences.volume === 0 ||
      !buffer
    )
      return
    // Bound simultaneous voices during fast typing without cutting off normal chords.
    if (this.voices.size >= 12) this.release(this.voices.values().next().value!)
    const source = this.context.createBufferSource()
    const gain = this.context.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = level
    source.connect(gain)
    gain.connect(this.output)
    const voice = { source, gain }
    this.voices.add(voice)
    source.onended = () => this.release(voice, false)
    source.start()
  }

  click() {
    this.play('mouse', 0.55, 0.98 + Math.random() * 0.04)
  }

  key(heavy: boolean) {
    const sample = (['key1', 'key2', 'key3', 'key4'] as const)[
      this.keyIndex++ % 4
    ]
    this.play(
      sample,
      heavy ? 0.44 : 0.34,
      heavy ? 0.91 : 0.98 + Math.random() * 0.04,
    )
  }

  private release(voice: Voice, stop = true) {
    voice.source.onended = null
    if (stop) voice.source.stop()
    voice.source.disconnect()
    voice.gain.disconnect()
    this.voices.delete(voice)
  }

  private stopVoices() {
    for (const voice of this.voices) this.release(voice)
  }

  private pauseAmbience() {
    if (!this.ambience) return
    const duration = this.buffers.office?.duration ?? 1
    this.ambienceOffset =
      (this.ambienceOffset +
        this.context.currentTime -
        this.ambienceStartedAt) %
      duration
    this.release(this.ambience)
    this.ambience = null
  }

  private syncAmbience() {
    if (this.disposed) return
    const { muted, volume, ambienceEnabled, ambienceVolume } = this.preferences
    if (
      !this.canPlay() ||
      muted ||
      volume === 0 ||
      !ambienceEnabled ||
      ambienceVolume === 0
    ) {
      this.pauseAmbience()
      this.report(
        this.buffers.office
          ? 'paused'
          : this.loaded
            ? 'unavailable'
            : 'loading',
      )
      return
    }
    const buffer = this.buffers.office
    if (!buffer) {
      this.report(this.loaded ? 'unavailable' : 'loading')
      return
    }
    const now = this.context.currentTime
    if (this.ambience) {
      this.ambience.gain.gain.setTargetAtTime(ambienceVolume * 0.45, now, 0.15)
      this.report('playing')
      return
    }
    const source = this.context.createBufferSource()
    const gain = this.context.createGain()
    source.buffer = buffer
    source.loop = true
    source.connect(gain)
    gain.connect(this.roomFilter)
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(ambienceVolume * 0.45, now + 1.2)
    this.ambience = { source, gain }
    this.ambienceStartedAt = now
    source.start(now, this.ambienceOffset)
    this.report('playing')
  }

  dispose() {
    this.disposed = true
    this.request.abort()
    this.pauseAmbience()
    this.stopVoices()
    this.roomFilter.disconnect()
  }
}
