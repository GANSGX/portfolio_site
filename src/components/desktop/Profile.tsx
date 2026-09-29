import { useState } from 'react'
import { useLanguage } from '../../i18n/useLanguage'
import type { AppId } from './apps'
import { Icon } from './Icon'
import { PortfolioTabs } from './PortfolioTabs'
import { biography, experience } from './portfolioContent'

const tabs = [
  { id: 'story', label: 'About me' },
  { id: 'experience', label: 'Experience' },
]

export function Profile({ onOpen }: { onOpen: (id: AppId) => void }) {
  const { language, t } = useLanguage()
  const [tab, setTab] = useState('story')

  return (
    <>
      <div className="portfolio-shell profile-shell">
        <header className="profile-header win-inset">
          <Icon name="profile" size={64} />
          <div>
            <p className="portfolio-kicker">{t('A little about me')}</p>
            <h1>{t('Vadim Anokhin')}</h1>
            <p className="profile-role" lang="en">
              Frontend Engineer
            </p>
          </div>
          <div className="profile-experience">
            <strong>3+</strong>
            <span>{t('years in development')}</span>
          </div>
        </header>
        <PortfolioTabs
          id="profile"
          label="About me sections"
          tabs={tabs}
          selected={tab}
          onChange={setTab}
        />
        <div
          id="profile-panel"
          role="tabpanel"
          aria-labelledby={`profile-tab-${tab}`}
          tabIndex={0}
          className="portfolio-panel win-inset profile-page"
          key={tab}
        >
          {tab === 'story' ? (
            <>
              <h2>{t('It started with curiosity.')}</h2>
              <div className="profile-story">
                {biography.map((paragraph, index) => (
                  <p key={index}>{paragraph[language]}</p>
                ))}
              </div>
              <dl className="profile-facts">
                <div>
                  <dt>{t('Based in')}</dt>
                  <dd>{t('Novosibirsk, Russia')}</dd>
                </div>
                <div>
                  <dt>{t('Currently')}</dt>
                  <dd>{t('Yandex Lavka')} · AI & Search</dd>
                </div>
                <div>
                  <dt>{t('Main stack')}</dt>
                  <dd>React · Next.js · TypeScript</dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <h2>{t('What I have been working on')}</h2>
              <ol className="profile-timeline">
                {experience.map((job, index) => (
                  <li key={job.company.en}>
                    <div className="profile-job-heading">
                      <h3>{job.company[language]}</h3>
                      {index === 0 && (
                        <span className="profile-current">{t('Now')}</span>
                      )}
                    </div>
                    <p className="profile-job-period">
                      {job.period[language]} · {job.area}
                    </p>
                    <p>{job.description[language]}</p>
                    <p className="profile-job-stack" lang="en">
                      {job.stack}
                    </p>
                  </li>
                ))}
              </ol>
              <section className="profile-education">
                <Icon name="documents" size={32} />
                <div>
                  <h3>{t('Education')}</h3>
                  <p>{t('NSUEM · Applied Informatics · 2026')}</p>
                  <p>
                    {t(
                      'Web and multimedia application development. Vocational education.',
                    )}
                  </p>
                </div>
              </section>
            </>
          )}
        </div>
        <div className="portfolio-bottom-bar">
          <span>{t('Curious since childhood.')}</span>
          <button className="win-button" onClick={() => onOpen('skills')}>
            <Icon name="skills" size={16} />
            {t('Explore my skills')}
          </button>
        </div>
      </div>
      <div className="window-status portfolio-status">
        <span>{t('About me')}</span>
        <span lang="en">Frontend Engineer</span>
      </div>
    </>
  )
}
