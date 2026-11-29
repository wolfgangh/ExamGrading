"use client";

import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { buttonVariants } from "@/components/ui/button";
import type { ExamProject } from "@/lib/types";
import { isPortfolioExam } from "@/lib/types";
import { examUsesGradeScenarios, getActiveScenario } from "@/lib/grades/scenarios";
import { supportsGradeBonus } from "@/lib/grades/bonus";
import { hasOpenGrading, openGradingSummary } from "@/lib/grades/open-grading";
import { BonusSettings } from "@/components/exam/bonus-settings";
import { cn, formatGrade } from "@/lib/utils";

function num(n: number): string {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

/** Schritt 3: Gewichte, Ausgleich, Notenschlüssel, Bonus */
export function CalculationStep({
  project,
  setProject,
  examId,
}: {
  project: ExamProject;
  setProject: (updater: (prev: ExamProject) => ExamProject) => void;
  examId: string;
}) {
  const portfolio = isPortfolioExam(project.examType);
  const comps = project.portfolioComponents ?? [];
  const totalWeight = comps.reduce((s, c) => s + (c.weight > 0 ? c.weight : 0), 0);
  const usesScenarios = examUsesGradeScenarios(project);
  const schema = project.gradeSchema;
  const locked = hasOpenGrading(project);

  return (
    <div className="space-y-5">
      {portfolio && (
        <section className="space-y-2">
          <div>
            <p className="text-sm font-medium">Gewichte der Teilleistungen</p>
            <p className="text-xs text-muted-foreground">
              Relative Gewichte, z. B. 1 und 1 = je 50 %. Die Gesamtnote ist das gewichtete Mittel der Teilnoten.
            </p>
          </div>
          <div className="overflow-hidden rounded-lg border">
            {comps.map((c) => (
              <div key={c.id} className="grid grid-cols-[1fr_6rem_4.5rem] items-center gap-2 border-b px-3 py-1.5 last:border-b-0">
                <span className="truncate text-sm">
                  {c.code ? <span className="font-medium">{c.code} · </span> : null}
                  {c.name}
                </span>
                <Input
                  className="h-8"
                  type="number"
                  step="0.5"
                  min={0}
                  value={c.weight}
                  aria-label={`Gewicht ${c.name}`}
                  onChange={(e) =>
                    setProject((prev) => ({
                      ...prev,
                      portfolioComponents: (prev.portfolioComponents ?? []).map((x) =>
                        x.id === c.id ? { ...x, weight: Number(e.target.value) || 0 } : x
                      ),
                    }))
                  }
                />
                <span className="text-right text-sm tabular-nums">
                  {totalWeight > 0 && c.weight > 0 ? `${num((c.weight / totalWeight) * 100)} %` : "0 %"}
                </span>
              </div>
            ))}
          </div>
          {totalWeight <= 0 && (
            <p role="alert" className="text-xs text-destructive">Mindestens eine Teilleistung braucht ein Gewicht über 0.</p>
          )}
          <div className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-0.5">
              <Label htmlFor="setup-compensation" className="text-sm">
                Nicht bestandene Teilleistung kann ausgeglichen werden
              </Label>
              <p className="text-xs text-muted-foreground">
                An: Gesamtnote = gewichtetes Mittel aller Teilnoten, auch mit einer 5,0. Aus: eine
                Teilnote 5,0 ergibt die Gesamtnote 5,0. Maßgeblich ist die Modulbeschreibung.
              </p>
            </div>
            <Switch
              id="setup-compensation"
              checked={project.portfolioAllowCompensation !== false}
              onCheckedChange={(on) => setProject((prev) => ({ ...prev, portfolioAllowCompensation: on }))}
            />
          </div>
        </section>
      )}

      <section className="space-y-2">
        <p className="text-sm font-medium">Notenschlüssel</p>
        {usesScenarios ? (
          <>
            <p className="text-xs text-muted-foreground">
              Aktives Notenszenario „{getActiveScenario(project).name}“: Bestehen ab {num(schema.passThreshold)} von{" "}
              {num(schema.maxPoints)} Punkten
              {schema.maxPoints > 0 ? ` (${num((schema.passThreshold / schema.maxPoints) * 100)} %)` : ""}.
              {portfolio ? " Bei Punkte-/Prozent-Teilleistungen gilt die Erfüllung × Maximum." : ""}
              {locked ? ` Derzeit gesperrt: ${openGradingSummary(project)}.` : ""}
            </p>
            <div className="flex flex-wrap items-start gap-3">
              <div className="overflow-hidden rounded-lg border text-sm">
                <div className="grid grid-cols-[4rem_5rem] gap-2 border-b bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
                  <span>Note</span>
                  <span>ab Punkte</span>
                </div>
                <div className="max-h-56 overflow-y-auto">
                  {[...schema.thresholds]
                    .sort((a, b) => a.grade - b.grade)
                    .map((t) => (
                      <div key={t.grade} className="grid grid-cols-[4rem_5rem] gap-2 px-3 py-0.5 tabular-nums">
                        <span className="font-medium">{formatGrade(t.grade)}</span>
                        <span>{num(t.minPoints)}</span>
                      </div>
                    ))}
                </div>
              </div>
              <Link href={`/exam/${examId}/scenarios`} className={cn(buttonVariants({ size: "sm" }))}>
                Notenszenarien öffnen
              </Link>
            </div>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            Kein Notenschlüssel nötig: Noten werden direkt eingetragen bzw. als Notenmittel gebildet.
          </p>
        )}
      </section>

      {supportsGradeBonus(project) && (
        <section>
          <BonusSettings project={project} setProject={setProject} embedded />
        </section>
      )}
    </div>
  );
}
