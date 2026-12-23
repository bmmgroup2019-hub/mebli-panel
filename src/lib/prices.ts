// Зафіксовані ціни проекту (рішення користувача 2026-11-24): сума вже складеного кошторису не змінюється,
// навіть якщо авансу ще немає — її могли погодити із замовником. Матеріал фіксується, коли його додали в кошторис;
// ставки зарплати, націнка й заноска — коли в кошторисі з'явився перший запис.
import { todayIso, formatDate } from "./dates";
import { type Material, type PriceSnapshot, type Project, type SpecRow, type WeekData } from "./model";
import { isNamed } from "./materials";
import { estimateLocked } from "./rules";
import { sameName as same } from "./util";

type PriceData = Pick<WeekData, "materials" | "works" | "stages" | "pricing">;

const matches = (row: Pick<SpecRow, "groupId" | "name">) => (m: Material) => m.groupId === row.groupId && isNamed(m, row.name);

/** Той самий матеріал у знімку й довіднику. Однакова назва іншого виробника — інший матеріал. */
const sameMaterial = (a: Material, b: Material) =>
  a.groupId === b.groupId && same(a.name, b.name) && (a.id === b.id || same(a.maker, b.maker));

/**
 * Додає до знімка матеріали рядків кошторису, яких у ньому ще немає (і їхні роботи), за ціною цього дня.
 * Ціна, якої на момент додавання не було, береться, щойно її вписали: це не зміна, а перша ціна.
 */
function withRows(data: PriceData, frozen: PriceSnapshot, rows: SpecRow[]): PriceSnapshot {
  let { materials, works } = frozen;
  const firstPrice = <T extends { id: string; price: number | null }>(list: T[], now: T[]) =>
    list.some((x) => x.price === null && (now.find((n) => n.id === x.id)?.price ?? null) !== null)
      ? list.map((x) => (x.price === null ? { ...x, price: now.find((n) => n.id === x.id)?.price ?? null } : x))
      : list;
  materials = firstPrice(materials, data.materials);
  works = firstPrice(works, data.works);
  for (const row of rows) {
    if (materials.some(matches(row))) continue;
    const material = data.materials.find(matches(row));
    if (!material) continue;
    materials = [...materials, material];
    const work = data.works.find((w) => w.id === material.workId);
    if (work && !works.some((w) => w.id === work.id)) works = [...works, work];
  }
  return materials === frozen.materials && works === frozen.works ? frozen : { ...frozen, materials, works };
}

/** Знімок цін для проекту: день фіксації, ставки всіх етапів, націнка й заноска, ціни матеріалів кошторису. */
function freezePrices(data: PriceData, project: Project): PriceSnapshot {
  // У прикладах із оплатами — день першої оплати.
  const on = [...project.payments].map((p) => p.date).sort()[0] ?? todayIso();
  const snapshot: PriceSnapshot = {
    on,
    materials: [],
    works: [],
    pay: Object.fromEntries(data.stages.map((stage) => [stage.id, stage.pay])),
    pricing: { ...data.pricing },
  };
  return withRows(data, snapshot, project.estimate);
}

/**
 * Знімок проекту після зміни: з'являється з першим записом кошторису або оплатою, зникає, коли прибрали все.
 * Після авансу знімок не доповнюється: суму вже погоджено, і новий матеріал чи ціна в довіднику її не змінюють.
 */
export function keepFrozen(data: PriceData, project: Project): PriceSnapshot | null {
  if (project.frozen && estimateLocked(project)) return project.frozen;
  if (project.payments.length === 0 && project.estimate.length === 0 && project.extras.length === 0) return null;
  return withRows(data, project.frozen ?? freezePrices(data, project), project.estimate);
}

/**
 * Знімок закритого кошторису разом із рядками, яких у ньому немає: матеріал міг з'явитися в довіднику вже після авансу,
 * тож для цього кошторису він лишається без ціни й без роботи. До авансу — знімок як є.
 */
export function closedFrozen(data: Pick<WeekData, "materials">, project: Project): PriceSnapshot | null {
  const { frozen } = project;
  if (!frozen || !estimateLocked(project)) return frozen;
  const open = project.estimate.filter((row) => !frozen.materials.some(matches(row)));
  const late = data.materials.filter((m) => open.some((row) => matches(row)(m)));
  return late.length ? { ...frozen, materials: [...frozen.materials, ...late.map((m) => ({ ...m, price: null, workId: null }))] } : frozen;
}

/** Проект із цінами цього дня: так кошторис виглядатиме після «Оновити ціни». */
export const withCurrentPrices = (data: PriceData, project: Project): Project => ({
  ...project,
  frozen: keepFrozen(data, { ...project, frozen: null }),
});

/**
 * Дані для розрахунку проекту: зафіксовані ціни замість поточних. Заморожені матеріали стоять першими,
 * тож рядок кошторису знаходить саме їх; решта довідника лишається для вибору нових рядків.
 */
export function pricedData<T extends PriceData>(data: T, project: Project | undefined): T {
  const frozen = project && closedFrozen(data, project);
  if (!frozen) return data;
  const workIds = new Set(frozen.works.map((w) => w.id));
  return {
    ...data,
    materials: [...frozen.materials, ...data.materials.filter((m) => !frozen.materials.some((f) => sameMaterial(f, m)))],
    works: [...frozen.works, ...data.works.filter((w) => !workIds.has(w.id))],
    stages: data.stages.map((stage) => (stage.id in frozen.pay ? { ...stage, pay: frozen.pay[stage.id] } : stage)),
    pricing: frozen.pricing,
  };
}

/** Підпис для картки: з якого дня ціни зафіксовано. */
export const frozenNote = (frozen: PriceSnapshot) =>
  `Ціни зафіксовано${frozen.on ? ` ${formatDate(frozen.on)}` : ""}: зміни довідника, робіт, ставок і націнки на цей кошторис не впливають.`;
