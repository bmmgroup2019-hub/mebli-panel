# Tech context

## Стек
- Next.js 16 (App Router, TypeScript, `src/`), React 19, Tailwind 4. Ця версія Next.js відрізняється від старіших: перед кодом дивись `node_modules/next/dist/docs/`.
- База — Supabase, хостинг — Render. PGlite для перевірки схеми ставити в тимчасову папку, не в проект.

## Запуск
`npm.cmd run dev` → http://localhost:3000. У застосунку Claude: конфігурація `panel` у `.claude/launch.json`. Якщо сервер уже запущено з іншої сесії (друга копія падає з «Another next dev server is already running»), відкривати `preview_start` з `url` http://localhost:3000.

Перевірка: `npx.cmd tsc --noEmit` і `npm.cmd run lint`.

## Середовище ПК (Windows 11)
- Node.js, Git і Python 3.12 встановлено (Python з 2026-11-21: `%LOCALAPPDATA%/Programs/Python/Python312/python.exe`; у PATH першою стоїть заглушка Store, тож викликати повним шляхом). Docker немає.
- Новий шелл PowerShell може не бачити PATH, тому на початку команди: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.
- Викликати `npm.cmd` і `npx.cmd`: `npm.ps1` може блокувати політика виконання.
- Bash-heredoc з апострофами й зворотними лапками ламається: великі заміни писати JS-скриптом (інструментом Write у тимчасовий файл) і запускати `node`.

## Будова коду (з 2026-11-26)
- `src/lib/model.ts` — типи даних і довідкові константи (`projectLabel`, `DETAIL_FIELDS`); без сховища й без вигаданих даних.
- `src/lib/rules.ts` — чисті правила: статуси етапів, хто що бачить і змінює (`projectAccess`, `specAccess`, `canRefuse`, `blockedReason`…), спільні для браузера й сервера.
- `src/lib/actions.ts` — дії, що змінюють дані (виконуються і в браузері, і на сервері); `src/lib/permissions.ts` — хто може виконати кожну дію. Нова дія: `action("назва", …)` і правило в `GUARDS`, інакше сервер її відхилить.
- `src/lib/week-store.ts` — дані в браузері з `/api/data`, відправлення дій на `/api/action`, хуки (`useWeekData`, `useCurrentUser`…), вхід і вихід.
- Сервер: `src/lib/server/` (`db.ts` — база, `session.ts` — cookie входу, `perform.ts` — виконання дії), маршрути `src/app/api/` (data, action, login, logout).
- `src/lib/seed.ts` — заповнення прикладами; `src/lib/mock-projects.ts` — лише вигадані дані.
- `src/lib/prices.ts` (фіксація цін), `salary.ts` (вартість і зарплата), `dates.ts` (`formatDate` «ДД.ММ.РРРР», `formatDayMonth` «ДД.ММ»), `materials.ts` (`money`, `wholeMoney`, `amount`, `parseNumber`), `util.ts` (`newId`, `sameName`), `phone.ts`.
- `src/components/ui.tsx` — спільні стилі (`field`, `button`, `primaryButton`) і вікно `Modal`; нові поля, кнопки й вікна брати звідти, не копіювати класи.

## Особливості коду
- Лінтер із React Compiler: ручний `useMemo` дає помилку `preserve-manual-memoization`, дрібні обчислення писати без нього.
- Кожна сторінка має `export const instant = false`: вхід перевіряється в браузері, а сторінка з `params` без цього дає помилку про prerender.
- Апостроф у тексті JSX писати як `&apos;`.
- Вікна — нативний `<dialog>` з `showModal()` у ref (`MaterialDialog.tsx`).
- Якщо `tsc` скаржиться на `.next/types/validator.ts` (стара або прибрана сторінка), допомагає `npx.cmd next typegen`.
- Після нового експорту в наявному клієнтському файлі сервер розробки може віддавати «Element type is invalid … got undefined». Допомагає перезапуск сервера або винесення в новий файл.

## Перевірка в браузері
- Панель у фоні може не робити скриншоти й не передавати фокус: перевіряти через JS. Поле з onBlur зберігати так: задати value через сеттер, потім `dispatchEvent(new FocusEvent("focusout", { bubbles: true }))`.
- **Перевіряти зміни, не чіпаючи справжніх замовлень** (з 2026-12-18 у тестовій базі працюють люди): логіку — `runAction` на прикладах у пам'яті (`node` з `registerHooks`, що додає `.ts` до імпортів); сторінку — у браузері підмінити `fetch` для `/api/*` на тимчасовий локальний сервер із прикладами (`seed`). Кнопка входу з підміненим `/api/login` дає `personId`, далі `/api/data` — приклади; `/api/action` має повертати `me`.
- Скрипт, що перезавантажує або змінює `location`, обривається: перезавантаження — окремим викликом, перевірка — наступним. Без перезавантаження між сторінками — `window.next.router.push(path)`.
- Next 16 тримає попередню сторінку прихованою в DOM: шукати лише у видимому `main` (`[...document.querySelectorAll('main')].find(m => m.checkVisibility())`).

## Git (з 2026-11-09)
- Репозиторій у `E:\DB`, гілка `main`, автор комітів (лише в цьому репозиторії): bmmgroup2019 / bmmgroup2019@gmail.com. Перший коміт — «Прототип панелі виробництва меблів».
- `.gitignore`: без `node_modules`, `.next`, `.env*` (крім `.env.example`), `*.tsbuildinfo`. У репозиторії `memory-bank` і `.claude/skills` — переїжджають на інший ПК.
- Скіл `supabase` у `.claude/skills/` (2026-12-19, з офіційного GitHub supabase/agent-skills, версія 0.1.2; лише текст): читати перед роботою з базою. Його пораду пробувати зміни схеми одразу в базі не виконувати: там справжні замовлення, тож спершу «так» користувача й копія даних.
- Віддалений: приватний https://github.com/bmmgroup2019-hub/mebli-panel (`origin`, `main` відстежує `origin/main`), вхід через Git Credential Manager уже збережено на цьому ПК. Мета — працювати з двох ПК: перед роботою `git pull`, після — коміт і `git push`. Комітити й пушити лише на прохання користувача.

## Ноутбук — репозиторій у `D:\DB` (з 2026-11-10; у старих записах «другий ПК»)
- Як називати комп'ютери (рішення користувача 2026-12-06): цей — **ноутбук**, інший — **інший ПК** (у записах до 2026-12-06 — «перший ПК», `E:\DB`). Папку не перейменовуємо: за назвою папки їх не розрізнити — на ноутбуці теж `D:\DB`, і записи вже плутали.
- Репозиторій у `D:\DB` (клон з GitHub). Git 2.56 і Node.js 26.13 LTS поставлено через winget; winget тут падає на джерелі msstore, тому з `--source winget`.
- Автора комітів задано лише в цьому репозиторії, як на першому ПК. `git` у PATH може не бути — викликати `C:\Program Files\Git\cmd\git.exe`.
- Після зміни пакетів у `package.json` — `npm.cmd ci`. Вхід у GitHub (Git Credential Manager) тут збережено 2026-11-11.
- Python тут не встановлено (лише заглушка Microsoft Store), тому пошуковий скрипт скіла ui-ux-pro-max на цьому ПК не працює: читати CSV напряму або поставити Python 3.12, як на першому ПК.

## База Supabase
- Тестовий проект «mebli-panel-test»: id `ldpvkohryplutuenirhe`, https://ldpvkohryplutuenirhe.supabase.co, Лондон (eu-west-2), безкоштовний (без резервних копій, «засинає»). Справжні замовлення тижня роботи — тут.
- Через конектор Supabase у застосунку Claude міграції й перевірки роблю сам. Працювати лише з цим проектом; створювати, зупиняти, видаляти проекти й платні дії — тільки з дозволу користувача.
- **Схема** — `supabase/migrations/20261125000000_schema.sql`; пізніші міграції (`apply_changes_where`, `people_sessions_from`, `applied_actions`, `material_subgroups`) дописано в той самий файл. RLS на всіх таблицях без правил: доступ лише сервера сайту. Зміна формату даних = міграція + `db-map.ts`.
- Читання — `load_data()` одним знімком, запис — `apply_changes(версія, зміни)` однією транзакцією; чужа зміна → null, сервер перечитує (до 5 спроб). **Правити дані напряму теж лише через `apply_changes`**, прочитавши `app_version`: тоді відкриті сторінки оновляться.
- Supabase забороняє `update`/`delete` без `where` у функціях, викликаних через API.
- Ключі — `.env.local` (не в Git) і Render: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`; секретний вписує користувач, не в чат. Після зміни — перезапустити сервер розробки. Без ключів — червона смуга «Немає зв'язку з базою».

## Сервер сайту
- **Рішення користувача 2026-11-25:** права перевіряє сервер сайту, не правила RLS; браузер напряму в базу не ходить.
- **Дії** (`actions.ts`) виконуються двічі: у браузері одразу й на сервері (`perform.ts`: свіжі дані → права → дія → різниця → база). Id однакові (`recordIds`/`replayIds` в `util.ts`), чужий або зайнятий id сервер відхиляє. Дія без правила в `GUARDS` не виконується; `updateProject` приймає лише дозволені поля.
- **Хто що отримує** (`visibility.ts`; рішення користувача 2026-11-28 «ціни залишаємо, приховати лиш дохід і зарплати інших»): адміністратор — усе; менеджер — без чужих виплат і логінів; працівник і закупівельник — ще й без вартості для клієнта, оплат і журналу змін, ставки лише своїх етапів.
- **Вхід:** пароль — у Supabase Auth (технічна пошта `<id>@people.mebli-panel.app`, до пароля приставка `lm-pw:`). Сесія — підписане cookie `mebli-session` на пів року (`session.ts`); новий пароль завершує всі входи людини (`people.sessions_from`), заміна секретного ключа — входи всіх.
- **Оновлення:** кожні 10 с браузер питає `/api/version`. Без зв'язку або на 502/503/504 зміни чекають у черзі (`outbox`) й повторюються; `requestId` і таблиця `applied_actions` захищають від повтору.
- PowerShell 5.1: скрипт із кирилицею зберігати з BOM; на 403 з великою відповіддю `Invoke-WebRequest` пише «connection closed» — код дивитись у `preview_logs`.

## Render (сайт онлайн з 2026-11-28)
- `engines.node >=22` у `package.json`; підказка з паролями прикладів на формі входу — лише не в production; cookie входу в production — `secure` (https).
- Налаштування сервісу: Web Service з GitHub `bmmgroup2019-hub/mebli-panel`, гілка `main`, регіон Frankfurt, Build `npm ci && npm run build`, Start `npm run start`, Free. Змінні середовища: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (з `.env.local`) і `TZ=Europe/Kyiv`. Секретні ключі вписує сам користувач.
- **Сайт онлайн з 2026-11-28: https://mebli-panel.onrender.com/** (тестова база). Без відвідувань ~15 хв засинає, перше відкриття 20–60 с.
- Render збирає сайт сам після кожного push у `main` (зазвичай; якщо ні — Manual Deploy).
- Поля, що зберігаються при виході з них (`defaultValue` + onBlur), мають `key` зі значенням: інакше після чужої зміни показували старе й могли записати його назад (знайдено онлайн 2026-11-28, виправлено в 15 полях; ще 6 мали такий key раніше). Нове таке поле — теж із `key={String(значення)}`.
- Паролі на онлайн-сайті я не вписую (не локальний і не позначений як тестовий хост): входить користувач сам, у панелі браузера застосунку чи на телефоні.
