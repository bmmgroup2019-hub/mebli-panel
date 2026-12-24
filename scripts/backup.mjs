// Копія бази: усі дані одним знімком (load_data) у файл JSON. База лише читається.
// Запуск: node scripts/backup.mjs [--daily]. --daily — запуск за розкладом: чекає на мережу, про невдачу каже вікном.
// Папка — %USERPROFILE%\mebli-kopii (або MEBLI_BACKUP_DIR). Старі копії не видаляються: вони малі.
// У копії є дані замовників і зарплати: не класти в Git. Паролів у ній немає (вони в Supabase Auth).
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const daily = process.argv.includes("--daily");
const folder = process.env.MEBLI_BACKUP_DIR || join(homedir(), "mebli-kopii");
const ATTEMPTS = daily ? 6 : 1;
const PAUSE_MS = 60_000;
/** Без цих таблиць копія нічого не варта. */
const REQUIRED = ["stages", "people", "materials", "settings", "clients", "projects", "payments", "project_rows", "items", "payouts"];

const two = (n) => String(n).padStart(2, "0");
const now = () => {
  const d = new Date();
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}-${two(d.getMinutes())}-${two(d.getSeconds())}`;
};
const log = (text) => {
  console.log(text);
  appendFileSync(join(folder, "zhurnal.txt"), `${now()}  ${text}\n`);
};

async function read() {
  process.loadEnvFile(fileURLToPath(new URL("../.env.local", import.meta.url)));
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new Error("У .env.local немає SUPABASE_URL або SUPABASE_SECRET_KEY");
  const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc("load_data").abortSignal(AbortSignal.timeout(60_000));
  if (error) throw new Error(error.message);
  const missing = REQUIRED.filter((table) => !data?.[table]);
  if (missing.length) throw new Error(`У знімку немає таблиць: ${missing.join(", ")}`);
  if (!data.people.length || !data.stages.length) throw new Error("База порожня: немає людей або етапів");
  return data;
}

async function backup() {
  const data = await read();
  const file = join(folder, `mebli ${now()}.json`);
  const text = JSON.stringify(data);
  // Спершу тимчасовий файл: обірваний запис не виглядатиме як справжня копія.
  writeFileSync(`${file}.tmp`, text);
  if (readFileSync(`${file}.tmp`, "utf8") !== text) throw new Error("Файл записався з помилкою");
  renameSync(`${file}.tmp`, file);
  log(`Готово: ${file} · версія ${data.version} · замовлень ${data.projects.length}, замовників ${data.clients.length}, матеріалів ${data.materials.length} · ${Math.ceil(text.length / 1024)} тис. знаків`);
}

mkdirSync(folder, { recursive: true });
for (let attempt = 1; ; attempt++) {
  try {
    await backup();
    break;
  } catch (error) {
    log(`Не вдалося (спроба ${attempt} із ${ATTEMPTS}): ${error.message}`);
    if (attempt < ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
      continue;
    }
    if (daily) {
      const say = `(New-Object -ComObject WScript.Shell).Popup('Копію бази mebli-panel сьогодні не зроблено. Подробиці: ${folder.replaceAll("'", "''")}\\zhurnal.txt', 0, 'Копія бази', 48)`;
      spawnSync("powershell.exe", ["-NoProfile", "-EncodedCommand", Buffer.from(say, "utf16le").toString("base64")], { windowsHide: true });
    }
    process.exitCode = 1;
    break;
  }
}
