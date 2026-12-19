"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { money } from "@/lib/materials";
import { projectLabel, type Project } from "@/lib/model";
import { removeProject, useIsAdmin, useWeekData } from "@/lib/week-store";
import { button, Modal } from "./ui";

/** Кнопка «Видалити» в картці проекту — лише для адміністратора, з вікном підтвердження. */
export function RemoveProjectButton({ project }: { project: Project }) {
  const isAdmin = useIsAdmin();
  const [open, setOpen] = useState(false);
  if (!isAdmin) return null;
  return (
    <>
      <button type="button" className={`${button} text-ink-2 hover:text-critical print:hidden`} onClick={() => setOpen(true)}>
        Видалити
      </button>
      {open && <RemoveDialog project={project} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Що саме зникне разом із проектом: видалення не скасувати, тому показуємо все до підтвердження. */
function RemoveDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const data = useWeekData();
  const router = useRouter();
  if (!data) return null;
  const label = projectLabel(project);
  const paid = project.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const done = data.items.filter((item) => item.order === label && item.doneWeek !== null).length;
  const issues = data.issues.filter((issue) => issue.order === label).length;
  const lost = [
    project.payments.length > 0 && `оплати: ${project.payments.length} на ${money(paid)}`,
    project.estimate.length > 0 && `рядки кошторису: ${project.estimate.length}`,
    project.spec.length > 0 && `рядки специфікації: ${project.spec.length}`,
    done > 0 && `зроблені етапи: ${done}`,
    issues > 0 && `проблеми: ${issues}`,
  ].filter((line): line is string => Boolean(line));

  return (
    <Modal labelledBy="remove-project-title" onClose={onClose} size="md">
      <div className="grid gap-3 p-4">
        <h2 id="remove-project-title" className="text-lg font-semibold">Видалити замовлення?</h2>
        <p className="text-sm">№{project.number} · {project.client} · {project.product}</p>
        {lost.length > 0 && (
          <div className="text-sm">
            <p className="text-ink-2">Разом із ним зникнуть:</p>
            <ul className="list-disc pl-5">
              {lost.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
        )}
        {done > 0 && (
          <p className="text-sm text-warning">Зарплата, нарахована людям за зроблені етапи цього замовлення, теж зникне з розрахунків.</p>
        )}
        <p className="text-sm text-ink-2">
          Повернути видалене не можна. Замовник лишиться в базі.
          {!project.refusal && project.payments.length === 0 && " Якщо клієнт передумав, краще «Позначити відмову»."}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {/* Перша кнопка отримує фокус: випадковий Enter не має видаляти. */}
          <button type="button" className={button} onClick={onClose}>Скасувати</button>
          <button
            type="button"
            className="rounded-lg border border-critical/50 bg-critical/15 px-3.5 py-2 text-sm font-semibold text-critical hover:bg-critical/25"
            onClick={() => {
              removeProject(project.id);
              router.push("/projects");
            }}
          >
            Видалити назовсім
          </button>
        </div>
      </div>
    </Modal>
  );
}
