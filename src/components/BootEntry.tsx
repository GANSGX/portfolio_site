import type { StartupSound } from '../hooks/useStartupSound'
import { useLanguage } from '../i18n/useLanguage'

function EntryIcon({ type }: { type: 'language' | 'sound' | 'muted' }) {
  return (
    <svg
      className="entry-control-icon"
      viewBox="0 0 24 24"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {type === 'language' ? (
        <>
          <path
            fillRule="evenodd"
            d="M8 2h8v2h4v4h2v8h-2v4h-4v2H8v-2H4v-4H2V8h2V4h4V2zm0 2v2H6v2H4v8h2v2h2v2h8v-2h2v-2h2V8h-2V6h-2V4H8z"
          />
          <path d="M3 11h18v2H3zM9 4h2v4H9v8h2v4H9v-4H7V8h2zm4 0h2v4h2v8h-2v4h-2v-4h2V8h-2z" />
        </>
      ) : (
        <>
          <path d="M3 9h4V7h2V5h2V3h2v18h-2v-2H9v-2H7v-2H3z" />
          {type === 'muted' ? (
            <path d="M16 8h2v2h2V8h2v2h-2v4h2v2h-2v-2h-2v2h-2v-2h2v-4h-2z" />
          ) : (
            <path d="M16 8h2v8h-2zM19 5h2v3h2v8h-2v3h-2v-4h2V9h-2z" />
          )}
        </>
      )}
    </svg>
  )
}

export function BootEntry({
  entering,
  onContinue,
  sound,
}: {
  entering: boolean
  onContinue: () => void
  sound: StartupSound
}) {
  const { t, language, setLanguage } = useLanguage()
  return (
    <section
      className="boot-entry-screen"
      aria-labelledby="entry-title"
      lang={language}
    >
      <div className="entry-panel" aria-busy={entering}>
        <h1 id="entry-title">{t('Welcome to my portfolio.')}</h1>
        <p id="entry-instruction">
          {t('Press any key or click to begin')}
          <span className="entry-cursor" aria-hidden="true">
            {' '}
            _
          </span>
        </p>
        <div className="entry-controls">
          <div
            className="entry-language-options"
            role="group"
            aria-label={t('Website language')}
            data-entry-settings
          >
            <span className="entry-language-icon" aria-hidden="true">
              <EntryIcon type="language" />
            </span>
            <button
              type="button"
              className="entry-language-option"
              disabled={entering}
              aria-label="Русский"
              aria-pressed={language === 'ru'}
              onClick={() => {
                void sound.unlock()
                setLanguage('ru')
              }}
            >
              RU
            </button>
            <button
              type="button"
              className="entry-language-option"
              disabled={entering}
              aria-label="English"
              aria-pressed={language === 'en'}
              onClick={() => {
                void sound.unlock()
                setLanguage('en')
              }}
            >
              EN
            </button>
          </div>
          <button
            className="entry-start"
            onClick={onContinue}
            disabled={entering}
            aria-describedby="entry-instruction"
          >
            {t(entering ? 'STARTING...' : 'START')}
          </button>
          <button
            type="button"
            className="entry-setting entry-sound-button"
            data-entry-settings
            disabled={entering}
            aria-label={t('Website sound')}
            aria-pressed={!sound.muted}
            title={t(sound.muted ? 'Sound off' : 'Sound on')}
            onClick={() => {
              void sound.unlock()
              sound.setMuted(!sound.muted)
            }}
          >
            <EntryIcon type={sound.muted ? 'muted' : 'sound'} />
            <span>{sound.muted ? 'OFF' : 'ON'}</span>
          </button>
        </div>
      </div>
    </section>
  )
}
