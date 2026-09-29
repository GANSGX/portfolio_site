import { useLayoutEffect, useRef } from 'react'
import {
  bootLines,
  BOOT_COMPLETE_AT,
  DOS_START_AT,
} from '../config/bootSequence'

export function BiosBoot({ elapsed }: { elapsed: number }) {
  const memory = Math.min(
    65536,
    Math.floor((Math.max(0, elapsed - 400) / 900) * 64) * 1024,
  )
  const completed = elapsed >= BOOT_COMPLETE_AT
  const visibleLines = bootLines.filter((line) => elapsed >= line.at)
  const logRef = useRef<HTMLDivElement>(null)
  const followOutput = useRef(true)

  useLayoutEffect(() => {
    const log = logRef.current
    if (!log) return
    if (visibleLines.length === 0) {
      followOutput.current = true
      log.scrollTop = 0
    } else if (followOutput.current) {
      log.scrollTop = log.scrollHeight
    }
  }, [visibleLines.length])

  return (
    <div className="bios-screen">
      <div className="bios-header">
        <span className="award-mark" aria-hidden="true">
          Award
        </span>
        <div>
          Award Modular BIOS v4.51PG, An Energy Star Ally
          <br />
          Copyright (C) 1984-97, Award Software, Inc.
        </div>
      </div>
      <div className="energy-star" aria-hidden="true">
        <svg viewBox="0 0 172 95" fill="none">
          <path
            d="M7 60C8 26 30 5 61 6c20 0 34 10 39 25M51 62h108M116 3l10 23h28l-22 17 9 24-24-15-23 15 8-26-18-15h25z"
            stroke="currentColor"
            strokeWidth="3"
          />
          <text
            x="12"
            y="54"
            fill="currentColor"
            stroke="none"
            fontSize="39"
            fontStyle="italic"
            fontFamily="Arial"
          >
            energy
          </text>
          <text
            x="2"
            y="82"
            fill="currentColor"
            stroke="none"
            fontSize="11"
            fontFamily="Arial"
            fontWeight="bold"
          >
            EPA POLLUTION PREVENTER
          </text>
        </svg>
      </div>
      <div className="bios-machine">
        <p>i430VX, W83877F, PCI/ISA BIOS (2A59GH2A)</p>
        <p>{elapsed >= 200 ? 'PENTIUM-S CPU at 133MHz' : '\u00a0'}</p>
        <p>
          {elapsed >= 400
            ? `Memory Test : ${String(memory).padStart(5, ' ')}K ${memory === 65536 ? 'OK' : ''}`
            : '\u00a0'}
        </p>
      </div>
      <div
        className="bios-log"
        ref={logRef}
        role="region"
        aria-label="System startup log"
        tabIndex={0}
        onScroll={(event) => {
          const log = event.currentTarget
          followOutput.current =
            log.scrollHeight - log.scrollTop - log.clientHeight < 4
        }}
      >
        {visibleLines.map((line) => (
          <p key={line.at}>
            {line.text || '\u00a0'}
            {line.at === DOS_START_AT + 600 && elapsed >= DOS_START_AT + 1100
              ? 'done.'
              : ''}
          </p>
        ))}
        <span className="bios-cursor" aria-hidden="true">
          _
        </span>
      </div>
      <span className="visually-hidden" role="status">
        {completed
          ? 'Startup complete.'
          : elapsed >= DOS_START_AT
            ? 'Loading MS-DOS and device drivers.'
            : 'Running power-on self-test.'}
      </span>
    </div>
  )
}
