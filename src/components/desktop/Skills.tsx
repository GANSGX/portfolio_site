import { useState } from 'react'
import { useLanguage } from '../../i18n/useLanguage'
import { Icon } from './Icon'
import { PortfolioTabs } from './PortfolioTabs'
import { skillGroups } from './portfolioContent'
import type { Skill } from './portfolioContent'

function SkillIcon({ skill, size = 32 }: { skill: Skill; size?: number }) {
  return skill.logo ? (
    <img
      className="skill-logo"
      src={`/icons/tech/${skill.logo}.svg`}
      alt=""
      width={size}
      height={size}
      draggable={false}
    />
  ) : (
    <Icon name={skill.icon ?? 'programs'} size={size} />
  )
}

export function Skills() {
  const { language, t } = useLanguage()
  const [groupId, setGroupId] = useState('frontend')
  const [skillId, setSkillId] = useState('react')
  const group =
    skillGroups.find((item) => item.id === groupId) ?? skillGroups[0]
  const selected =
    group.skills.find((item) => item.id === skillId) ?? group.skills[0]
  const selectGroup = (id: string) => {
    setGroupId(id)
    setSkillId(skillGroups.find((item) => item.id === id)!.skills[0].id)
  }

  return (
    <>
      <div className="portfolio-shell skills-shell">
        <header className="skills-header">
          <Icon name="skills" size={32} />
          <div>
            <h1>{t('My toolbox')}</h1>
            <p>{t('Select a technology to see how I use it.')}</p>
          </div>
        </header>
        <PortfolioTabs
          id="skills"
          label="Skill categories"
          tabs={skillGroups}
          selected={groupId}
          onChange={selectGroup}
        />
        <div
          id="skills-panel"
          role="tabpanel"
          aria-labelledby={`skills-tab-${groupId}`}
          className="portfolio-panel skills-panel"
        >
          <div className="skills-catalog win-inset">
            <p className="skills-group-description">
              {group.description[language]}
            </p>
            <div
              className="skills-grid"
              role="group"
              aria-label={t(group.label)}
            >
              {group.skills.map((skill) => (
                <button
                  key={skill.id}
                  className="skill-item"
                  type="button"
                  aria-pressed={selected.id === skill.id}
                  aria-controls="skill-details"
                  onClick={() => setSkillId(skill.id)}
                >
                  <SkillIcon skill={skill} />
                  <span>{t(skill.name)}</span>
                </button>
              ))}
            </div>
          </div>
          <section
            className="skill-details"
            id="skill-details"
            aria-live="polite"
            aria-atomic="true"
          >
            <div className="skill-details-heading">
              <SkillIcon skill={selected} size={24} />
              <h2>{t(selected.name)}</h2>
            </div>
            <p>{selected.description[language]}</p>
            <p className="skill-tools" lang="en">
              {selected.tools}
            </p>
          </section>
        </div>
      </div>
      <div className="window-status portfolio-status">
        <span>{t('{count} technologies', { count: group.skills.length })}</span>
        <span>
          {t(group.label)} / {t(selected.name)}
        </span>
      </div>
    </>
  )
}
