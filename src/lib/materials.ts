// Допоміжне для довідника матеріалів: формати чисел, пошук.
import { type Material, type SpecGroup, type Subgroup } from "./model";
import { sameName } from "./util";

export const money = (value: number) =>
  `${value.toLocaleString("uk-UA", { maximumFractionDigits: 2 })} грн`;
/** Сума без копійок: «39 500 грн». */
export const wholeMoney = (value: number) => `${Math.round(value).toLocaleString("uk-UA")} грн`;
export const amount = (value: number) => value.toLocaleString("uk-UA", { maximumFractionDigits: 2 });

/**
 * Артикул, який сайт присвоює сам, коли поле порожнє: «М-0001», «М-0002»…
 * Свій артикул (наприклад, код Віяру) зберігається як є.
 */
const AUTO_ARTICLE = /^М-(\d+)$/;
export const autoArticle = (n: number) => `М-${String(n).padStart(4, "0")}`;

/** Наступний вільний автоматичний артикул: на одиницю більший за найбільший наявний. */
export function nextArticle(materials: Pick<Material, "article">[]) {
  const used = materials.map((m) => Number(AUTO_ARTICLE.exec(m.article)?.[1] ?? 0));
  return autoArticle(Math.max(0, ...used) + 1);
}

/** «рядок / рядки / рядків» за правилами української мови. */
export function rowsWord(count: number) {
  const tens = count % 100;
  const ones = count % 10;
  if (tens >= 11 && tens <= 14) return "рядків";
  if (ones === 1) return "рядок";
  if (ones >= 2 && ones <= 4) return "рядки";
  return "рядків";
}

const nameWithMaker = (m: Material) => `${m.name} (${m.maker || "без виробника"})`;

/** Чи називає рядок цей матеріал: просто назвою або назвою з виробником у дужках. */
export const isNamed = (material: Material, name: string) => sameName(material.name, name) || sameName(nameWithMaker(material), name);

/** Матеріал довідника з такою назвою, без різниці у великих літерах. */
export const findMaterial = (materials: Material[], name: string) =>
  materials.find((m) => sameName(m.name, name)) ?? materials.find((m) => isNamed(m, name));

/**
 * Назва для рядка кошторису чи специфікації. Якщо в групі є така сама назва іншого виробника —
 * з виробником у дужках: рядок пам'ятає лише назву, і без нього взялася б ціна не того матеріалу.
 */
export const materialLabel = (materials: Material[], material: Material) =>
  materials.some((m) => m.groupId === material.groupId && sameName(m.name, material.name) && !sameName(m.maker, material.maker))
    ? nameWithMaker(material)
    : material.name;

/** Текст для пошуку: усі слова мають знайтися в назві або виробнику. */
export function matches(material: Material, query: string) {
  const text = `${material.name} ${material.maker} ${material.article}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

/** Число з поля: кома теж працює; порожнє, від'ємне або не число дає null. */
export function parseNumber(value: string) {
  const number = Number(value.replace(",", ".").replace(/\s/g, ""));
  return value.trim() === "" || !Number.isFinite(number) || number < 0 ? null : number;
}

/**
 * Розбити записи групи за підгрупами в порядку групи. Без підгруп у групі — один розділ без заголовка (subgroup null).
 * Записи без підгрупи (або не з довідника) — останнім розділом «Інше». Порядок усередині розділу зберігається.
 */
export function bySubgroup<T>(group: SpecGroup, items: T[], subgroupOf: (item: T) => string | null | undefined) {
  if (group.subgroups.length === 0) return items.length ? [{ subgroup: null as Subgroup | null, items }] : [];
  const known = new Set(group.subgroups.map((s) => s.id));
  const sections: { subgroup: Subgroup | null; items: T[] }[] = group.subgroups.map((subgroup) => ({
    subgroup,
    items: items.filter((item) => subgroupOf(item) === subgroup.id),
  }));
  sections.push({ subgroup: null, items: items.filter((item) => !known.has(subgroupOf(item) ?? "")) });
  return sections.filter((section) => section.items.length > 0);
}

/** Назва розділу: підгрупа або «Інше», якщо в групі є підгрупи; null — заголовок не потрібен. */
export const sectionTitle = (group: SpecGroup, subgroup: Subgroup | null) =>
  subgroup ? subgroup.name : group.subgroups.length ? "Інше" : null;

/** Підгрупа рядка кошторису чи специфікації — з матеріалу довідника за групою й назвою. */
export function rowSubgroup(materials: Material[], row: { groupId: string; name: string }) {
  return findMaterial(materials.filter((m) => m.groupId === row.groupId), row.name)?.subgroupId ?? null;
}
