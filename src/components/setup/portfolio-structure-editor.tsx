"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createId } from "@/lib/id";
import type { AssessmentCriterion, CriterionScale, ExamProject, PortfolioComponent } from "@/lib/types";
import {
  resolveComponentCriteriaScale,
  withComponentCriteriaScale,
} from "@/lib/grades/portfolio";
import { ensurePortfolioScenarios } from "@/lib/grades/scenarios";
import {
  CRITERION_SCALE_LABELS,
  DEFAULT_CRITERION_MAX_POINTS,
  defaultCriteriaForPortfolioComponent,
} from "@/lib/grades/sta-criteria";
import { ScalePicker } from "@/components/setup/scale-picker";
import { CriteriaTable } from "@/components/setup/criteria-table";
import { cn } from "@/lib/utils";

function weightPct(c: PortfolioComponent, all: PortfolioComponent[]): string {
  const total = all.reduce((s, x) => s + (x.weight > 0 ? x.weight : 0), 0);
  if (!(total > 0) || !(c.weight > 0)) return "0 %";
  return `${String(Math.round((c.weight / total) * 1000) / 10).replace(".", ",")} %`;
}

/**
 * Portfolio: links die Teilleistungen, daneben die gewählte Teilleistung mit
 * Skala und Kriterien. Gewichte der Teilleistungen stehen in „Notenberechnung“.
 */
export function PortfolioStructureEditor({
  project,
  setProject,
}: {
  project: ExamProject;
  setProject: (updater: (prev: ExamProject) => ExamProject) => void;
}) {
  const comps = project.portfolioComponents ?? [];
  const criteriaMode = project.portfolioCriteriaMode === true;
  const [selectedId, setSelectedId] = useState<string | null>(comps[0]?.id ?? null);

  const compIds = comps.map((c) => c.id).join("|");
  useEffect(() => {
    const ids = compIds ? compIds.split("|") : [];
    if (!selectedId || !ids.includes(selectedId)) setSelectedId(ids[0] ?? null);
  }, [compIds, selectedId]);

  const selected = comps.find((c) => c.id === selectedId) ?? null;

  const patchComp = (cid: string, fn: (c: PortfolioComponent) => PortfolioComponent) =>
    setProject((prev) => ({
      ...prev,
      portfolioComponents: (prev.portfolioComponents ?? []).map((c) => (c.id === cid ? fn(c) : c)),
    }));

  const addComponent = () => {
    const id = createId("pc");
    setProject((prev) => {
      const list = prev.portfolioComponents ?? [];
      const n = list.length + 1;
      const base: PortfolioComponent = { id, name: `Teilleistung ${n}`, code: `TL${n}`, weight: 1 };
      const comp = prev.portfolioCriteriaMode
        ? withComponentCriteriaScale(
            { ...base, criteria: defaultCriteriaForPortfolioComponent(base, n - 1, createId) },
            "points"
          )
        : base;
      return { ...prev, portfolioComponents: [...list, comp] };
    });
    setSelectedId(id);
  };

  return (
    <div className="grid gap-4 md:grid-cols-[15rem_1fr]">
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">Teilleistungen</p>
        <ul className="space-y-1" role="listbox" aria-label="Teilleistungen">
          {comps.map((c) => {
            const active = c.id === selectedId;
            const scale = resolveComponentCriteriaScale(c);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => setSelectedId(c.id)}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2 text-left",
                    active ? "border-primary bg-primary/10" : "hover:bg-muted"
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium">
                      {c.code ? `${c.code} · ` : ""}
                      {c.name}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{weightPct(c, comps)}</span>
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {criteriaMode
                      ? `${c.criteria?.length ?? 0} Kriterien · ${CRITERION_SCALE_LABELS[scale]}`
                      : "Teilnote direkt"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <Button type="button" size="sm" variant="outline" className="w-full" onClick={addComponent}>
          <Plus className="size-4" />
          Teilleistung
        </Button>
      </div>

      {selected ? (
        <div className="min-w-0 space-y-3 rounded-lg border p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_6rem_auto]">
            <div className="grid gap-1">
              <Label className="text-xs" htmlFor="tl-name">Bezeichnung</Label>
              <Input
                id="tl-name"
                value={selected.name}
                onChange={(e) => patchComp(selected.id, (c) => ({ ...c, name: e.target.value }))}
              />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs" htmlFor="tl-code">Kürzel</Label>
              <Input
                id="tl-code"
                value={selected.code}
                onChange={(e) => patchComp(selected.id, (c) => ({ ...c, code: e.target.value }))}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="self-end"
              aria-label={`Teilleistung ${selected.name} entfernen`}
              disabled={comps.length <= 1}
              onClick={() =>
                setProject((prev) => ({
                  ...prev,
                  portfolioComponents: (prev.portfolioComponents ?? []).filter((x) => x.id !== selected.id),
                }))
              }
            >
              <Trash2 className="size-4" />
            </Button>
          </div>

          {criteriaMode ? (
            <>
              <ScalePicker
                value={resolveComponentCriteriaScale(selected)}
                onChange={(s: CriterionScale) =>
                  setProject((prev) => {
                    const next = {
                      ...prev,
                      portfolioComponents: (prev.portfolioComponents ?? []).map((c) =>
                        c.id === selected.id ? withComponentCriteriaScale(c, s) : c
                      ),
                    };
                    return s === "grade" ? next : ensurePortfolioScenarios(next);
                  })
                }
                hint="Gilt für alle Kriterien dieser Teilleistung. Punkte/Prozent: Teilnote über den Notenschlüssel; Note: gewichtetes Notenmittel."
              />
              <CriteriaTable
                criteria={selected.criteria ?? []}
                scale={resolveComponentCriteriaScale(selected)}
                onChange={(next: AssessmentCriterion[]) => patchComp(selected.id, (c) => ({ ...c, criteria: next }))}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    patchComp(selected.id, (c) => {
                      const scale = resolveComponentCriteriaScale(c);
                      return {
                        ...c,
                        criteriaScale: scale,
                        criteria: [
                          ...(c.criteria ?? []),
                          {
                            id: createId("crit"),
                            name: "Kriterium",
                            code: `K${(c.criteria?.length ?? 0) + 1}`,
                            weight: 1,
                            scale,
                            maxPoints: scale === "points" ? DEFAULT_CRITERION_MAX_POINTS : undefined,
                          },
                        ],
                      };
                    })
                  }
                >
                  <Plus className="size-4" />
                  Kriterium
                </Button>
                {(selected.criteria ?? []).length === 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      patchComp(selected.id, (c) =>
                        withComponentCriteriaScale(
                          {
                            ...c,
                            criteria: defaultCriteriaForPortfolioComponent(
                              c,
                              comps.findIndex((x) => x.id === c.id),
                              createId
                            ),
                          },
                          "points"
                        )
                      )
                    }
                  >
                    Standardkriterien einfügen
                  </Button>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Bewertungsart „Direkte Teilnote“: Für diese Teilleistung wird je Person eine Note
              1,0–5,0 eingetragen. Kriterien gibt es bei der Bewertungsart „Über Kriterien“ (Schritt 1).
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Keine Teilleistungen – bitte hinzufügen.</p>
      )}
    </div>
  );
}
