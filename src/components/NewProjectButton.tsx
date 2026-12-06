"use client";

import { todayIso } from "@/lib/dates";
import { parseNumber } from "@/lib/materials";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addClient, addProject, useCanManage, useWeekData } from "@/lib/week-store";
import { nextProjectNumber } from "@/lib/rules";
import { guessKind, KIND_LABELS, KINDS } from "@/lib/blanks";
import type { ProductKind } from "@/lib/model";
import { clientProblem, ClientFields, readClient } from "./ClientDialog";
import { field as input, button, primaryButton, Modal } from "./ui";


/** Кнопка «+ Новий проект» з вікном. Бачать адміністратор і менеджер; після створення — картка проекту. */
export function NewProjectButton() {
  const canManage = useCanManage();
  const [open, setOpen] = useState(false);
  if (!canManage) return null;
  return (
    <>
      <button type="button" className={primaryButton} onClick={() => setOpen(true)}>
        + Новий проект
      </button>
      {open && <NewProjectDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const data = useWeekData();
  const router = useRouter();
  const [error, setError] = useState("");
  // Порожньо — ще не вибрали; «new» — новий замовник прямо в цьому вікні.
  const [clientId, setClientId] = useState(data?.clients.length ? "" : "new");
  // Тип виробу підказуємо за назвою, доки менеджер не вибрав сам.
  const [kind, setKind] = useState<ProductKind>("other");
  const [kindChosen, setKindChosen] = useState(false);
  const clients = [...(data?.clients ?? [])].sort((a, b) => a.name.localeCompare(b.name, "uk"));
  const label = (text: string, name: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => (
    <label className={`grid gap-0.5 text-xs text-ink-2 ${wide ? "col-span-2" : ""}`}>
      {text}
      <input name={name} className={input} {...extra} />
    </label>
  );

  return (
    <Modal labelledBy="new-project-title" onClose={onClose}>
      <div className="grid gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id="new-project-title" className="text-lg font-semibold">Новий проект</h2>
          <form method="dialog">
            <button type="submit" aria-label="Закрити" className="rounded-md px-2 py-1 text-ink-2 hover:bg-wash">✕</button>
          </form>
        </div>
        <form
          className="grid grid-cols-2 gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const text = (name: string) => String(values.get(name) ?? "").trim();
            const newClient = readClient(values, "client_");
            if (!text("product") || !clientId || (clientId === "new" && !newClient.name)) {
              setError("Заповніть виріб і замовника.");
              return;
            }
            if (clientId === "new" && clientProblem(newClient)) {
              setError(clientProblem(newClient));
              return;
            }
            const floor = parseNumber(text("floor"));
            const id = addProject({
              floor: floor ? Math.round(floor) : null,
              clientId: clientId === "new" ? addClient(newClient) : clientId,
              product: text("product"),
              acceptedOn: text("acceptedOn"),
              dueOn: text("dueOn"),
            }, kind);
            if (!id) {
              setError("Не вдалося створити проект.");
              return;
            }
            onClose();
            router.push(`/projects/${id}`);
          }}
        >
          {/* Номер проставляється автоматично: наступний після найбільшого. */}
          <p className="grid gap-0.5 text-xs text-ink-2">
            Номер
            <span className="py-1.5 text-sm font-semibold text-ink tabular-nums">№{nextProjectNumber(data?.projects ?? [])}</span>
          </p>
          {label("Виріб", "product", { autoFocus: true, onChange: (e) => !kindChosen && setKind(guessKind(e.target.value)) })}
          <label className="grid gap-0.5 text-xs text-ink-2">
            Тип виробу (бланк)
            <select value={kind} className={input} onChange={(e) => { setKind(e.target.value as ProductKind); setKindChosen(true); }}>
              {KINDS.map((k) => (
                <option key={k} value={k}>{KIND_LABELS[k]}</option>
              ))}
            </select>
          </label>
          <label className="col-span-2 grid gap-0.5 text-xs text-ink-2">
            Замовник
            <select aria-label="Замовник" value={clientId} onChange={(e) => setClientId(e.target.value)} className={input}>
              <option value="" disabled>Виберіть замовника</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.phone ? ` · ${c.phone}` : ""}
                </option>
              ))}
              <option value="new">+ Новий замовник</option>
            </select>
          </label>
          {clientId === "new" && (
            <div className="col-span-2 grid grid-cols-2 gap-2 rounded-md bg-wash p-2">
              <ClientFields prefix="client_" />
            </div>
          )}
          {label("Дата прийому", "acceptedOn", { type: "date", defaultValue: todayIso() })}
          {label("Дата здачі", "dueOn", { type: "date" })}
          {label("Поверх (для заноски)", "floor", { inputMode: "numeric", placeholder: "Не вказано" })}
          <div className="col-span-2 flex flex-wrap items-center gap-1.5 pt-1">
            <button type="submit" className={primaryButton}>Створити</button>
            <button type="button" className={button} onClick={onClose}>Скасувати</button>
            {error && <p role="alert" className="w-full text-sm text-critical">{error}</p>}
          </div>
        </form>
      </div>
    </Modal>
  );
}
