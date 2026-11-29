import type { ExamProject } from "@/lib/types";
import { isPortfolioExam, supportsStudentGroups } from "@/lib/types";
import { assessmentModeOf, currentTarget, targetLabel } from "@/lib/grades/assessment-model";
import { resolveComponentCriteriaScale } from "@/lib/grades/portfolio";
import { staCriteriaMixedScales } from "@/lib/grades/sta-criteria";
import { examUsesGradeScenarios } from "@/lib/grades/scenarios";
import { BONUS_MODE_LABELS, getBonusConfig, supportsGradeBonus } from "@/lib/grades/bonus";
import { sumMaxPoints, taskGroups } from "@/lib/grades/task-structure";
import { portfolioAllowsCompensation } from "@/lib/grades/portfolio";

/**
 * Schritte des Bewertungsaufbaus mit Status und Kurzinfo
 * (Seite „Bewertungsaufbau“, Seitenleiste, Workflow).
 */
export type SetupStepId = "form" | "struktur" | "berechnung" | "personen" | "zusammenfassung";

export type SetupStep = {
  id: SetupStepId;
  title: string;
  done: boolean;
  summary: string;
};

function num(n: number): string {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

function structureStatus(project: ExamProject): { done: boolean; summary: string } {
  const mode = assessmentModeOf(project);
  switch (mode) {
    case "moodle": {
      const q = project.questionDefs?.length ?? 0;
      return {
        done: true,
        summary: `${project.subAreas.length} Teilgebiet(e)${q > 0 ? ` · ${q} Fragen aus Moodle` : " · Fragen kommen mit dem Import"}`,
      };
    }
    case "points_total":
      return project.gradeSchema.maxPoints > 0
        ? { done: true, summary: `Maximal ${num(project.gradeSchema.maxPoints)} Punkte` }
        : { done: false, summary: "Maximalpunkte fehlen" };
    case "points_task":
    case "points_subtask": {
      const defs = project.questionDefs ?? [];
      if (defs.length === 0) return { done: false, summary: "Noch keine Aufgaben angelegt" };
      const g = taskGroups(defs).length;
      return {
        done: true,
        summary: `${g} Aufgabe(n)${mode === "points_subtask" ? `, ${defs.length} Teilaufgaben` : ""} · maximal ${num(sumMaxPoints(defs))} Punkte`,
      };
    }
    case "sta_criteria": {
      const active = (project.criteria ?? []).filter((c) => c.weight > 0);
      if (active.length === 0) return { done: false, summary: "Noch keine Kriterien" };
      if (staCriteriaMixedScales(project.criteria)) return { done: false, summary: "Kriterien nutzen unterschiedliche Skalen" };
      return { done: true, summary: `${active.length} Kriterien` };
    }
    case "sta_manual":
      return { done: true, summary: "Keine Struktur nötig" };
    case "portfolio_direct":
    case "portfolio_criteria": {
      const comps = project.portfolioComponents ?? [];
      if (comps.length === 0) return { done: false, summary: "Noch keine Teilleistungen" };
      if (mode === "portfolio_criteria") {
        const missing = comps.filter((c) => {
          const active = (c.criteria ?? []).filter((k) => k.weight > 0);
          if (active.length === 0) return true;
          return resolveComponentCriteriaScale(c) === "points" && active.some((k) => !(k.maxPoints && k.maxPoints > 0));
        });
        if (missing.length > 0) {
          return { done: false, summary: `Kriterien fehlen bei ${missing.map((c) => c.code || c.name).join(", ")}` };
        }
        const n = comps.reduce((s, c) => s + (c.criteria?.length ?? 0), 0);
        return { done: true, summary: `${comps.length} Teilleistung(en) · ${n} Kriterien` };
      }
      return { done: true, summary: `${comps.length} Teilleistung(en) mit direkter Teilnote` };
    }
  }
}

function calculationStatus(project: ExamProject): { done: boolean; summary: string } {
  const parts: string[] = [];
  let done = true;
  if (isPortfolioExam(project.examType)) {
    const comps = project.portfolioComponents ?? [];
    const total = comps.reduce((s, c) => s + (c.weight > 0 ? c.weight : 0), 0);
    if (total <= 0) {
      done = false;
      parts.push("Gewichte fehlen");
    } else {
      parts.push(
        `Gewichte ${comps
          .filter((c) => c.weight > 0)
          .map((c) => `${num((c.weight / total) * 100)} %`)
          .join(" / ")}`
      );
    }
    parts.push(portfolioAllowsCompensation(project) ? "Ausgleich möglich" : "kein Ausgleich");
  }
  if (examUsesGradeScenarios(project)) {
    const s = project.gradeSchema;
    parts.push(
      `Bestehen ab ${num(s.passThreshold)} von ${num(s.maxPoints)}${
        s.maxPoints > 0 ? ` (${num((s.passThreshold / s.maxPoints) * 100)} %)` : ""
      }`
    );
  }
  if (supportsGradeBonus(project)) {
    parts.push(BONUS_MODE_LABELS[getBonusConfig(project).mode]);
  }
  return { done, summary: parts.join(" · ") };
}

function peopleStatus(project: ExamProject): { done: boolean; summary: string } {
  const parts: string[] = [];
  let done = true;
  if (isPortfolioExam(project.examType) && project.portfolioPerLecturerGrading) {
    const n = (project.lecturers ?? []).filter((l) => l.trim()).length;
    if (n === 0) {
      done = false;
      parts.push("Teilnoten je Dozent, aber keine Dozenten");
    } else {
      parts.push(`Teilnoten je Dozent (${n})`);
    }
  }
  const g = project.studentGroups?.length ?? 0;
  parts.push(g > 0 ? `${g} Gruppe(n)` : "keine Gruppen");
  return { done, summary: parts.join(" · ") };
}

export function showsPeopleStep(project: ExamProject): boolean {
  return supportsStudentGroups(project.examType);
}

export function buildSetupSteps(project: ExamProject): SetupStep[] {
  const st = structureStatus(project);
  const calc = calculationStatus(project);
  const steps: SetupStep[] = [
    { id: "form", title: "Prüfungsform und Bewertungsart", done: true, summary: targetLabel(currentTarget(project)) },
    { id: "struktur", title: "Struktur", done: st.done, summary: st.summary },
    { id: "berechnung", title: "Notenberechnung", done: calc.done, summary: calc.summary },
  ];
  if (showsPeopleStep(project)) {
    const pp = peopleStatus(project);
    steps.push({
      id: "personen",
      title: isPortfolioExam(project.examType) ? "Prüfer und Gruppen" : "Gruppen",
      done: pp.done,
      summary: pp.summary,
    });
  }
  const allDone = steps.every((s) => s.done);
  steps.push({
    id: "zusammenfassung",
    title: "Zusammenfassung",
    done: allDone,
    summary: allDone ? "So wird die Note berechnet – mit Rechenbeispiel" : "Erst die offenen Schritte abschließen",
  });
  return steps;
}

/** Bewertungsaufbau vollständig (für Workflow und Seitenleiste) */
export function setupComplete(project: ExamProject): boolean {
  return buildSetupSteps(project).every((s) => s.done);
}
