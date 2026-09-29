import type { Language } from '../../i18n/context'

export type LocalizedText = Record<Language, string>

export const biography: LocalizedText[] = [
  {
    ru: 'С детства увлекаюсь техникой и компьютерами. Мне интересно разбираться, как всё устроено, а во фронтенде — ещё и превращать это любопытство в интерфейсы, которыми пользуются люди.',
    en: 'I have been interested in technology and computers since childhood. I enjoy figuring out how things work. Frontend development lets me turn that curiosity into interfaces that people use.',
  },
  {
    ru: 'В коммерческой разработке с 2023 года. Работал над B2B- и EdTech-платформами: от каталогов и сложных форм до чатов, расписаний и загрузки файлов. Сейчас развиваю frontend в направлении AI & Search Яндекс Лавки.',
    en: 'I have worked in commercial development since 2023, building B2B and EdTech platforms: from catalogs and complex forms to chats, scheduling and file uploads. I now work on the frontend in the AI & Search team at Yandex Lavka.',
  },
  {
    ru: 'Мне важны удобство интерфейса и код, который можно спокойно развивать дальше. Поэтому кроме продуктовых задач занимаюсь архитектурой, тестами, code review и инструментами для команды.',
    en: 'I care about usable interfaces and code that is easy to maintain. Alongside product features, I work on architecture, testing, code review and tools for the team.',
  },
]

export const experience = [
  {
    company: { ru: 'Яндекс Лавка', en: 'Yandex Lavka' },
    period: { ru: 'Август 2026 — сейчас', en: 'August 2026 — present' },
    area: 'AI & Search',
    description: {
      ru: 'Развиваю интерфейсы AI-ассистента и внутреннюю платформу frontend-разработки. Работаю над E2E- и screenshot-тестами, стабильностью CI/CD и инструментами диагностики.',
      en: 'Developing AI assistant interfaces and the internal frontend platform. Working on E2E and screenshot tests, CI/CD reliability and diagnostic tools.',
    },
    stack: 'Playwright · E2E · CI/CD · Developer tools',
  },
  {
    company: { ru: 'Spaffy', en: 'Spaffy' },
    period: {
      ru: 'Август 2025 — август 2026',
      en: 'August 2025 — August 2026',
    },
    area: 'EdTech / LMS',
    description: {
      ru: 'Разрабатывал расписание, файловую подсистему, личные и групповые чаты, голосовые сообщения. Развивал UI-библиотеку, тестирование и автоматизацию code review.',
      en: 'Built scheduling, file management, direct and group chats, and voice messages. Developed the UI library, testing setup and code review automation.',
    },
    stack: 'React · Next.js · TypeScript · TanStack Query · Socket.IO',
  },
  {
    company: { ru: 'AMF-marketing', en: 'AMF-marketing' },
    period: { ru: 'Март 2023 — июль 2025', en: 'March 2023 — July 2025' },
    area: 'B2B / Real estate',
    description: {
      ru: 'Разрабатывал frontend B2B-платформы для коммерческой недвижимости: публичный каталог, поиск и фильтры, административные интерфейсы, формы и обновления в реальном времени.',
      en: 'Built the frontend of a commercial real estate platform: a public catalog, search and filters, admin interfaces, forms and real-time updates.',
    },
    stack: 'React · Next.js · TypeScript · Zustand · REST API · SSE',
  },
] satisfies {
  company: LocalizedText
  period: LocalizedText
  area: string
  description: LocalizedText
  stack: string
}[]

export type Skill = {
  id: string
  name: string
  logo?: string
  icon?: string
  tools: string
  description: LocalizedText
}

export const skillGroups: {
  id: string
  label: string
  description: LocalizedText
  skills: Skill[]
}[] = [
  {
    id: 'frontend',
    label: 'Frontend',
    description: {
      ru: 'Основной стек: интерфейсы, компоненты и логика клиентских приложений.',
      en: 'My core stack for interfaces, components and client-side application logic.',
    },
    skills: [
      {
        id: 'javascript',
        name: 'JavaScript',
        logo: 'javascript',
        tools: 'DOM · Browser APIs · Async / await',
        description: {
          ru: 'Пишу клиентскую логику, работаю с событиями и асинхронными операциями. Использую API браузера для файлов, записи аудио и взаимодействия с сервером.',
          en: 'Writing client-side logic, event handlers and asynchronous operations. Using browser APIs for files, audio recording and server communication.',
        },
      },
      {
        id: 'typescript',
        name: 'TypeScript',
        logo: 'typescript',
        tools: 'Types · API contracts · React',
        description: {
          ru: 'Основной язык в проектах на React и Next.js. Типизирую компоненты, модели данных и взаимодействие с API, чтобы изменения было проще проверять и сопровождать.',
          en: 'My main language in React and Next.js projects. I type components, data models and API interactions to make changes easier to check and maintain.',
        },
      },
      {
        id: 'react',
        name: 'React',
        logo: 'react',
        tools: 'Components · Hooks · UI libraries',
        description: {
          ru: 'Разрабатывал интерфейсы B2B- и EdTech-платформ: таблицы, формы, расписания, чаты и файловые менеджеры. Выношу общую логику и UI в переиспользуемые компоненты.',
          en: 'Built B2B and EdTech interfaces: tables, forms, schedules, chats and file managers. I extract shared logic and UI into reusable components.',
        },
      },
      {
        id: 'nextjs',
        name: 'Next.js',
        logo: 'nextjs',
        tools: 'Routing · Metadata · SEO · JSON-LD',
        description: {
          ru: 'Разрабатывал модуль расписания LMS и публичный каталог недвижимости. Настраивал metadata, sitemap, robots.txt, canonical URL и структурированные данные.',
          en: 'Built an LMS scheduling module and a public real estate catalog. Configured metadata, sitemaps, robots.txt, canonical URLs and structured data.',
        },
      },
      {
        id: 'html',
        name: 'HTML5',
        logo: 'html5',
        tools: 'Pages · Forms · Document structure',
        description: {
          ru: 'Собираю структуру страниц, форм и интерфейсных компонентов. Работаю с разметкой в продуктовых приложениях и публичных каталогах.',
          en: 'Building the structure of pages, forms and interface components for product applications and public catalogs.',
        },
      },
      {
        id: 'css',
        name: 'CSS3 / SCSS',
        logo: 'css3',
        tools: 'CSS Modules · Layout · UI styling',
        description: {
          ru: 'Верстаю и оформляю интерфейсы. Использую CSS Modules и SCSS, поддерживаю единые стили в библиотеках компонентов и разных модулях продукта.',
          en: 'Building layouts and styling interfaces with CSS Modules and SCSS. Keeping component libraries and product modules visually consistent.',
        },
      },
    ],
  },
  {
    id: 'data',
    label: 'UI & data',
    description: {
      ru: 'Данные, формы и общие компоненты, из которых складывается продукт.',
      en: 'Data, forms and shared components that hold a product together.',
    },
    skills: [
      {
        id: 'query',
        name: 'TanStack Query',
        icon: 'drive',
        tools: 'REST API · Cache · Optimistic updates',
        description: {
          ru: 'Разделяю серверное и клиентское состояние. В Spaffy кэширование и переиспользование данных позволили сократить число запросов LMS-модулей примерно на 35%.',
          en: 'Separating server and client state. At Spaffy, caching and reusing data reduced LMS module requests by approximately 35%.',
        },
      },
      {
        id: 'state',
        name: 'Zustand / Redux Toolkit',
        icon: 'settings',
        tools: 'Client state · Zustand · Redux Toolkit',
        description: {
          ru: 'Работаю с клиентским состоянием приложения. В B2B-платформе использовал Zustand вместе с React Query для согласованной работы таблиц, форм и карточек объектов.',
          en: 'Managing client-side application state. On the B2B platform, I used Zustand alongside React Query to keep tables, forms and property cards in sync.',
        },
      },
      {
        id: 'forms',
        name: 'React Hook Form / Zod',
        icon: 'notepad',
        tools: 'Forms · Validation · Schemas',
        description: {
          ru: 'Разрабатывал формы управления заявками и объектами недвижимости. Использую React Hook Form для состояния формы и Zod для схем и валидации данных.',
          en: 'Built forms for managing requests and real estate listings. Using React Hook Form for form state and Zod for data schemas and validation.',
        },
      },
      {
        id: 'storybook',
        name: 'Storybook',
        logo: 'storybook',
        tools: 'UI Kit · CSS Modules · Ant Design',
        description: {
          ru: 'Развивал общую библиотеку компонентов для LMS. В AMF-marketing создал UI Kit из 18 переиспользуемых компонентов с представлением в Storybook.',
          en: 'Developed a shared component library for the LMS. At AMF-marketing, I built a UI Kit of 18 reusable components documented in Storybook.',
        },
      },
    ],
  },
  {
    id: 'realtime',
    label: 'Real-time',
    description: {
      ru: 'Чаты, живые обновления, файлы и аудио — без перезагрузки страницы.',
      en: 'Chats, live updates, files and audio, without reloading the page.',
    },
    skills: [
      {
        id: 'socketio',
        name: 'Socket.IO',
        logo: 'socketio',
        tools: 'Chats · Reconnection · Attachments',
        description: {
          ru: 'Перевёл real-time слой Spaffy с WebSocket API на Socket.IO. Переработал личные чаты, реализовал групповые и интегрировал файловые вложения.',
          en: 'Migrated Spaffy’s real-time layer from the WebSocket API to Socket.IO. Reworked direct chats, built group chats and integrated file attachments.',
        },
      },
      {
        id: 'events',
        name: 'WebSocket / SSE',
        icon: 'network',
        tools: 'WebSocket API · SSE · EventSource',
        description: {
          ru: 'Работал с WebSocket API в чатах и интегрировал SSE/EventSource для обновления данных B2B-платформы в реальном времени.',
          en: 'Worked with the WebSocket API in chats and integrated SSE/EventSource for live data updates in the B2B platform.',
        },
      },
      {
        id: 'files',
        name: 'File uploads',
        icon: 'folder',
        tools: 'Chunks · Retry / backoff · AbortController',
        description: {
          ru: 'Разработал загрузку файлов по частям: очередь, ограничение параллелизма, повторы, возобновление и отмена. Добавил контроль целостности и превью вложений.',
          en: 'Built chunked uploads with queuing, concurrency limits, retries, resume and cancellation. Added integrity checks and attachment previews.',
        },
      },
      {
        id: 'audio',
        name: 'Browser audio',
        icon: 'speaker',
        tools: 'Voice messages · Recording · Waveforms',
        description: {
          ru: 'Разработал голосовые сообщения для LMS: запись аудио в браузере, воспроизведение и waveform-визуализацию в интерфейсе чата.',
          en: 'Built voice messages for the LMS: browser audio recording, playback and waveform visualization in the chat interface.',
        },
      },
    ],
  },
  {
    id: 'quality',
    label: 'Quality',
    description: {
      ru: 'Проверки, которые помогают уверенно выпускать и развивать интерфейсы.',
      en: 'Checks that help ship and evolve interfaces with confidence.',
    },
    skills: [
      {
        id: 'playwright',
        name: 'Playwright',
        logo: 'playwright',
        tools: 'E2E · Screenshots · Regression',
        description: {
          ru: 'Покрываю критичные пользовательские сценарии E2E-тестами. В Яндекс Лавке развиваю регрессионные и screenshot-проверки, улучшаю их стабильность и диагностику.',
          en: 'Covering critical user journeys with E2E tests. At Yandex Lavka, I develop regression and screenshot checks and improve their reliability and diagnostics.',
        },
      },
      {
        id: 'unit',
        name: 'Vitest / Jest',
        logo: 'vitest',
        tools: 'Unit tests · Vitest · Jest',
        description: {
          ru: 'Спроектировал систему unit- и E2E-тестирования для Spaffy на Vitest и Playwright. В проектах AMF-marketing также использовал Jest.',
          en: 'Designed the unit and E2E testing setup at Spaffy with Vitest and Playwright. Also used Jest on AMF-marketing projects.',
        },
      },
      {
        id: 'testing-library',
        name: 'React Testing Library',
        icon: 'find',
        tools: 'React · Component tests',
        description: {
          ru: 'Использую React Testing Library для проверки React-компонентов и их поведения при взаимодействии с пользователем.',
          en: 'Using React Testing Library to check React components and how they behave during user interactions.',
        },
      },
      {
        id: 'sentry',
        name: 'Sentry',
        logo: 'sentry',
        tools: 'Production · Error monitoring',
        description: {
          ru: 'Интегрировал Sentry для мониторинга frontend-ошибок B2B-платформы в production.',
          en: 'Integrated Sentry to monitor frontend errors in production on the B2B platform.',
        },
      },
    ],
  },
  {
    id: 'workflow',
    label: 'Workflow',
    description: {
      ru: 'Инструменты и процессы, которые упрощают работу всей команды.',
      en: 'Tools and processes that make the team’s day-to-day work easier.',
    },
    skills: [
      {
        id: 'git',
        name: 'Git / Code review',
        logo: 'git',
        tools: 'Merge requests · Review automation',
        description: {
          ru: 'Провожу code review. В Spaffy автоматизировал назначение ревьюеров, распределение merge request и напоминания — время прохождения ревью сократилось на 45%.',
          en: 'Reviewing code. At Spaffy, I automated reviewer assignment, merge request distribution and reminders, reducing review turnaround time by 45%.',
        },
      },
      {
        id: 'ci',
        name: 'CI/CD',
        icon: 'computer',
        tools: 'Husky · ESLint · Prettier · Test pipelines',
        description: {
          ru: 'Оптимизировал CI и pre-push-проверки: перенос лёгких задач на локальный запуск снизил ежедневные расходы CI Spaffy на 60%. Сейчас работаю над стабильностью автотестов в Лавке.',
          en: 'Optimized CI and pre-push checks. Moving lightweight tasks to local runs reduced Spaffy’s daily CI costs by 60%. Now working on test reliability at Lavka.',
        },
      },
      {
        id: 'architecture',
        name: 'Architecture',
        icon: 'programs',
        tools: 'FSD · Refactoring · API contracts',
        description: {
          ru: 'Развиваю архитектуру клиентских приложений и отдельных модулей. Участвую в декомпозиции задач и согласовании frontend/backend-контрактов.',
          en: 'Developing the architecture of client applications and individual modules. Helping break down tasks and align frontend/backend contracts.',
        },
      },
      {
        id: 'vite',
        name: 'Vite',
        logo: 'vitejs',
        tools: 'Development · Build · Tooling',
        description: {
          ru: 'Использую Vite для локальной разработки и сборки frontend-приложений. Этот сайт тоже работает на React, TypeScript и Vite.',
          en: 'Using Vite for local development and frontend builds. This website also runs on React, TypeScript and Vite.',
        },
      },
    ],
  },
]
