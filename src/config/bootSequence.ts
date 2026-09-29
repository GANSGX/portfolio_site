export const DOS_START_AT = 3600
export const BOOT_COMPLETE_AT = DOS_START_AT + 7800
export const CRT_START_AT = BOOT_COMPLETE_AT + 700
// Give the PC's initial click/spin-up room before POST appears, then pace its log.
export const BOOT_LEAD_IN = 2000
export const BOOT_TIME_SCALE = 1.35
export const BOOT_DURATION = BOOT_LEAD_IN + CRT_START_AT * BOOT_TIME_SCALE
export const CRT_DURATION = 3800
// The lamp should fade while the image is still opening, not over the desktop.
export const MONITOR_SOUND_DURATION = 2000
export const DESKTOP_START_AT = BOOT_DURATION + CRT_DURATION

const postLines = [
  {
    at: 1500,
    text: 'Detecting IDE Primary Master   ... QUANTUM FIREBALL1280A',
  },
  { at: 1750, text: 'Detecting IDE Primary Slave    ... None' },
  { at: 1950, text: 'Detecting IDE Secondary Master ... CD-ROM  CDU311' },
  { at: 2150, text: 'Detecting IDE Secondary Slave  ... None' },
  { at: 2400, text: '' },
  { at: 2500, text: 'Award Plug and Play BIOS Extension v1.0A' },
  { at: 2650, text: 'Initialize Plug and Play Cards...' },
  { at: 2850, text: 'PNP Init Completed' },
  { at: 3000, text: '' },
  { at: 3100, text: 'Verifying DMI Pool Data ........' },
  { at: 3350, text: 'Boot from C:' },
]

const startupLines = [
  { at: 0, text: 'Starting MS-DOS...' },
  { at: 300, text: '' },
  { at: 600, text: 'HIMEM is testing extended memory...' },
  { at: 1200, text: '' },
  { at: 1500, text: 'Microsoft(R) MS-DOS(R) Version 7.00' },
  { at: 1550, text: '             (C)Copyright Microsoft Corp 1981-1995.' },
  { at: 1800, text: '' },
  { at: 2100, text: 'C:\\>C:\\WINDOWS\\COMMAND\\MSCDEX.EXE /D:MSCD001 /L:D' },
  { at: 2400, text: 'MSCDEX Version 2.25' },
  {
    at: 2450,
    text: 'Copyright (C) Microsoft Corp. 1986-1995. All rights reserved.',
  },
  { at: 2700, text: '        Drive D: = Driver MSCD001 unit 0' },
  { at: 3000, text: '' },
  { at: 3300, text: 'C:\\>PATH C:\\WINDOWS;C:\\WINDOWS\\COMMAND' },
  { at: 3700, text: 'C:\\>SET TEMP=C:\\WINDOWS\\TEMP' },
  { at: 4100, text: 'C:\\>LH C:\\WINDOWS\\COMMAND\\MOUSE.COM' },
  { at: 4450, text: 'Mouse driver installed.' },
  { at: 4650, text: '' },
  { at: 5000, text: 'C:\\>CD WINDOWS' },
  { at: 5450, text: 'C:\\WINDOWS>WIN' },
  { at: 5950, text: '' },
  { at: 6200, text: 'Loading VMM32.VXD...' },
  { at: 6600, text: 'Loading KERNEL32.DLL...' },
  { at: 6950, text: 'Loading GDI32.DLL...' },
  { at: 7250, text: 'Loading USER32.DLL...' },
  { at: 7800, text: 'Starting Windows 95...' },
]

// One continuous output buffer; DOS lines append to the existing BIOS log.
export const bootLines = [
  ...postLines,
  { at: 3500, text: '' },
  ...startupLines.map((line) => ({ ...line, at: line.at + DOS_START_AT })),
]
