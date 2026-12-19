// Этажи башни снизу вверх. cubes: логотипы на кубиках и что про них скажет Шуша, more: остальное из списка.
// Название и логотип берутся из logos.js по ключу, а если ключа там нет, сам ключ и есть название
export const FLOORS = [
  { tab: "DevOps", text: "Пишу тесты, собираю проекты и сам их выкладываю.",
    cubes: [["docker", "Docker. Кит, который возит коробки"], ["kubernetes", "Kubernetes. Я выговорил!"], ["git", "Git. Помнит вообще всё"], ["githubactions", "GitHub Actions. Само собралось, само уехало"], ["nginx", "Nginx. Читается «энджинкс», я сам в шоке"]],
    more: ["Docker Compose", "CI/CD", "vercel", "Playwright", "cypress", "vitest", "jest", "Supertest", "sentry", "vite", "webpack", "Rspack", "eslint", "prettier", "Husky"] },
  { tab: "Базы данных", text: "В первую очередь SQL: PostgreSQL и SQLite, рядом Prisma. С Redis и MongoDB тоже работаю.",
    cubes: [["sql", "SQL. SELECT печенье FROM кухня"], ["postgresql", "PostgreSQL. Тут живёт слон"], ["sqlite", "SQLite. Целая база в одном файле"], ["prisma", "Prisma. Переводит с базы на человеческий"]],
    more: ["redis", "mongodb"] },
  { tab: "Бэкенд", text: "Проектирую API на Node.js: NestJS, Express и Fastify. Обычные запросы, GraphQL и связь в реальном времени.",
    cubes: [["nodedotjs", "Node.js. JavaScript сбежал из браузера"], ["nestjs", "NestJS. Это котик! Или лев?"], ["express", "Express. Быстрый, как я с горки"], ["fastify", "Fastify. Ещё быстрее!"]],
    more: ["REST API", "graphql", "swagger", "jsonwebtokens", "socketdotio", "WebSocket", "SSE", "Node.js Streams", "rabbitmq", "sharp", "class-validator"] },
  { tab: "Фронтенд", text: "Собираю интерфейсы на React и Next.js, от вёрстки до управления состоянием.",
    cubes: [["javascript", "JavaScript. Он тут везде"], ["typescript", "TypeScript. Ругается, зато по делу"], ["react", "React. Красивый атом, да?"], ["nextdotjs", "Next.js. Следующий!"]],
    more: ["redux", "Zustand", "reactquery", "reactrouter", "mobx", "MobX-State-Tree", "reactivex", "reacthookform", "zod", "SSR", "html5", "css", "sass", "less", "tailwindcss", "cssmodules", "JSS", "antdesign", "storybook", "React PDF", "tldraw SDK"] },
  { tab: "Безопасность", text: "Увлекаюсь сетями и информационной безопасностью. Интересно, как всё устроено под капотом.",
    cubes: [["linux", "Linux. Пингвин! Почти родня"], ["kalilinux", "Kali Linux. Там дракон, не дразни"], ["wireshark", "Wireshark. Акула! Плавает в сети"]],
    more: ["gnubash", "fedora", "archlinux", "Aircrack-ng", "metasploit", "Криптография", "Криптобиблиотеки"] },
];
// Порядок вкладок: сначала то, чем занят больше всего
export const TABS = [3, 2, 1, 0, 4];
