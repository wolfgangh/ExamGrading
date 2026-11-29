"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createId } from "@/lib/id";
import type { AssessmentCriterion, CriterionScale, ExamProject } from "@/lib/types";
import {
  DEFAULT_CRITERION_MAX_POINTS,
  mergeDefaultStaCriteria,
  recomputeStaCriteriaRecord,
  staCriteriaMixedScales,
  staCriteriaScale,
  withStaCriteriaScale,
} from "@/lib/grades/sta-criteria";
import { STA_MIXED_SCALES_MESSAGE } from "@/lib/validations";
import { ScalePicker } from "@/components/setup/scale-picker";
import { CriteriaTable } from "@/components/setup/criteria-table";

/** Studienarbeit: Kriterien mit einer gemeinsamen Skala */
export function StaCriteriaEditor({
  project,
  setProject,
}: {
  project: ExamProject;
  setProject: (updater: (prev: ExamProject) => ExamProject) => void;
}) {
  const criteria = project.criteria ?? [];
  const scale: CriterionScale = staCriteriaScale(criteria) ?? "points";

  const commit = (next: AssessmentCriterion[]) =>
    setProject((prev) => {
      const max = prev.gradeSchema.maxPoints;
      return { ...prev, criteria: next, points: prev.points.map((p) => recomputeStaCriteriaRecord(p, next, max)) };
    });

  return (
    <div className="space-y-3">
      {staCriteriaMixedScales(criteria) && (
        <p role="alert" className="rounded-md border border-amber-500/50 bg-amber-500/10 px-2 py-1.5 text-xs text-amber-900 dark:text-amber-100">
          {STA_MIXED_SCALES_MESSAGE}
        </p>
      )}
      <ScalePicker
        value={scale}
        onChange={(s) => commit(withStaCriteriaScale(criteria, s))}
        hint="Gilt für alle Kriterien. Werte werden beim Umschalten nicht umgerechnet."
      />
      <CriteriaTable criteria={criteria} scale={scale} onChange={commit} />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            commit([
              ...criteria,
              {
                id: createId("crit"),
                name: "Neues Kriterium",
                code: `K${criteria.length + 1}`,
                weight: 1,
                scale,
                maxPoints: scale === "points" ? DEFAULT_CRITERION_MAX_POINTS : undefined,
              },
            ])
          }
        >
          <Plus className="size-4" />
          Kriterium
        </Button>
        <Button size="sm" variant="ghost" onClick={() => commit(mergeDefaultStaCriteria(criteria, createId))}>
          Standardkatalog ergänzen
        </Button>
      </div>
    </div>
  );
}

