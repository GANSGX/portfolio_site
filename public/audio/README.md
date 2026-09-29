# Startup audio

The application now uses two fixed tracks. Old `win95.startupSound` preferences are ignored. Both files preload on the initial START screen, and a click/key resumes Web Audio before the terminal begins.

## Current — PC startup during the terminal

`pc-startup.mp3` is an unchanged copy of the user-provided `2520341a0c2b83a.mp3` (mono 44.1 kHz, approximately 52.95 seconds). It was supplied for this local prototype; its external author and license have not been established.

The application plays the first 18.335 seconds during the boot sequence (including the 2-second audio lead-in before BIOS appears), with a 400 ms fade-out. The original file is retained in full. It stops before the monitor sound starts.

## Current — Flickering lamp during the CRT effect

`monitor-flicker.wav` is 2 seconds, matching `MONITOR_SOUND_DURATION`. It contains the first 2 seconds of `lamp-flicker.wav`. A quadratic fade begins at 0.8 seconds and reaches silence at 2 seconds, before the 3.8-second CRT animation fully reveals the desktop. Mono 48 kHz PCM, peak normalized to 0.85 in the earlier edit.

Source: [Lights Flicker On.wav](https://freesound.org/people/mmaruska/sounds/232447/) by **mmaruska**, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Source preview interval: 1.50–3.50 seconds of `https://cdn.freesound.org/previews/232/232447_3046049-hq.mp3`.

The current two recordings can be previewed at `/sound-check.html`. All previous variants below are retained only as reference assets and are not used by the application.

## Archived — strike and room echo

These two archived options are designed effects, not unmodified recordings of lamps or TVs. Both are stereo 48 kHz PCM and last 5.8 seconds, with an immediate attack and a fading room tail. Both peak at 0.84 (before the site volume setting).

- `power-on-electric-room.wav`: a brief CRT transient layered with a pitched metallic strike, electrical crack and stereo reverberation. The CRT transient is the first 0.20 seconds of the previous `crt-power-on-short.wav` edit (0.06–0.26 seconds of the public HQ preview of [TRP's recording](https://freesound.org/s/616850/), **CC0**). It is high-pass filtered and faded, with synthesized layers added.
- `power-on-glass-room.wav`: a brighter synthesized strike with a higher ring and a longer stereo room response. Created for this local prototype, without external audio samples.

The procedural room responses and metallic layers were generated for this prototype. The recording does not contain a continuously looping hum. These variants have been removed from the active flow.

## Previous selection: fluorescent lamps

These are field recordings of fluorescent lamps, not claimed to be recordings of UV lamps. All three sources are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| File                  | Source                                                                                                                   | Startup edit            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| `lamp-flicker.wav`    | [Lights Flicker On.wav](https://freesound.org/people/mmaruska/sounds/232447/) by **mmaruska**                            | 1.50–9.50 s; 8 seconds  |
| `lamp-electrical.wav` | [Lights Flicker on and some electrical Noises.wav](https://freesound.org/people/mmaruska/sounds/232446/) by **mmaruska** | 1.20–8.20 s; 7 seconds  |
| `lamp-hum.wav`        | [Fluorescent light turn on and hum](https://freesound.org/people/cciecko/sounds/518099/) by **cciecko**                  | 4.30–12.30 s; 8 seconds |

Each startup edit is mono 48 kHz PCM, DC-centered, peak normalized to 0.85, with a 6 ms fade-in and 800 ms fade-out. Playback speed is unchanged; no synthetic sound is added. Edit times refer to the public HQ MP3 previews.

The matching `lamp-*-full.mp3` files are unmodified public HQ previews, retained as reference assets:

- `lamp-flicker-full.mp3`: `https://cdn.freesound.org/previews/232/232447_3046049-hq.mp3`, 15 s.
- `lamp-electrical-full.mp3`: `https://cdn.freesound.org/previews/232/232446_3046049-hq.mp3`, 29.75 s.
- `lamp-hum-full.mp3`: `https://cdn.freesound.org/previews/518/518099_11149462-hq.mp3`, 51.70 s.

The previous CRT choices below are retained as assets for reference but are no longer in the selection menu. Previously saved choices are ignored.

## Previous recording — Short TV startup

Source: [TV, CRT, turning on off, static, click (2012).wav](https://freesound.org/s/616850/) by **TRP**, published on Freesound on January 31, 2022.

License: [Creative Commons Zero 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

`crt-power-on-short.wav` uses 0.06–1.22 seconds of the source's public HQ preview. Converted to mono 48 kHz PCM, peak normalized to 0.85, with 4 ms fade-in and 120 ms fade-out. The longer tail reported to contain voices has been removed. No synthetic oscillator layer is added.

`crt-power-on.wav` is the previous, unused 0.06–3.50 second edit, retained for comparison.

## Previous recording — Computer CRT startup

`crt-monitor-corkob.mp3`: [CRT computer monitor startup](https://freesound.org/people/corkob/sounds/415594/) by **corkob**. License: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

Unmodified public HQ preview, approximately 7.4 seconds. Source URL: `https://cdn.freesound.org/previews/415/415594_4043130-hq.mp3`.

## Previous recording — Clean CRT notification

`crt-monitor-clean.mp3`: [CRT turn on notification](https://freesound.org/people/Coolshows101sound/sounds/709461/) by **Coolshows101sound**. License: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

Unmodified public HQ preview, approximately 3.3 seconds. The source author removed background fan noise and switch/end clicks. Source URL: `https://cdn.freesound.org/previews/709/709461_3538009-hq.mp3`.

This previous recording is no longer used by the application; its attribution and license are retained here with the asset.

## Desktop sounds

The desktop uses real recordings, predecoded into the same Web Audio context as
startup. All three sources below are CC0 1.0. Local edits are deliberately quiet;
master volume and mute apply to every sound.

- `mouse-click.wav`: one 130 ms press/release pair from
  [mouse clicks by chestnutjam](https://freesound.org/people/chestnutjam/sounds/399443/)
  (source 1.275–1.405 s). Trimmed, normalized, short edge fades.
- `keyboard-1.wav` through `keyboard-4.wav`: individual keys from
  [Typewriter typing test (typewriter turned off) by zrrion](https://freesound.org/people/zrrion/sounds/586853/).
  IBM Electric Typewriter Model 85 with capacitive buckling-spring switches.
  Four excerpts around 23.1–23.7 s; mono, normalized, short edge fades. The
  variants alternate; Enter, Space and Backspace have a slightly lower pitch.
- `office-ambience.m4a`: a 48-second loop from
  [Office ambience — call center 3 by leonelmail](https://freesound.org/people/leonelmail/sounds/579568/).
  Source 32–82 s, 2-second equal-power crossfade, level adjustment, AAC 96 kb/s.
  The runtime softens high frequencies and fades it in over 1.2 seconds.

Foley and ambience start only after the CRT transition finishes. Ambience pauses
when the document is hidden, restarts from its saved position on return, and
stops on shutdown/restart. The taskbar volume control has independent switches
for input sounds and office ambience, plus an office-level slider. Preferences
are saved locally under `win95.sound`, except master mute: every fresh page load starts unmuted, with a positive master volume. Key events trigger audio without storing
the typed characters. Held-key repeats do not retrigger the samples.
