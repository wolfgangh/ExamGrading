import type {
  AssessmentMode,
  ExamProject,
  ExamType,
  PointsEntryMode,
} from "@/lib/types";
import { getPointsEntryMode } from "@/lib/grades/task-structure";

/**
 * Prüfungsform und Bewertungsart (siehe GLOSSARY.md).
 *
 * Prüfungsform = Art der Prüfung laut Modulbeschreibung.
 * Bewertungsart = wie innerhalb der Prüfungsform bewertet wird.
 * Intern bildet `examType` beides ab (StA: sta_criteria / sta_manual),
 * dazu `pointsEntryMode` (Klausur/Sonstige) und `portfolioCriteriaMode`.
 */
export type ExamForm = "elektr_p" | "the" | "written" | "sta" | "portfolio" | "other";

export const EXAM_FORMS: ExamForm[] = ["elektr_p", "the", "written", "sta", "portfolio", "other"];

export const EXAM_FORM_LABELS: Record<ExamForm, string> = {
  elektr_p: "Elektronische Prüfung (elektrP)",
  the: "Take-Home-Exam (THE)",
  written: "Klausur",
  sta: "Studienarbeit (StA)",
  portfolio: "Portfolio",
  other: "Sonstige",
};

export const EXAM_FORM_SHORT: Record<ExamForm, string> = {
  elektr_p: "elektrP",
  the: "THE",
  written: "Klausur",
  sta: "Studienarbeit",
  portfolio: "Portfolio",
  other: "Sonstige",
};

export const EXAM_FORM_HINTS: Record<ExamForm, string> = {
  elektr_p: "Vor Ort in Moodle, Antritt und Punkte aus Moodle",
  the: "Take-Home in Moodle, Antritt und Punkte aus Moodle",
  written: "Punkte gesamt oder je Aufgabe, Notenschlüssel",
  sta: "Studienarbeit über Kriterien oder mit direkter Note",
  portfolio: "Teilleistungen mit gewichteten Teilnoten",
  other: "Punkte wie bei der Klausur, frei benennbar",
};

export const ASSESSMENT_MODE_LABELS: Record<AssessmentMode, string> = {
  moodle: "Moodle-Punkte",
  points_total: "Nur Gesamtpunkte",
  points_task: "Punkte je Aufgabe",
  points_subtask: "Punkte je Teilaufgabe",
  sta_criteria: "Über Kriterien",
  sta_manual: "Manuelle Note",
  portfolio_direct: "Direkte Teilnote",
  portfolio_criteria: "Über Kriterien",
};

export const ASSESSMENT_MODE_HINTS: Record<AssessmentMode, string> = {
  moodle: "Punkte je Frage aus dem Moodle-Import; Note über den Notenschlüssel.",
  points_total: "Eine Punktzahl je Person (ggf. je Teilgebiet).",
  points_task: "Punkte je Aufgabe A1, A2, …; die Summe wird berechnet.",
  points_subtask: "Punkte je Teilaufgabe 1a, 1b, …; Aufgaben- und Gesamtsumme werden berechnet.",
  sta_criteria: "Gewichtete Kriterien (Punkte, Prozent oder Note) ergeben die Note.",
  sta_manual: "Die Note wird je Person direkt eingetragen.",
  portfolio_direct: "Je Teilleistung wird eine Teilnote 1,0–5,0 eingetragen.",
  portfolio_criteria: "Je Teilleistung gewichtete Kriterien; daraus wird die Teilnote berechnet.",
};

export function examFormOf(examType: ExamType): ExamForm {
  if (examType === "sta_criteria" || examType === "sta_manual") return "sta";
  return examType;
}

export function modesForForm(form: ExamForm): AssessmentMode[] {
  switch (form) {
    case "elektr_p":
    case "the":
      return ["moodle"];
    case "written":
    case "other":
      return ["points_total", "points_task", "points_subtask"];
    case "sta":
      return ["sta_criteria", "sta_manual"];
    case "portfolio":
      return ["portfolio_direct", "portfolio_criteria"];
  }
}

/** Standard-Bewertungsart einer neu gewählten Prüfungsform */
export function defaultModeForForm(form: ExamForm): AssessmentMode {
  switch (form) {
    case "elektr_p":
    case "the":
      return "moodle";
    case "written":
    case "other":
      return "points_task";
    case "sta":
      return "sta_criteria";
    case "portfolio":
      return "portfolio_direct";
  }
}

export function examTypeFor(form: ExamForm, mode: AssessmentMode): ExamType {
  if (form === "sta") return mode === "sta_manual" ? "sta_manual" : "sta_criteria";
  return form;
}

export function pointsEntryModeOf(mode: AssessmentMode): PointsEntryMode | undefined {
  if (mode === "points_total") return "total";
  if (mode === "points_task") return "task";
  if (mode === "points_subtask") return "subtask";
  return undefined;
}

/** Aktuelle Bewertungsart eines Projekts */
export function assessmentModeOf(
  project: Pick<
    ExamProject,
    "examType" | "pointsEntryMode" | "questionDefs" | "portfolioCriteriaMode"
  >
): AssessmentMode {
  switch (project.examType) {
    case "elektr_p":
    case "the":
      return "moodle";
    case "sta_criteria":
      return "sta_criteria";
    case "sta_manual":
      return "sta_manual";
    case "portfolio":
      return project.portfolioCriteriaMode === true ? "portfolio_criteria" : "portfolio_direct";
    case "written":
    case "other": {
      const m = getPointsEntryMode(project);
      return m === "total" ? "points_total" : m === "subtask" ? "points_subtask" : "points_task";
    }
  }
}

export type AssessmentTarget = { form: ExamForm; mode: AssessmentMode };

export function currentTarget(project: ExamProject): AssessmentTarget {
  return { form: examFormOf(project.examType), mode: assessmentModeOf(project) };
}

/** Anzeige „Portfolio – Über Kriterien“ */
export function targetLabel(t: AssessmentTarget): string {
  const modes = modesForForm(t.form);
  if (modes.length <= 1) return EXAM_FORM_SHORT[t.form];
  return `${EXAM_FORM_SHORT[t.form]} – ${ASSESSMENT_MODE_LABELS[t.mode]}`;
}
