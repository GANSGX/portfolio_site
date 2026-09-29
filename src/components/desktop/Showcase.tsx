import { useState } from 'react'
import type { StartupSound } from '../../hooks/useStartupSound'
import { useLanguage } from '../../i18n/useLanguage'
import type { AppId } from './apps'
import { Icon } from './Icon'

export function Showcase({
  onOpen,
  onClose,
  sound,
}: {
  onOpen: (id: AppId) => void
  onClose: () => void
  sound: StartupSound
}) {
  const { t } = useLanguage()
  const [page, setPage] = useState<'home' | 'credits'>('home')
  return (
    <>
      <nav className="win-menubar" aria-label={t('Showcase menu')}>
        <button onClick={() => setPage('home')}>{t('Home')}</button>
        <button onClick={() => onOpen('help')}>{t('Help')}</button>
        <button onClick={() => setPage('credits')}>{t('Credits')}</button>
        <button onClick={onClose}>{t('Close')}</button>
      </nav>
      <div className="showcase-address">
        <label htmlFor="showcase-address">{t('Address')}</label>
        <div className="win-inset">
          <Icon name="showcase" size={16} />
          <input
            id="showcase-address"
            aria-label={t('Website address')}
            readOnly
            value="https://anokhinvadim.ru/"
            spellCheck={false}
          />
        </div>
      </div>
      <div className="showcase-page win-inset">
        <header className="showcase-masthead">
          <div className="showcase-brand">
            <Icon name="showcase" size={32} />
            <div>
              <strong>{t('VADIM ANOKHIN')}</strong>
              <span>{t('PERSONAL WEBSITE')}</span>
            </div>
          </div>
          <label className="showcase-ambience">
            <Icon name="speaker" size={16} />
            <input
              type="checkbox"
              checked={sound.ambienceEnabled}
              onChange={sound.toggleAmbience}
            />
            <span>{t('Office ambience')}</span>
          </label>
        </header>
        {page === 'home' ? (
          <>
            <div className="showcase-home">
              <div className="showcase-intro">
                <div className="showcase-eyebrow">{t('Hello, world.')}</div>
                <h1>
                  {t('Vadim Anokhin')}
                  <span lang="en">Frontend Engineer</span>
                </h1>
                <p>
                  {t('Welcome to my corner of the internet.')}
                  <br />
                  {t('A personal portfolio with a little nostalgia.')}
                </p>
                <div className="showcase-actions">
                  <button
                    className="win-button"
                    onClick={() => onOpen('profile')}
                  >
                    <Icon name="profile" size={16} />
                    {t('About me')}
                  </button>
                  <button
                    className="win-button"
                    onClick={() => onOpen('skills')}
                  >
                    <Icon name="skills" size={16} />
                    {t('Skills')}
                  </button>
                  <button className="win-button" onClick={onClose}>
                    <Icon name="computer" size={16} />
                    {t('Explore the desktop')}
                  </button>
                </div>
              </div>
            </div>
            <div className="showcase-guide">
              <Icon name="help" />
              <div>
                <strong>{t('A website you can explore.')}</strong>
                <p>
                  {t(
                    'Double-click icons to open them. Drag windows by their title bars. On a tablet, just tap.',
                  )}
                </p>
                <button
                  className="showcase-text-link"
                  onClick={() => onOpen('notepad')}
                >
                  {t('Try typing in Notepad')} →
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="showcase-credits">
            <h1>{t('Sound credits')}</h1>
            <p>
              {t(
                'A few real-world sounds that bring this little desktop to life.',
              )}
            </p>
            <dl>
              <dt>{t('Keyboard · IBM Electric Typewriter Model 85')}</dt>
              <dd>
                <a
                  href="https://freesound.org/people/zrrion/sounds/586853/"
                  target="_blank"
                  rel="noreferrer"
                >
                  zrrion — Typewriter typing test
                </a>
              </dd>
              <dt>{t('Mouse clicks')}</dt>
              <dd>
                <a
                  href="https://freesound.org/people/chestnutjam/sounds/399443/"
                  target="_blank"
                  rel="noreferrer"
                >
                  chestnutjam — mouse clicks
                </a>
              </dd>
              <dt>{t('Office ambience')}</dt>
              <dd>
                <a
                  href="https://freesound.org/people/leonelmail/sounds/579568/"
                  target="_blank"
                  rel="noreferrer"
                >
                  leonelmail — Office ambience, call center 3
                </a>
              </dd>
            </dl>
            <p>
              {t(
                'These recordings are released under CC0. Edited for this website.',
              )}
            </p>
          </div>
        )}
        <footer className="showcase-footer">
          <span>{t('You are already on my website.')}</span>
          <span>
            © {new Date().getFullYear()} {t('Vadim Anokhin')}
          </span>
        </footer>
      </div>
      <div className="window-status showcase-status">
        <span>{t('Done')}</span>
        <span>
          <Icon name="computer" size={16} />
          anokhinvadim.ru
        </span>
      </div>
    </>
  )
}
