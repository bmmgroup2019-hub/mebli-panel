"use client";

import { useId, useRef, useState } from "react";
import { type Material } from "@/lib/model";
import { isNamed, matches, materialLabel, money } from "@/lib/materials";
import { field } from "./ui";

/** Скільки підказок показувати: далі — уточнювати пошук. */
const LIMIT = 30;

/**
 * Поле назви матеріалу з підказками з довідника. Замість браузерного списку (вузький, обрізає назви) —
 * свій: назва переноситься повністю, під нею виробник, ціна й артикул; пошук — за словами в будь-якому порядку.
 * idle="wrap" — поки поле не в роботі, назва показується повністю в кілька рядків (рядок кошторису чи специфікації);
 * idle="input" — звичайне поле (рядок для нового матеріалу).
 * onChange — кожна зміна тексту; onCommit — коли поле покинули (Enter, Tab, клік повз) або вибрали підказку в рядку.
 */
export function MaterialNameField({
  value,
  materials,
  label,
  placeholder,
  className = "",
  idle = "wrap",
  onChange,
  onCommit,
}: {
  value: string;
  materials: Material[];
  label: string;
  placeholder?: string;
  className?: string;
  idle?: "wrap" | "input";
  onChange?: (text: string) => void;
  onCommit?: (text: string) => void;
}) {
  const [text, setText] = useState(value);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listboxId = useId();
  const cancelled = useRef(false); // Esc: вийти з поля без збереження

  const query = text.trim().toLowerCase();
  // Та сама назва у двох виробників — ще не вибір: підказки лишаються.
  const exact = materials.filter((m) => isNamed(m, query)).length === 1;
  const found = query && !exact ? materials.filter((m) => matches(m, query)) : [];
  const shown = open ? found.slice(0, LIMIT) : [];

  const change = (next: string) => {
    setText(next);
    setOpen(true);
    setActive(-1);
    onChange?.(next);
  };
  const pick = (material: Material) => {
    const name = materialLabel(materials, material);
    change(name);
    setOpen(false);
    if (idle === "wrap") onCommit?.(name);
  };

  if (idle === "wrap" && !editing) {
    // Повна назва в кілька рядків; клік або Tab — редагування.
    return (
      <button
        type="button"
        aria-label={`${label}: ${value}`}
        className={`${field} min-h-[38px] whitespace-normal break-words bg-transparent text-left leading-snug hover:border-ink-2 ${className}`}
        onClick={() => setEditing(true)}
        onFocus={() => setEditing(true)}
      >
        {value}
      </button>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <input
        aria-label={label}
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={shown.length > 0}
        aria-autocomplete="list"
        autoComplete="off"
        autoFocus={idle === "wrap"}
        value={text}
        placeholder={placeholder}
        className={field}
        onChange={(event) => change(event.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setEditing(false);
          if (cancelled.current) cancelled.current = false;
          else onCommit?.(text);
          // Збережену назву батько передасть знову (key={назва} перестворює поле); незбережена — повертається.
          if (idle === "wrap") setText(value);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && shown.length) {
            event.preventDefault();
            setActive((i) => (i + 1) % shown.length);
          } else if (event.key === "ArrowUp" && shown.length) {
            event.preventDefault();
            setActive((i) => (i <= 0 ? shown.length - 1 : i - 1));
          } else if (event.key === "Enter" && active >= 0 && shown[active]) {
            // Enter на підказці вибирає її, а не відправляє форму.
            event.preventDefault();
            pick(shown[active]);
          } else if (event.key === "Enter" && idle === "wrap") {
            event.preventDefault();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            if (shown.length) setOpen(false);
            else if (idle === "wrap") {
              cancelled.current = true;
              event.currentTarget.blur();
              setText(value);
              setEditing(false);
            }
          }
        }}
      />
      {shown.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`Підказки: ${label}`}
          className="absolute left-0 top-full z-30 mt-1 max-h-80 w-full min-w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-line bg-surface py-1 text-sm shadow-2xl"
        >
          {shown.map((material, index) => (
            <li
              key={material.id}
              role="option"
              aria-selected={index === active}
              className="cursor-pointer px-3 py-1.5 leading-snug hover:bg-wash aria-selected:bg-wash"
              // mousedown, а не click: інакше поле втратить фокус і закриє список раніше.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(material);
              }}
            >
              <span className="block break-words">{material.name}</span>
              <span className="block text-xs text-ink-2">
                {[material.maker, material.price === null ? "без ціни" : `${money(material.price)} / ${material.unit}`, `арт. ${material.article}`]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </li>
          ))}
          {found.length > LIMIT && <li className="px-3 py-1.5 text-xs text-ink-2">Ще {found.length - LIMIT} — уточніть пошук.</li>}
        </ul>
      )}
    </div>
  );
}
