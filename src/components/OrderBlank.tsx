"use client";

import type { ReactNode } from "react";
import { BLANK_SECTIONS, BLANK_TITLES, type BlankField, kindOf, picksOf } from "@/lib/blanks";
import type { OrderDetails, Project } from "@/lib/model";
import { useWeekData } from "@/lib/week-store";
import { clientOf } from "@/lib/rules";
import { button, primaryButton } from "./ui";
import { formatDate as day } from "@/lib/dates";
import { wholeMoney } from "@/lib/materials";
import { LogoMark } from "./Logo";

/** Сума без «грн»: одиниця стоїть окремо, дрібно. */
const amount = (value: number) => wholeMoney(value).replace(/\s*грн\.?$/, "");

/**
 * Бланк прийому замовлення за типом виробу (кухня, шафа-купе, інші меблі; рядки — lib/blanks.ts).
 * Два аркуші A4: 1 — шапка, замовник, розділи 1–3 типу; 2 — вартість, примітки, умови монтажу, підписи.
 * Заповнене на сайті друкується, порожнє лишається для запису від руки. Друкується лише він (#print-blank у globals.css).
 */
export function OrderBlank({ project, onBack }: { project: Project; onBack: () => void }) {
  const data = useWeekData();
  if (!data) return null;
  const { company } = data;
  const kind = kindOf(project);
  const details = project.details;
  const client = clientOf(data, project);
  const clientName = client?.name ?? project.client;
  const manager = data.people.find((person) => person.id === project.managerId)?.name ?? "";
  // Аванс — оплати до завершення виробництва (доплати позначені final).
  const advance = project.payments.filter((payment) => !payment.final).reduce((sum, payment) => sum + payment.amount, 0);
  const price = project.clientPrice;
  const address = [client?.address, project.floor !== null ? `поверх ${project.floor}` : ""].filter(Boolean).join(", ");
  const contacts = [company.phone, company.address, company.extra].filter(Boolean).join(" · ");

  const foot = (sheet: number, signature: boolean) => (
    <footer className="blank-foot">
      <span>Бланк № {project.number} · аркуш {sheet} з 2</span>
      {signature ? (
        <span className="blank-foot-sign">Підпис замовника <span /></span>
      ) : (
        <span>{company.name}</span>
      )}
    </footer>
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 print:hidden">
        <button type="button" className={primaryButton} onClick={() => window.print()}>
          Друкувати
        </button>
        <button type="button" className={button} onClick={onBack}>
          ← До проекту
        </button>
      </div>

      {/* Поки бланк відкрито — увесь друк на A4 без полів. Іменована сторінка `@page blank`
          у Chrome не спрацьовує (бланк поза звичайним потоком), тому браузер додавав свої поля
          й колонтитули, і кожен аркуш переливався на наступний лист. */}
      <style>{"@media print { @page { size: A4; margin: 0; } }"}</style>
      <article id="print-blank" className="blank">
        {/* Аркуш 1 */}
        <section className="blank-sheet">
          <header className="blank-head">
            <div>
              <div className="blank-brand">
                {company.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- логотип із даних (data URL), не з файлів сайту
                  <img src={company.logo} alt="" className="h-[13mm] max-w-[40mm] object-contain" />
                ) : (
                  <LogoMark className="h-[13mm] w-auto" />
                )}
                <div>
                  <div className="blank-brand-name">{company.name || "Назва фірми"}</div>
                  {!company.logo && <div className="blank-brand-sub">Корпусні меблі</div>}
                </div>
              </div>
              {contacts && <div className="blank-contacts">{contacts}</div>}
            </div>
            <div className="blank-docbox">
              <div className="blank-docbox-title">{BLANK_TITLES[kind]}</div>
              <dl>
                <dt>№</dt>
                <dd>{project.number}</dd>
                <dt>від</dt>
                <dd>{project.acceptedOn ? day(project.acceptedOn) : "____________"}</dd>
                {manager && (
                  <>
                    <dt>менеджер</dt>
                    <dd>{manager}</dd>
                  </>
                )}
              </dl>
            </div>
          </header>

          {/* Назва виробу в шапці — лише в бланку інших меблів (рішення користувача 2026-12-06). */}
          {kind === "other" && (
            <div className="blank-product">
              <span>Виріб</span>
              <span>{project.product}</span>
            </div>
          )}

          <Section number={0} title="Замовник">
            <table>
              <tbody>
                <Row label="ПІБ" value={clientName} short />
                <Row label="Телефон" value={client?.phone} short />
                <Row label="Адреса" hint="доставки, поверх, ліфт" value={address} short />
              </tbody>
            </table>
          </Section>

          {BLANK_SECTIONS[kind].map((section, index) => (
            <Section
              key={section.title}
              number={index + 1}
              title={section.title}
              note={section.fields.some((f) => f.options) ? "потрібне відмітити ☒" : undefined}
            >
              <table>
                <tbody>
                  {section.fields.map((f, row) =>
                    f.options ? (
                      <Row key={f.key} no={`${index + 1}.${row + 1}`} label={f.label} hint={f.hint} short>
                        <Options field={f} details={details} />
                      </Row>
                    ) : (
                      <Row key={f.key} no={`${index + 1}.${row + 1}`} label={f.label} hint={f.hint} value={details.values[f.key]} />
                    ),
                  )}
                </tbody>
              </table>
            </Section>
          ))}

          {foot(1, true)}
        </section>

        {/* Аркуш 2 */}
        <section className="blank-sheet">
          {/* Доставку й монтаж враховано у вартості, окремо клієнтові їх не показуємо (рішення користувача 2026-12-25). */}
          <Section number={4} title="Вартість та умови">
            <table className="blank-money">
              <tbody>
                <Row no="4.1" label="Вартість виробу" value={price === null ? undefined : amount(price)} unit />
                <Row no="4.2" label="Передоплата" value={advance ? amount(advance) : undefined} unit />
                <Row no="4.3" label="Залишок до оплати" value={price === null ? undefined : amount(Math.max(price - advance, 0))} unit total />
                <Row no="4.4" label="Термін виготовлення" hint="орієнтовний" value={project.dueOn ? `до ${day(project.dueOn)}` : undefined} />
              </tbody>
            </table>
          </Section>

          <Section number={5} title="Особливі примітки">
            {details.notes ? <p className="blank-text">{details.notes}</p> : <Lines count={5} />}
          </Section>

          <Section number={6} title="Підготовка до монтажу">
            {company.installTerms ? <p className="blank-text blank-terms">{company.installTerms}</p> : <Lines count={3} />}
          </Section>

          <p className="blank-attach">
            Ескіз з розмірами додається — <b>Додаток № 1</b>, є невід&apos;ємною частиною замовлення.
          </p>
          <p className="blank-agree">
            Замовник ознайомився з матеріалами, кольорами та фурнітурою, перелік вище погоджує. Зміни після внесення передоплати можливі
            лише за окремою домовленістю.
          </p>

          <div className="blank-sign">
            <Signature who="Замовник" name={clientName} />
            <Signature who="Виконавець" name={manager} />
          </div>

          {foot(2, false)}
        </section>
      </article>
    </>
  );
}

function Section({ number, title, note, children }: { number: number; title: string; note?: string; children: ReactNode }) {
  return (
    <section className="blank-sec">
      <div className="blank-sec-h">
        <b>{number}</b>
        <h2>{title}</h2>
        {note && <small>{note}</small>}
      </div>
      {children}
    </section>
  );
}

/** Рядок таблиці бланка. Порожнє значення — порожня клітинка, щоб дописати від руки. unit — сума з «грн». */
function Row({ no, label, hint, value, short = false, unit = false, total = false, children }: {
  no?: string;
  label: string;
  hint?: string;
  value?: ReactNode;
  short?: boolean;
  unit?: boolean;
  total?: boolean;
  children?: ReactNode;
}) {
  return (
    <tr className={total ? "total" : undefined}>
      <td className="k">
        {no && <i>{no}</i>}
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </td>
      <td className={`v ${short ? "short" : ""}`}>
        {children ?? value}
        {unit && <small>грн</small>}
      </td>
    </tr>
  );
}

/** Варіанти з квадратиками: вибрані на сайті — з хрестиком; «інше» — вписаний текст або лінія. */
function Options({ field, details }: { field: BlankField; details: OrderDetails }) {
  const picks = picksOf(details, field);
  const other = (details.values[field.key] ?? "").trim();
  return (
    <span className="blank-opts">
      {field.options!.map((option) => (
        <span key={option} className={`blank-box ${picks.includes(option) ? "on" : ""}`}>{option}</span>
      ))}
      {field.other && (
        <span className={`blank-box ${other ? "on" : ""}`}>
          інше <span className="blank-other">{other}</span>
        </span>
      )}
    </span>
  );
}

function Lines({ count }: { count: number }) {
  return (
    <div className="blank-lines">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

function Signature({ who, name }: { who: string; name: string }) {
  return (
    <div>
      <h3>{who}</h3>
      <div className="blank-sign-row">
        <span aria-label="Місце для підпису" />
        <span>{name ? `/ ${name} /` : "/ ________________ /"}</span>
      </div>
      <div className="blank-sign-cap">
        <span>підпис</span>
        <span>ПІБ</span>
      </div>
      <div className="blank-sign-date">«____» ______________ 20___ р.</div>
    </div>
  );
}
