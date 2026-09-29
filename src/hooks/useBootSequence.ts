import { useCallback, useEffect, useState } from 'react'
import { BOOT_DURATION } from '../config/bootSequence'

export function useBootSequence() {
  const [elapsed, setElapsed] = useState(0)
  const [run, setRun] = useState(0)
  const [startedAt, setStartedAt] = useState<number | null>(null)

  useEffect(() => {
    if (startedAt === null) return
    let frame: number
    const tick = (now: number) => {
      const milliseconds = Math.max(0, now - startedAt)
      setElapsed(Math.min(milliseconds, BOOT_DURATION))
      if (milliseconds < BOOT_DURATION) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [startedAt])

  const start = useCallback(() => {
    setElapsed(0)
    setStartedAt(performance.now())
  }, [])

  const restart = useCallback(() => {
    setElapsed(0)
    setStartedAt(null)
    setRun((current) => current + 1)
  }, [])

  return { elapsed, start, restart, run }
}
