import { createContext } from 'react'

export type Language = 'ru' | 'en'
export type Translate = (
  text: string,
  values?: Record<string, string | number>,
) => string
export const LanguageContext = createContext<{
  language: Language
  setLanguage: (language: Language) => void
  t: Translate
} | null>(null)
