# Portfolio — Windows 95 desktop

Портфолио Вадима Анохина в виде рабочего стола Windows 95 на React 19, TypeScript и Vite 8.

## Запуск

Node.js 24, версия зафиксирована в `.node-version`.

```sh
npm ci --registry=https://registry.npmjs.org
npm run dev
```

Открыть `http://127.0.0.1:5173/`.

## Последовательность

1. Сразу показывается чёрный экран с белой рамкой: `Welcome to my portfolio.`, `Press any key or click to begin` и кнопка `START`. До действия пользователя терминал и звук не запускаются.
2. Клавиша или клик в любом месте экрана запускают запись включения ПК. Первые 2 секунды виден только курсор; затем появляется BIOS/DOS. Вывод команд замедлен в 1,35 раза, весь этап от старта звука до CRT длится около 18,3 секунды. Команды идут непрерывным журналом с автоматической прокруткой.
3. После терминала автоматически включается CRT со звуком мерцающей лампы. Анимация длится 3,8 секунды, звук лампы — 2 секунды. Его затухание начинается через 0,8 секунды, до раскрытия рабочего стола. Запись ПК останавливается до запуска лампы. При `prefers-reduced-motion` рабочий стол появляется без движения.
4. Рабочий стол Windows 95 с оригинальными обоями Bliss из Windows XP, классическими значками, панелью задач, «Пуском», часами и громкостью. Фотография отображается без пикселизации. Старые параметры `?boot=...` удаляются из адреса. [Источник обоев](public/wallpapers/README.md).

Загрузка декоративная: команды отображаются, но не выполняются на компьютере пользователя. Сроки задаются в `src/config/bootSequence.ts`.

## Звук

Для загрузки используются две локальные записи. `public/audio/pc-startup.mp3` — предоставленный пользователем MP3 без изменений (около 53 секунд). При загрузке звучат первые 18,335 секунды с затуханием за последние 400 мс. `public/audio/monitor-flicker.wav` — запись мерцающей люминесцентной лампы, обрезанная до 2 секунд с ранним затуханием от 0,8 секунды. Синтезированные эффекты больше не используются, сохранённый старый выбор не влияет на звук. На `/sound-check.html` доступны текущие записи для прослушивания. [Источники и обработка](public/audio/README.md).

Оба файла предзагружаются на начальном экране. `AudioContext.resume()` вызывается непосредственно по клику/клавише; после готовности записи звук ПК и общий таймер запуска стартуют в одном кадре; вывод BIOS начинается через 2 секунды. `Tab` оставлен для навигации по фокусу; сочетания с модификаторами не запускают вход. Если файл не загрузился или Web Audio недоступен, соответствующий этап проходит без звука. Системное выключение звука и сохранённая громкость сайта сохраняют приоритет. Перезапуск и выключение останавливают текущую запись.

Громкость и выключение звука доступны через значок динамика в панели задач. При каждом новом заходе общий звук включён; выключение действует только до обновления страницы. Ненулевая громкость и отдельные настройки офиса/клавиш сохраняются локально. Повторить загрузку: «Пуск» → `Shut Down...` → `Restart the computer?` → `Yes`.

## Рабочий стол

- Двойной клик мышью или один тап на планшете открывает значок. `Enter` открывает значок с клавиатуры.
- Окна можно перемещать за заголовок, сворачивать, разворачивать и закрывать. Кнопки панели задач переключают окна.
- В «Пуске» работают подменю, Блокнот, MS-DOS Prompt, поиск значков, настройки цвета рабочего стола, справка и Run. В Run доступны `notepad`, `explorer`, `command`, `cmd`, `winver`, `control`, `showcase`.
- Блокнот позволяет вводить текст и сохранить его как `Untitled.txt`. Состояние окон и текст не сохраняются после обновления страницы или перезапуска прототипа.
- Выключение показывает классический экран `It's now safe to turn off your computer`; `Start again` включает прототип заново.
- Во время терминальной загрузки `R` перезапускает последовательность. `Ctrl+Alt+R` работает на любом экране. Обычная буква `R` в Блокноте вводит текст.

Основная вёрстка рассчитана на компьютер и планшет. My Showcase открывается при запуске. Отдельные окна «Обо мне» и «Навыки» содержат биографию, опыт работы, образование и 22 пункта с примерами применения технологий. Содержимое остальных виртуальных папок пока демонстрационное.

## Разработка

```sh
npm run build
npm run lint
npm run format:check
```

- `src/App.tsx` — переключение загрузки, CRT, рабочего стола и выключения.
- `src/components/BiosBoot.tsx` — единый терминальный экран.
- `src/components/BootEntry.tsx` — начальный экран START перед запуском терминала.
- `src/components/CrtTransition.tsx`, `src/crt.css` — включение монитора.
- `src/hooks/useStartupSound.ts` — общий AudioContext, предзагрузка, смена звука по этапам и настройки.
- `src/audio/DesktopAudio.ts` — записанные щелчки и клавиши, офисная петля и её жизненный цикл.
- `src/components/desktop/` — рабочий стол, меню, окна и демонстрационные приложения.
- `src/desktop.css` — пиксельные шрифты и классическое оформление.

## Ресурсы

- IBM VGA: [The Ultimate Oldschool PC Font Pack](https://int10h.org/oldschool-pc-fonts/), VileR, CC BY-SA 4.0. Используется версия WebPlus с кириллицей. Лицензия: `public/fonts/LICENSE.TXT`. Шрифт не изменялся.
- Пиксельный MS Sans Serif из [98.css](https://github.com/jdan/98.css), Jordan Scales, MIT. Используются только шрифты; стили интерфейса написаны в проекте. Лицензия: `public/fonts/98CSS-LICENSE.TXT`.
- ICO из коллекции [win95-winxp_icons](https://github.com/trapd00r/win95-winxp_icons), исходные файлы без изменений. Это классические ресурсы Microsoft, а не собственные изображения проекта.
- Визуальный ориентир: [рабочий стол Windows 95 в GUIdebook](https://guidebookgallery.org/screenshots/win95/).

Все ресурсы сайта загружаются с самого сайта. Windows, Microsoft и Award упоминаются как часть визуальной реконструкции. Проект не является эмулятором ОС.

## Публикация

GitHub Actions проверяет форматирование, запускает линтер и собирает проект при обновлении `main`, затем публикует `dist` через GitHub Pages.
Существующий домен `anokhinvadim.ru` задан в `public/CNAME`. Vite копирует его и `public/.nojekyll` в результат сборки.
Пути к ресурсам рассчитаны на этот домен в корне сайта.

Старый лендинг заменён текущим проектом. Его код остаётся доступен в истории Git.

## My Showcase and desktop audio

The desktop opens **Vadim Anokhin — Portfolio** automatically. Its **My Showcase**
shortcut uses a custom pixel-style V browser icon. The window supports the same
move, minimize, maximize, close and reopen behavior as other applications. The
page introduces Vadim as a Frontend Engineer, links to Notepad and desktop help,
and includes source credits for the new desktop recordings.

Mouse presses and physical keyboard presses play short recorded foley only in
the desktop phase. A quiet office ambience loop starts after the CRT reveal.
Open the speaker in the system tray to adjust master volume, mute everything,
toggle mouse/keyboard sounds, or adjust/disable office ambience separately.
Volume, foley and ambience preferences survive reloads; master mute is session-only. Hidden tabs, shutdown and restart stop desktop
audio; the approved PC/monitor startup recordings and timing remain unchanged.

## Language and entry preferences

Russian is the default language. The initial black START panel contains one aligned control row: a single bordered **[globe | RU | EN]** control
on the left, with internal dividers and the active language highlighted, **START** in the center, and a pixel speaker
with **ON / OFF** on the right. They work with mouse, touch and keyboard. Interacting with these
settings resumes the shared AudioContext silently, without starting the boot
sequence. The first PC recording plays only after starting, and SOUND OFF mutes
the entire experience, including startup and ambience, for the current visit.
Each fresh page load starts with SOUND ON. A saved zero master volume resets
to the default level so the ON indicator is accurate. The language and other
sound preferences persist across reloads.

The desktop, Showcase, menus, dialogs and entry copy switch together without
reloading the desktop or losing open windows. BIOS commands retain their
original English text. The RU / EN indicator in the taskbar changes language
from inside the OS. Language is stored as `win95.language`.

Showcase displays `https://anokhinvadim.ru/` in its selectable address field.
It remains the local portfolio page; the field does not navigate away. A compact
office ambience checkbox is visible in its header. It shares the same setting
as the system-tray mixer. All other sound controls remain in that mixer.

## About me and skills

Two separate desktop applications are available from their pixel shortcuts,
Showcase buttons and Start → Programs. About me has a personal introduction and
an Experience tab with Yandex Lavka, Spaffy, AMF-marketing and education.
Skills has five keyboard-accessible category tabs and 22 selectable entries;
each entry explains a practical use rather than assigning a proficiency score.
Both windows follow the shared RU/EN language setting. Frontend Engineer stays
in English in both languages.

Biographical and professional content is based on the resume supplied on
20 September 2026 and the owner's stated childhood interest in technology.
The PDF itself is not served by the application. Edit bilingual content in
`src/components/desktop/portfolioContent.ts` and UI labels in `src/i18n/russian.ts`.

Technology SVGs in `public/icons/tech` come from
[Devicon](https://github.com/devicons/devicon), retrieved 20 September 2026,
under its MIT license (included in that directory). Brand marks identify the
technologies. The profile and toolbox pixel icons are custom SVGs.
