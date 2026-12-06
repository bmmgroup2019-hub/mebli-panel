/**
 * Бланки прийому замовлення за типом виробу (рішення користувача 2026-12-06): кухня, шафа-купе, інші меблі.
 * Склад рядків погоджено на макетах; поки задано тут, у коді (редагування адміністратором — потім).
 * Спільні частини (замовник, вартість, примітки, умови монтажу, підписи) — у самому бланку (OrderBlank.tsx).
 */
import type { OrderDetails, ProductKind, Project } from "./model";

/**
 * Рядок бланка. Без options — вільний текст. З options — квадратики варіантів (можна кілька, single — лише один);
 * other — ще й «інше» з власним текстом.
 */
export type BlankField = { key: string; label: string; hint?: string; options?: string[]; single?: boolean; other?: boolean };
export type BlankSection = { title: string; fields: BlankField[] };

export const KIND_LABELS: Record<ProductKind, string> = { kitchen: "Кухня", wardrobe: "Шафа-купе", other: "Інші меблі" };
export const KINDS = Object.keys(KIND_LABELS) as ProductKind[];

/** Назва бланка в шапці. */
export const BLANK_TITLES: Record<ProductKind, string> = {
  kitchen: "Бланк замовлення кухні",
  wardrobe: "Бланк замовлення шафи-купе",
  other: "Бланк замовлення меблів",
};

const HARDWARE: BlankSection = {
  title: "Фурнітура",
  fields: [
    { key: "hinges", label: "Завіси", hint: "бренд, з дотягом / без" },
    { key: "drawers", label: "Висувні шухляди", hint: "бренд, тип, кількість" },
    { key: "lifts", label: "Підйомні механізми" },
    { key: "handles", label: "Ручки", hint: "артикул, колір, міжцентрова" },
    { key: "extra", label: "Додатково", hint: "сушка, карго тощо" },
  ],
};

const LIGHT: BlankSection = {
  title: "Підсвітка",
  fields: [
    { key: "lightColor", label: "Колір світла", options: ["тепле 3000 K", "нейтральне 4000 K", "холодне 6000 K"] },
    { key: "lightSwitch", label: "Як вмикати", options: ["вимикач", "сенсор", "датчик руху"], other: true },
    { key: "profileType", label: "Профіль — тип", options: ["накладний", "врізний", "кутовий"], other: true },
    { key: "profileColor", label: "Профіль — колір", options: ["алюміній", "чорний", "білий"], other: true },
  ],
};

const SIZE: BlankField = { key: "size", label: "Габарити, мм", hint: "ширина × висота × глибина" };
const CORPUS: BlankField = { key: "corpus", label: "Корпус", hint: "матеріал, декор, кромка" };

/** Розділи 1–3 кожного бланка; далі в усіх однаково: 4 вартість, 5 примітки, 6 підготовка до монтажу. */
export const BLANK_SECTIONS: Record<ProductKind, BlankSection[]> = {
  kitchen: [
    {
      title: "Матеріали та кольори",
      fields: [
        CORPUS,
        { key: "facadeLow", label: "Фасади нижні", hint: "матеріал, фрезерування, колір" },
        { key: "facadeHigh", label: "Фасади верхні", hint: "матеріал, фрезерування, колір" },
        { key: "worktop", label: "Стільниця", hint: "артикул, товщина, стик" },
        { key: "wallPanel", label: "Стінова панель / плінтус" },
      ],
    },
    HARDWARE,
    LIGHT,
  ],
  wardrobe: [
    {
      title: "Конструкція та корпус",
      fields: [
        { key: "wardrobeType", label: "Тип шафи", options: ["вбудована", "корпусна", "кутова"], single: true },
        SIZE,
        CORPUS,
        { key: "niche", label: "Особливості ніші", hint: "нерівні стіни, стеля, плінтус, розетки" },
      ],
    },
    {
      title: "Двері-купе",
      fields: [
        { key: "doorsCount", label: "Кількість дверей" },
        { key: "doorSystem", label: "Система профілю", hint: "виробник, серія" },
        { key: "doorProfileColor", label: "Колір профілю", options: ["срібло", "чорний", "золото", "білий"], other: true },
        { key: "doorFill", label: "Заповнення полотен", hint: "декор, колір — у рядку нижче", options: ["ДСП", "дзеркало", "скло", "фотодрук", "комбіноване"] },
        { key: "doorDecor", label: "Декор / колір заповнення" },
        { key: "doorSplit", label: "Поділ полотен", hint: "вставки, розкладка — на ескізі" },
        { key: "softClose", label: "Доводчики дверей", options: ["так", "ні"], single: true },
      ],
    },
    LIGHT,
  ],
  other: [
    {
      title: "Розміри та матеріали",
      fields: [
        SIZE,
        CORPUS,
        { key: "facade", label: "Фасади", hint: "матеріал, фрезерування, колір" },
        { key: "top", label: "Стільниця / кришка", hint: "якщо є: матеріал, товщина" },
      ],
    },
    HARDWARE,
    LIGHT,
  ],
};

/** Тип за назвою виробу — підказка, поки менеджер не вибрав сам. */
export function guessKind(product: string): ProductKind {
  if (/кух/i.test(product)) return "kitchen";
  if (/купе/i.test(product)) return "wardrobe";
  return "other";
}

export const kindOf = (project: Pick<Project, "product" | "details">): ProductKind => project.details.kind ?? guessKind(project.product);

/** Вибрані варіанти рядка: лише ті, що є серед його варіантів (решта лишилась від інших типів чи старих списків). */
export const picksOf = (details: OrderDetails, field: BlankField) =>
  (details.picks[field.key] ?? []).filter((pick) => field.options?.includes(pick));

/** Рядок одним текстом: для журналу змін і перегляду без права змінювати. Порожньо — "". */
export function fieldText(details: OrderDetails, field: BlankField): string {
  const text = (details.values[field.key] ?? "").trim();
  if (!field.options) return text;
  const parts = picksOf(details, field);
  if (field.other && text) parts.push(text);
  return parts.join(", ");
}

const isStringRecord = (value: unknown, check: (item: unknown) => boolean) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value) && Object.values(value as object).every(check);

export const isKind = (value: unknown): value is ProductKind => value === null || (typeof value === "string" && Object.hasOwn(KIND_LABELS, value));

/** Сервер: відомості для бланка мають правильну будову (інакше бланк не намалюється). */
export function isDetails(value: unknown): value is OrderDetails {
  if (!value || typeof value !== "object") return false;
  const d = value as Record<string, unknown>;
  return (
    isKind(d.kind) &&
    typeof d.notes === "string" &&
    isStringRecord(d.values, (item) => typeof item === "string") &&
    isStringRecord(d.picks, (item) => Array.isArray(item) && item.every((pick) => typeof pick === "string"))
  );
}
