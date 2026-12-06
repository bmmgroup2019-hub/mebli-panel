"use client";

import { BLANK_SECTIONS, type BlankField, fieldText, KIND_LABELS, KINDS, kindOf, picksOf } from "@/lib/blanks";
import type { OrderDetails, Project } from "@/lib/model";
import { updateProject } from "@/lib/week-store";
import { field as input } from "./ui";

const panel = "rounded-lg border border-line bg-surface p-4";

/**
 * Відомості для бланка прийому: тип виробу і рядки бланка цього типу (lib/blanks.ts), особливі примітки.
 * Хто не може змінювати — бачить лише заповнене.
 */
export function OrderDetailsSection({ project, canEdit }: { project: Project; canEdit: boolean }) {
  const kind = kindOf(project);
  const sections = BLANK_SECTIONS[kind];
  const details = project.details;

  if (!canEdit) {
    const filled = sections
      .map((section) => ({ section, rows: section.fields.map((f) => ({ f, text: fieldText(details, f) })).filter((r) => r.text) }))
      .filter((s) => s.rows.length > 0);
    if (filled.length === 0 && !details.notes) return null;
    return (
      <section className={`grid gap-4 ${panel} text-sm`}>
        {filled.map(({ section, rows }) => (
          <div key={section.title} className="grid gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">{section.title}</h3>
            <dl className="grid gap-2 sm:grid-cols-2">
              {rows.map(({ f, text }) => (
                <div key={f.key}>
                  <dt className="mb-0.5 text-xs font-medium text-ink-2">{f.label}</dt>
                  <dd className="whitespace-pre-line">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
        {details.notes && (
          <div>
            <h3 className="mb-0.5 text-xs font-medium text-ink-2">Особливі примітки</h3>
            <p className="whitespace-pre-line">{details.notes}</p>
          </div>
        )}
      </section>
    );
  }

  const save = (next: Partial<OrderDetails>) => updateProject(project.id, { details: { ...details, ...next } });
  const saveText = (key: string, raw: string) => {
    const value = raw.trim();
    if (value !== (details.values[key] ?? "")) save({ values: { ...details.values, [key]: value } });
  };

  return (
    <section className={`grid gap-4 ${panel}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-semibold">Відомості для бланка</h2>
        <label className="grid gap-1 text-xs font-medium text-ink-2">
          Тип виробу (від нього бланк)
          <select value={kind} className={input} onChange={(e) => save({ kind: e.target.value as typeof kind })}>
            {KINDS.map((k) => (
              <option key={k} value={k}>{KIND_LABELS[k]}</option>
            ))}
          </select>
        </label>
      </div>

      {sections.map((section, index) => (
        <fieldset key={section.title} className="grid gap-3 border-t border-line pt-3">
          <legend className="float-left mb-1 w-full text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">
            {index + 1}. {section.title}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {section.fields.map((f) =>
              f.options ? (
                <Options key={f.key} field={f} details={details} onPicks={(picks) => save({ picks: { ...details.picks, [f.key]: picks } })} onOther={(raw) => saveText(f.key, raw)} />
              ) : (
                <label key={f.key} className="grid min-w-0 gap-1 text-xs font-medium text-ink-2">
                  {f.label}
                  <input
                    key={details.values[f.key] ?? ""}
                    defaultValue={details.values[f.key] ?? ""}
                    placeholder={f.hint ? capital(f.hint) : undefined}
                    className={input}
                    onBlur={(e) => saveText(f.key, e.target.value)}
                  />
                </label>
              ),
            )}
          </div>
        </fieldset>
      ))}

      <label className="grid gap-1 border-t border-line pt-3 text-xs font-medium text-ink-2">
        Особливі примітки
        <textarea
          key={details.notes}
          rows={3}
          defaultValue={details.notes}
          placeholder="Усе, що треба врахувати"
          className={input}
          onBlur={(e) => {
            const value = e.target.value.trim();
            if (value !== details.notes) save({ notes: value });
          }}
        />
      </label>
    </section>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Варіанти рядка кнопками: натиснута — вибрана. single — лише один (повторне натискання знімає). */
function Options({ field, details, onPicks, onOther }: {
  field: BlankField;
  details: OrderDetails;
  onPicks: (picks: string[]) => void;
  onOther: (text: string) => void;
}) {
  const picks = picksOf(details, field);
  const toggle = (option: string) => {
    const on = picks.includes(option);
    if (field.single) onPicks(on ? [] : [option]);
    else onPicks(on ? picks.filter((p) => p !== option) : field.options!.filter((o) => o === option || picks.includes(o)));
  };
  return (
    <div role="group" aria-label={field.label} className="grid min-w-0 gap-1 text-xs font-medium text-ink-2">
      {field.label}
      <div className="flex flex-wrap gap-1.5">
        {field.options!.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={picks.includes(option)}
            onClick={() => toggle(option)}
            className="rounded-lg border border-line px-2.5 py-1.5 text-sm font-normal text-ink-2 hover:bg-wash aria-pressed:border-accent aria-pressed:bg-accent-wash aria-pressed:text-accent-ink"
          >
            {option}
          </button>
        ))}
      </div>
      {field.other && (
        <input
          key={details.values[field.key] ?? ""}
          defaultValue={details.values[field.key] ?? ""}
          placeholder="Інше"
          aria-label={`${field.label}: інше`}
          className={input}
          onBlur={(e) => onOther(e.target.value)}
        />
      )}
    </div>
  );
}
