"use client";

import type { ExamProject } from "@/lib/types";
import { assessmentModeOf } from "@/lib/grades/assessment-model";
import { TaskStructureEditor } from "@/components/exam/task-structure-editor";
import { SubAreasEditor } from "@/components/setup/sub-areas-editor";
import { StaCriteriaEditor } from "@/components/setup/sta-criteria-editor";
import { PortfolioStructureEditor } from "@/components/setup/portfolio-structure-editor";
import { StructureTemplateBar } from "@/components/setup/structure-template-bar";

/** Schritt 2: Struktur je Bewertungsart */
export function StructureStep({
  project,
  setProject,
}: {
  project: ExamProject;
  setProject: (updater: ExamProject | ((prev: ExamProject) => ExamProject)) => void;
}) {
  const mode = assessmentModeOf(project);
  return (
    <div className="space-y-4">
      {mode === "moodle" && (
        <>
          <p className="text-sm text-muted-foreground">
            Die Fragen und ihre Maximalpunkte kommen aus dem Moodle-Import. Hier lassen sich
            optional Teilgebiete festlegen, denen die Fragen nach dem Import zugeordnet werden.
          </p>
          <SubAreasEditor project={project} setProject={setProject} maxFromTasks={false} />
        </>
      )}
      {mode === "points_total" && (
        <SubAreasEditor project={project} setProject={setProject} maxFromTasks={false} />
      )}
      {(mode === "points_task" || mode === "points_subtask") && (
        <>
          <div>
            <p className="text-sm font-medium">{mode === "points_subtask" ? "Aufgaben und Teilaufgaben" : "Aufgaben"}</p>
            <p className="text-xs text-muted-foreground">
              Gesamt-, Aufgaben- und Teilgebietssummen werden berechnet und sind nicht editierbar.
            </p>
          </div>
          <TaskStructureEditor project={project} setProject={setProject} embedded />
          <SubAreasEditor project={project} setProject={setProject} maxFromTasks />
        </>
      )}
      {mode === "sta_criteria" && <StaCriteriaEditor project={project} setProject={setProject} />}
      {mode === "sta_manual" && (
        <p className="text-sm text-muted-foreground">
          Keine Struktur nötig: Die Note wird je Person direkt in der Notenübersicht eingetragen.
        </p>
      )}
      {(mode === "portfolio_direct" || mode === "portfolio_criteria") && (
        <PortfolioStructureEditor project={project} setProject={setProject} />
      )}
      <StructureTemplateBar project={project} setProject={setProject} />
    </div>
  );
}
