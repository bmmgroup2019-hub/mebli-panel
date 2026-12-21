# Tech context

## Стек
- Next.js 16 (App Router, TypeScript, `src/`), React 19, Tailwind 4. Ця версія Next.js відрізняється від старіших: перед кодом дивись `node_modules/next/dist/docs/`.
- Пакети Supabase встановлено, у сайті поки не використовуються (PGlite прибрано 2026-11-14; для перевірки схеми його ставлять у тимчасову папку, не в проект).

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
- `src/lib/rules.ts` — чисті правила: статуси етапів, хто що бачить і змінює (`projectAccess`, `specAccess`, `canRefuse`, `blockedReason`…). Згодом спільні для браузера й сервера.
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
- Сховище тримає дані в пам'яті: після ручної зміни localStorage (наприклад, `sessionId` для входу іншою роллю) перезавантажити сторінку, інакше наступний запис затре зміну.
- Скрипт, що перезавантажує або змінює `location`, обривається: перезавантаження — окремим викликом, перевірка — наступним. Без перезавантаження між сторінками — `window.next.router.push(path)`.
- Next 16 тримає попередню сторінку прихованою в DOM: шукати лише у видимому `main` (`[...document.querySelectorAll('main')].find(m => m.checkVisibility())`).

## Git (з 2026-11-09)
- Репозиторій у `E:\DB`, гілка `main`, автор комітів (лише в цьому репозиторії): bmmgroup2019 / bmmgroup2019@gmail.com. Перший коміт — «Прототип панелі виробництва меблів».
- `.gitignore`: без `node_modules`, `.next`, `.env*` (крім `.env.example`), `*.tsbuildinfo`. У репозиторії `memory-bank` і `.claude/skills` — переїжджають на інший ПК.
- Віддалений: приватний https://github.com/bmmgroup2019-hub/mebli-panel (`origin`, `main` відстежує `origin/main`), вхід через Git Credential Manager уже збережено на цьому ПК. Мета — працювати з двох ПК: перед роботою `git pull`, після — коміт і `git push`. Комітити й пушити лише на прохання користувача.

## Ноутбук — репозиторій у `D:\DB` (з 2026-11-10; у старих записах «другий ПК»)
- Як називати комп'ютери (рішення користувача 2026-12-06): цей — **ноутбук**, інший — **інший ПК** (у записах до 2026-12-06 — «перший ПК», `E:\DB`). Папку не перейменовуємо: за назвою папки їх не розрізнити — на ноутбуці теж `D:\DB`, і записи вже плутали.
- Репозиторій у `D:\DB` (клон з GitHub). Git 2.56 і Node.js 26.13 LTS поставлено через winget; winget тут падає на джерелі msstore, тому з `--source winget`.
- Автора комітів задано лише в цьому репозиторії, як на першому ПК. `git` у PATH може не бути — викликати `C:\Program Files\Git\cmd\git.exe`.
- Node.js фактично поставлено 2026-11-11 (до того його не було); після зміни пакетів у `package.json` — `npm.cmd ci`. Вхід у GitHub (Git Credential Manager) тут збережено 2026-11-11.
- Python тут не встановлено (лише заглушка Microsoft Store), тому пошуковий скрипт скіла ui-ux-pro-max на цьому ПК не працює: читати CSV напряму або поставити Python 3.12, як на першому ПК.

## Supabase (з 2026-11-27)
- Тестовий проект «mebli-panel-test» (id `ldpvkohryplutuenirhe`, Лондон, безкоштовний): схему виконано, даних немає. Подробиці — `activeContext.md`.
- У застосунку Claude підключено конектор Supabase (його інструменти `mcp__…__execute_sql`, `apply_migration`, `list_tables`, `get_advisors`): міграції й перевірки бази роблю сам. Працювати лише з цим проектом; створювати, зупиняти, видаляти проекти й платні дії — тільки з дозволу користувача.
- З 2026-11-28 сайт працює з базою (крок 1, подробиці — `activeContext.md`): `src/lib/db-map.ts`, `src/lib/server/db.ts`, `src/app/api/data`, `src/app/api/login`. Ключі сайту — у `.env.local` (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`); секретний вписує користувач, не в чат. Без ключів сайт показує червону смугу «Немає зв'язку з базою».
- Supabase забороняє `update`/`delete` без `where` у функціях, викликаних через API.

## Render (крок 5 підключення бази, підготовлено 2026-11-28)
- Код готовий: `engines.node >=22` у `package.json`; підказка з паролями прикладів на формі входу — лише не в production; cookie входу в production — `secure` (https). `npm run build` і `next start` локально перевірено: вхід тримається після перезавантаження.
- Налаштування сервісу (вписує користувач у Render): Web Service з GitHub `bmmgroup2019-hub/mebli-panel`, гілка `main`, регіон Frankfurt, Build `npm ci && npm run build`, Start `npm run start`, Free. Змінні середовища: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (з `.env.local`) і `TZ=Europe/Kyiv`. Секретні ключі вписує сам користувач.
- **Сайт онлайн з 2026-11-28: https://mebli-panel.onrender.com/** (тестова база). Перевірено без входу: головна 200, `/api/data` без входу — `data: null`, `/api/version` і `/api/action` без входу — 401; форма входу без підказки паролів.
- Після входу користувача (у панелі браузера) перевірено онлайн: дані з бази, cookie не видно сторінці, зміна зберігається в базі, чужа зміна доходить сама (видно на «Проблемах»).
- Render збирає сайт сам після кожного push у `main` (зазвичай; якщо ні — Manual Deploy).
- Поля, що зберігаються при виході з них (`defaultValue` + onBlur), мають `key` зі значенням: інакше після чужої зміни показували старе й могли записати його назад (знайдено онлайн 2026-11-28, виправлено в 15 полях; ще 6 мали такий key раніше). Нове таке поле — теж із `key={String(значення)}`.
- Паролі на онлайн-сайті я не вписую (не локальний і не позначений як тестовий хост): входить користувач сам, у панелі браузера застосунку чи на телефоні.

## Не налаштовано
Сервіс Render (див. вище).
- 2026-11-14 користувач попросив розмістити прототип на безкоштовному Render (Web Service з GitHub `main`): Build `npm ci && npm run build`, Start `npm run start` (Next сам бере `PORT`). `npm run build` локально проходить. Дані поки в localStorage кожного браузера — онлайн це лише показ, спільних даних немає до бази. Безкоштовний Render засинає після ~15 хв без відвідувань, перше відкриття ~1 хв.
- **Перевіряти зміни, не чіпаючи справжніх замовлень** (з 2026-12-18 у тестовій базі працюють люди): логіку — `runAction` на прикладах у пам'яті (`node` з `registerHooks`, що додає `.ts` до імпортів); сторінку — у браузері підмінити `fetch` для `/api/*` на тимчасовий локальний сервер із прикладами (`seed`).
