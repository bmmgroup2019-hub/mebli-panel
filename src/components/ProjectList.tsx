"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useCanManage, useCurrentUser, useWeekData } from "@/lib/week-store";
import { advanceDate, inQueue, isFinished, refusalReasonName, specRole, stageStatus } from "@/lib/rules";
import { projectLabel, type Project } from "@/lib/model";
import { NewProjectButton } from "./NewProjectButton";
import { diffDays, monthLabel, todayIso, formatDate as dateLabel } from "@/lib/dates";
import { IntakeActions } from "./IntakeActions";
import { field, button } from "./ui";
import { wholeMoney as money } from "@/lib/materials";



/**
 * Список проектів карточками з фільтрами: місяць і дата прийому, назва або номер, замовник, менеджер.
 * Менеджер за замовчуванням бачить свої проекти; фільтр менеджера — коли менеджерів кілька.
 * Фільтр етапу: за замовчуванням усі в роботі, завершені — лише якщо їх вибрати.
 * Конструктор (людина етапу «Специфікація») бачить свої проекти двома вкладками: у черзі на обробку й передані далі.
 * Менеджер — трьома: в роботі (прийом не завершено, можна змінювати), передані далі (змінює лише адміністратор) і відмови.
 * Відмови клієнтів (до авансу) не входять у «Усі в роботі»: в адміністратора — окремий пункт фільтра етапу.
 */
export function ProjectList() {
  const data = useWeekData();
  const canManage = useCanManage();
  const [query, setQuery] = useState("");
  const [month, setMonth] = useState("");
  const [date, setDate] = useState("");
  const [clientId, setClientId] = useState("");
  // Етап можна передати в адресі: /projects?stage=… (так веде плитка «На прийомі» з «Головної» й посилання з «Тижня»).
  const stageParam = useSearchParams().get("stage") ?? "";
  const [stage, setStage] = useState(stageParam); // "" — усі в роботі, "finished", "refused", "all", "none" або id етапу
  const [seenParam, setSeenParam] = useState(stageParam);
  // Сторінка лишається в пам'яті між переходами: нове посилання з етапом знову вмикає фільтр.
  if (seenParam !== stageParam) {
    setSeenParam(stageParam);
    setStage(stageParam);
  }
  const [advance, setAdvance] = useState(""); // "" — усі, "paid" — з авансом, "unpaid" — без авансу
  const [managerChoice, setManagerChoice] = useState<string | null>(null); // null — за замовчуванням
  const user = useCurrentUser();
  const [view, setView] = useState<"queue" | "passed" | "refused">("queue");
  // На телефоні фільтри сховано за кнопкою, щоб картки було видно одразу.
  const [filtersOpen, setFiltersOpen] = useState(false);
  if (!data) return null;

  // Конструктор: проекти, призначені йому (або ще нікому), — у черзі, поки етап не завершено, далі — передані.
  const specUser = !canManage && user && data.stages.some((s) => s.createsSpec && user.stages.includes(s.id)) ? user : null;
  const roles = new Map(specUser ? data.projects.map((project) => [project.id, specRole(data, specUser, project)]) : []);
  const managerTabs = user?.role === "manager";
  const first = data.stages[0]?.id;
  /** Чи проект у вкладці «Передані далі»: у конструктора — етап «Специфікація» завершено, у менеджера — прийом. */
  const passed = (project: Project) =>
    specUser ? roles.get(project.id)?.done : first !== undefined && stageStatus(data.items, projectLabel(project), first) === "done";
  const tabs = Boolean(specUser || managerTabs);
  /** Вкладка проекту: відмова, передані далі або в роботі (у черзі). */
  const tabOf = (project: Project) => (project.refusal ? "refused" : passed(project) ? "passed" : "queue");

  const managers = data.people.filter((person) => person.role === "manager");
  const managerId = managerChoice ?? (user?.role === "manager" ? user.id : "");
  const managerName = (id: string) => data.people.find((person) => person.id === id)?.name ?? "—";

  /** Де зараз проект: id етапу в роботі, "finished", "refused" (відмова), "queue" (черга у виробництво) або "none" (ще не у виробництві). */
  const stageOf = (project: Project) => {
    if (project.refusal) return "refused";
    const label = projectLabel(project);
    if (isFinished(data, label)) return "finished";
    if (inQueue(data, project)) return "queue";
    return data.stages.find((s) => stageStatus(data.items, label, s.id) === "wip")?.id ?? "none";
  };
  const stageName = (id: string) =>
    id === "finished" ? "Завершено" : id === "refused" ? "Відмова" : id === "queue" ? "У черзі" : id === "none" ? "Ще не у виробництві" : (data.stages.find((s) => s.id === id)?.label ?? "—");
  const stages = new Map(data.projects.map((project) => [project.id, stageOf(project)]));
  const hasNone = [...stages.values()].includes("none");
  const hasRefused = [...stages.values()].includes("refused");

  // Місяці, у які приймали проекти, — новіші першими.
  const months = [...new Set(data.projects.map((p) => p.acceptedOn.slice(0, 7)))].sort().reverse();
  const clients = data.clients
    .filter((client) => data.projects.some((p) => p.clientId === client.id))
    .sort((a, b) => a.name.localeCompare(b.name, "uk"));
  const words = query.toLowerCase().replace(/№/g, "").split(/\s+/).filter(Boolean);
  const all = [...data.projects].sort((a, b) => b.acceptedOn.localeCompare(a.acceptedOn));
  const found = all.filter((project) => {
    const text = `${project.number} ${project.product}`.toLowerCase();
    return (
      words.every((word) => text.includes(word)) &&
      (!month || project.acceptedOn.startsWith(month)) &&
      (!date || project.acceptedOn === date) &&
      (!clientId || project.clientId === clientId) &&
      (!managerId || project.managerId === managerId) &&
      (!advance || (advance === "paid") === project.payments.length > 0) &&
      (!specUser || roles.get(project.id)?.creator) &&
      (!tabs || tabOf(project) === view) &&
      // Фільтр етапу — для всіх, крім конструктора й вкладки «В роботі» менеджера.
      (specUser ||
        (managerTabs && view !== "passed") ||
        stage === "all" ||
        (stage === "" ? !["finished", "refused"].includes(stages.get(project.id)!) : stages.get(project.id) === stage))
    );
  });
  // У черзі першими ті, що вже на етапі конструктора, далі — ті, що ще на попередніх етапах.
  const specStage = data.stages.find((s) => s.createsSpec)?.id;
  if (specUser && view === "queue") found.sort((a, b) => Number(stages.get(b.id) === specStage) - Number(stages.get(a.id) === specStage));
  const countOf = (wanted: typeof view) =>
    data.projects.filter((p) => (specUser ? roles.get(p.id)?.creator : !managerId || p.managerId === managerId) && tabOf(p) === wanted).length;
  const showStage = !specUser && !(managerTabs && view !== "passed");
  // Відмови за причинами — коли список показує саме відмови.
  const refusedShown = (managerTabs && view === "refused") || stage === "refused";
  const byReason = refusedShown
    ? [...found.reduce((map, p) => map.set(refusalReasonName(data, p.refusal?.reasonId ?? null), (map.get(refusalReasonName(data, p.refusal?.reasonId ?? null)) ?? 0) + 1), new Map<string, number>())]
        .sort((a, b) => b[1] - a[1])
    : [];
  const activeFilters = [query, month, date, clientId, stage, advance, managerChoice !== null].filter(Boolean).length;
  // Список прийому: «В роботі» в менеджера або фільтр етапу «Прийом і розрахунок» — тоді підсумок прорахунків.
  const intakeView = managerTabs ? view === "queue" : stage === first;
  const intakePaid = found.filter((p) => p.payments.length > 0).length;
  const intakeSum = found.reduce((sum, p) => sum + (p.clientPrice ?? 0), 0);
  const today = todayIso();
  const filtered = activeFilters > 0;

  const reset = () => {
    setQuery("");
    setMonth("");
    setDate("");
    setClientId("");
    setStage("");
    setAdvance("");
    setManagerChoice(null);
  };

  return (
    <>
      {tabs && (
        <div role="tablist" className="no-scrollbar flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-surface p-1 text-sm">
          {([
            ["queue", specUser ? "В черзі на обробку" : "В роботі", countOf("queue")],
            ["passed", "Передані далі", countOf("passed")],
            ...(managerTabs ? ([["refused", "Відмови", countOf("refused")]] as const) : []),
          ] as const).map(([id, text, count]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className="shrink-0 rounded-md px-3 py-1.5 text-ink-2 hover:text-ink aria-selected:bg-wash aria-selected:font-semibold aria-selected:text-ink"
            >
              {text} <span className="ml-1 tabular-nums text-ink-2">{count}</span>
            </button>
          ))}
        </div>
      )}
      {managerTabs && (
        <p className="text-xs text-ink-2">
          {view === "queue"
            ? "Прийом ще не завершено: свої проекти можна змінювати."
            : view === "passed"
              ? "Передано у виробництво: змінює лише адміністратор."
              : "Клієнт відмовився до авансу: проект лише для перегляду, повернути в роботу можна в картці."}
        </p>
      )}

      {/* Панель фільтрів; кнопка нового проекту — праворуч над нею. */}
      <div className="grid gap-3 rounded-lg border border-line bg-surface p-3 sm:p-4">
      <div className={`flex items-center justify-between gap-3 ${canManage ? "" : "sm:hidden"}`}>
        <button
          type="button"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen(!filtersOpen)}
          className={`${button} flex items-center justify-between sm:hidden flex-1`}
        >
          <span>
            Фільтри
            {activeFilters > 0 && <span className="ml-1.5 rounded-full bg-accent-wash px-1.5 text-xs text-accent-ink tabular-nums">{activeFilters}</span>}
          </span>
          <span aria-hidden="true" className="text-ink-2">{filtersOpen ? "▲" : "▼"}</span>
        </button>
        {canManage && <span className="hidden text-sm font-semibold sm:inline">Фільтри</span>}
        {canManage && <NewProjectButton />}
      </div>

      <div className={`${filtersOpen ? "grid" : "hidden"} gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-3`}>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Пошук за назвою або номером"
          placeholder="Назва або номер"
          className={field}
        />
        <select aria-label="Замовник" value={clientId} onChange={(event) => setClientId(event.target.value)} className={field}>
          <option value="">Усі замовники</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </select>
        <select aria-label="Місяць прийому" value={month} onChange={(event) => setMonth(event.target.value)} className={field}>
          <option value="">Усі місяці</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
        {showStage && (
          <select aria-label="Етап" value={stage} onChange={(event) => setStage(event.target.value)} className={field}>
            <option value="">Усі в роботі</option>
            {data.stages.filter((s) => !managerTabs || s.id !== first).map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
            <option value="queue">У черзі у виробництво</option>
            {hasNone && !managerTabs && <option value="none">Ще не у виробництві</option>}
            <option value="finished">Завершені</option>
            {hasRefused && !managerTabs && <option value="refused">Відмови</option>}
            <option value="all">Усі, разом із завершеними й відмовами</option>
          </select>
        )}
        {managers.length > 1 && (
          <select aria-label="Менеджер" value={managerId} onChange={(event) => setManagerChoice(event.target.value)} className={field}>
            <option value="">Усі менеджери</option>
            {managers.map((person) => (
              <option key={person.id} value={person.id}>
                {person.id === user?.id ? `${person.name} (мої)` : person.name}
              </option>
            ))}
          </select>
        )}
        {canManage && (
          <select aria-label="Аванс" value={advance} onChange={(event) => setAdvance(event.target.value)} className={field}>
            <option value="">Аванс: усі</option>
            <option value="paid">З авансом</option>
            <option value="unpaid">Без авансу: чекають рішення</option>
          </select>
        )}
        <label className="flex items-center gap-2 text-sm text-ink-2">
          <span className="shrink-0">Дата прийому</span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className={field} />
        </label>
      </div>
      </div>

      <p className="flex flex-wrap items-center gap-x-3 text-sm text-ink-2">
        <span>
          Проектів: <span className="text-ink tabular-nums">{found.length}</span>
          {!tabs && found.length !== all.length && ` із ${all.length}`}
        </span>
        {canManage && intakeView && found.length > 0 && (
          <span>
            з авансом <span className="text-ink tabular-nums">{intakePaid}</span> · на суму <span className="text-ink tabular-nums">{money(intakeSum)}</span>
          </span>
        )}
        {byReason.length > 0 && (
          <span>
            {byReason.map(([reason, count]) => `${reason}: ${count}`).join(" · ")}
          </span>
        )}
        {filtered && (
          <button type="button" className="underline hover:text-ink" onClick={reset}>
            Скинути фільтри
          </button>
        )}
      </p>

      {found.length === 0 ? (
        <p className="text-sm text-ink-2">Нічого не знайдено.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {found.map((project) => {
            const paid = project.payments.reduce((sum, payment) => sum + payment.amount, 0);
            const cost = project.clientPrice;
            const left = cost === null ? null : Math.round(cost - paid);
            const finishedProject = stages.get(project.id) === "finished";
            // Одна дата на картці (рішення користувача 2026-12-22): до авансу — створення, після — аванс.
            const advance = advanceDate(project);
            const paidShare = cost ? Math.min(1, paid / cost) : 0;
            // Замовлення на прийомі: скільки чекає рішення клієнта, і дії прийому під карткою.
            const onIntake = !project.refusal && stages.get(project.id) === first;
            const waitingDays = onIntake && project.acceptedOn ? Math.max(0, diffDays(project.acceptedOn, today)) : null;
            return (
              <li key={project.id} className="flex flex-col rounded-lg border border-line bg-surface hover:border-ink-2/40">
                <Link
                  href={`/projects/${project.id}`}
                  className="group flex flex-1 flex-col gap-3 rounded-lg p-4 hover:bg-wash/40"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-ink-2">№{project.number}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                        finishedProject
                          ? "bg-success/15 text-success"
                          : project.refusal
                            ? "bg-critical/15 text-critical"
                          : stages.get(project.id) === "none"
                            ? "bg-wash text-ink-2"
                            : "bg-accent-wash text-accent-ink"
                      }`}
                    >
                      {stageName(stages.get(project.id)!)}
                    </span>
                  </span>
                  <span className="grid gap-1">
                    <span className="text-base font-semibold leading-snug group-hover:text-accent-ink">{project.product}</span>
                    <span className="truncate text-sm text-ink-2">
                      {project.client}
                      {managers.length > 1 && ` · ${managerName(project.managerId)}`}
                    </span>
                    {(advance || project.acceptedOn) && (
                      <span className="text-xs text-ink-2">
                        {advance ? `Аванс ${dateLabel(advance)}` : `Створено ${dateLabel(project.acceptedOn)}`}
                      </span>
                    )}
                    {waitingDays !== null && (
                      <span className={`text-xs ${waitingDays >= 21 ? "text-warning" : "text-ink-2"}`}>Чекає {waitingDays} дн.</span>
                    )}
                    {project.refusal && (
                      <span className="text-xs text-critical">
                        {refusalReasonName(data, project.refusal.reasonId)}
                        {project.refusal.note && ` · ${project.refusal.note}`}
                      </span>
                    )}
                  </span>
                  {/* Відмова: оплат не буде, тож смужку оплати не показуємо. */}
                  {canManage && !project.refusal && (
                    <span className="mt-auto grid gap-2 border-t border-line pt-3 text-sm">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold tabular-nums">{cost === null ? "Не вписано" : money(cost)}</span>
                        <span
                          className={`text-xs tabular-nums ${left === 0 ? "text-success" : left !== null && left < 0 ? "text-warning" : "text-ink-2"}`}
                        >
                          {left === null
                            ? ""
                            : left === 0
                              ? "оплачено"
                              : left < 0
                                ? `переплата ${money(-left)}`
                                : `залишок ${money(left)}`}
                        </span>
                      </span>
                      {/* Смужка оплати: скільки від вартості вже внесено. */}
                      <span className="block h-1 rounded-full bg-wash" aria-hidden="true">
                        <span
                          className={`block h-full rounded-full ${left !== null && left <= 0 ? "bg-success" : "bg-accent"}`}
                          style={{ width: `${paidShare * 100}%` }}
                        />
                      </span>
                      <span className="text-xs text-ink-2">Оплачено {paid ? money(paid) : "—"}</span>
                    </span>
                  )}
                </Link>
                {canManage && onIntake && (
                  <div className="flex flex-wrap items-center gap-1.5 px-4 pb-4 empty:hidden">
                    <IntakeActions project={project} compact />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
