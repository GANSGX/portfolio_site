export type AppId =
  | 'showcase'
  | 'profile'
  | 'skills'
  | 'computer'
  | 'network'
  | 'inbox'
  | 'recycle'
  | 'msn'
  | 'briefcase'
  | 'notepad'
  | 'dos'
  | 'settings'
  | 'help'
  | 'find'
  | 'run'
  | 'shutdown'
  | 'about'
  | 'drive'
export const apps: Record<
  AppId,
  {
    title: string
    desktopTitle?: string
    icon: string
    width: number
    height: number
  }
> = {
  showcase: {
    title: 'Vadim Anokhin — Portfolio',
    desktopTitle: 'My Showcase',
    icon: 'showcase',
    width: 700,
    height: 550,
  },
  profile: { title: 'About me', icon: 'profile', width: 650, height: 555 },
  skills: { title: 'Skills', icon: 'skills', width: 740, height: 570 },
  computer: { title: 'My Computer', icon: 'computer', width: 470, height: 310 },
  network: {
    title: 'Network Neighborhood',
    icon: 'network',
    width: 450,
    height: 280,
  },
  inbox: { title: 'Inbox', icon: 'inbox', width: 460, height: 280 },
  recycle: { title: 'Recycle Bin', icon: 'recycle', width: 460, height: 280 },
  msn: { title: 'The Microsoft Network', icon: 'msn', width: 390, height: 240 },
  briefcase: {
    title: 'My Briefcase',
    icon: 'briefcase',
    width: 450,
    height: 280,
  },
  notepad: {
    title: 'Untitled - Notepad',
    icon: 'notepad',
    width: 490,
    height: 340,
  },
  dos: { title: 'MS-DOS Prompt', icon: 'windows', width: 520, height: 340 },
  settings: {
    title: 'Display Properties',
    icon: 'settings',
    width: 405,
    height: 325,
  },
  help: { title: 'Windows Help', icon: 'help', width: 420, height: 260 },
  find: { title: 'Find: All Files', icon: 'find', width: 460, height: 300 },
  run: { title: 'Run', icon: 'windows', width: 350, height: 180 },
  shutdown: {
    title: 'Shut Down Windows',
    icon: 'shutdown',
    width: 365,
    height: 205,
  },
  about: { title: 'About Windows', icon: 'windows', width: 380, height: 260 },
  drive: { title: '(C:)', icon: 'drive', width: 470, height: 300 },
}
export const desktopApps: AppId[] = [
  'showcase',
  'profile',
  'skills',
  'computer',
  'network',
  'inbox',
  'recycle',
  'msn',
  'briefcase',
]
