"use client";

import { useMemo, useState } from "react";
import type { EnrichedStudentRow, ExamProject } from "@/lib/types";
import { exampleCalculation, explainGrading } from "@/lib/grades/grade-explainer";
import { normalizeMatriculation } from "@/lib/matching/matriculation";

/** Schritt 5: So wird die Note berechnet – mit Rechenbeispiel */
export function SummaryStep({
  project,
  rows,
}: {
  project: ExamProject;
  rows: EnrichedStudentRow[];
}) {
  const [personKey, setPersonKey] = useState("");
  const lines = useMemo(() => explainGrading(project), [project]);

  const people = useMemo(
    () =>
      rows
        .filter((r) => project.points.some((p) => normalizeMatriculation(p.matriculationNumber) === r.key))
        .sort((a, b) => a.student.lastName.localeCompare(b.student.lastName, "de")),
    [rows, project.points]
  );
  const rec = personKey
    ? project.points.find((p) => normalizeMatriculation(p.matriculationNumber) === personKey)
    : undefined;
  const calc = useMemo(() => exampleCalculation(project, rec), [project, rec]);
  const row = personKey ? rows.find((r) => r.key === personKey) : undefined;

  return (
    <div className="space-y-4">
      <dl className="divide-y rounded-lg border">
        {lines.map((l) => (
          <div key={l.label} className="grid gap-1 px-3 py-2 sm:grid-cols-[12rem_1fr]">
            <dt className="text-sm font-medium">{l.label}</dt>
            <dd className="text-sm text-muted-foreground">{l.text}</dd>
          </div>
        ))}
      </dl>

      <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p className="text-sm font-medium">Rechenbeispiel</p>
          <label className="grid gap-1 text-xs">
            Berechnung für
            <select
              className="h-8 min-w-[14rem] rounded-md border bg-background px-2 text-sm"
              value={personKey}
              onChange={(e) => setPersonKey(e.target.value)}
            >
              <option value="">Erfundene Werte (Beispiel)</option>
              {people.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.student.lastName}, {r.student.firstName} ({r.key})
                </option>
              ))}
            </select>
          </label>
        </div>
        {calc.steps.length > 0 && (
          <table className="w-full text-sm">
            <tbody>
              {calc.steps.map((s, i) => (
                <tr key={`${s.label}-${i}`} className="border-b last:border-b-0">
                  <td className="py-1 pr-3 text-muted-foreground">{s.label}</td>
                  <td className="py-1 text-right tabular-nums">{s.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="flex items-baseline justify-between border-t pt-2">
          <span className="text-sm font-medium">{personKey ? "Note" : "Note im Beispiel"}</span>
          <span className="text-lg font-semibold tabular-nums">{calc.result}</span>
        </p>
        {calc.note && <p className="text-xs text-muted-foreground">{calc.note}</p>}
        {row?.bonusNotAppliedReason && <p className="text-xs text-muted-foreground">{row.bonusNotAppliedReason}</p>}
      </div>
    </div>
  );
}
