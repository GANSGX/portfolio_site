import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { LanguageContext } from './context'
import type { Language, Translate } from './context'
import { russian } from './russian'

function readLanguage(): Language {
  try {
    return localStorage.getItem('win95.language') === 'en' ? 'en' : 'ru'
  } catch {
    return 'ru'
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(readLanguage)
  useEffect(() => {
    document.documentElement.lang = language
    try {
      localStorage.setItem('win95.language', language)
    } catch {
      /* Optional storage. */
    }
  }, [language])
  const t = useCallback<Translate>(
    (text, values) => {
      const translated = language === 'ru' ? (russian[text] ?? text) : text
      return translated.replace(/\{(\w+)\}/g, (match, key: string) =>
        String(values?.[key] ?? match),
      )
    },
    [language],
  )
  const value = useMemo(() => ({ language, setLanguage, t }), [language, t])
  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}
