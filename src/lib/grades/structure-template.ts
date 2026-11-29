import type {
  AssessmentMode,
  AssessmentStructure,
  ExamProject,
  ExamType,
} from "@/lib/types";
import {
  assessmentModeOf,
  examFormOf,
  targetLabel,
} from "@/lib/grades/assessment-model";
import {
  type ChangePlan,
  buildArchiveEntry,
  countPeopleWithModeValues,
  formatArchiveDate,
  KEEP_ALWAYS,
  putArchive,
  VALUE_FIELDS,
} from "@/lib/grades/assessment-change";
import { currentTarget } from "@/lib/grades/assessment-model";

/**
 * Strukturvorlage: Prüfungsform, Bewertungsart und Struktur einer Prüfung
 * (Teilleistungen, Kriterien, Aufgaben, Gewichte, Notenschlüssel) –
 * ohne Personen und Werte. Austausch über andere Prüfung oder .json-Datei.
 */
export const STRUCTURE_TEMPLATE_KIND = "examgrade-bewertungsaufbau";

export interface StructureTemplate {
  kind: typeof STRUCTURE_TEMPLATE_KIND;
  version: 1;
  name: string;
  exportedAt: string;
  examType: ExamType;
  mode: AssessmentMode;
  structure: AssessmentStructure;
}

export function extractStructureTemplate(project: ExamProject): StructureTemplate {
  return {
    kind: STRUCTURE_TEMPLATE_KIND,
    version: 1,
    name: [project.name, project.semester].filter(Boolean).join(" · "),
    exportedAt: new Date().toISOString(),
    examType: project.examType,
    mode: assessmentModeOf(project),
    structure: structuredClone({
      subAreas: project.subAreas,
      questionDefs: project.questionDefs,
      criteria: project.criteria,
      portfolioComponents: project.portfolioComponents,
      pointsEntryMode: project.pointsEntryMode,
      portfolioCriteriaMode: project.portfolioCriteriaMode,
      portfolioPerLecturerGrading: project.portfolioPerLecturerGrading,
      portfolioAllowCompensation: project.portfolioAllowCompensation,
      gradeScenarios: project.gradeScenarios,
      activeScenarioId: project.activeScenarioId,
      gradeSchema: project.gradeSchema,
      bonus: project.bonus,
      moodlePointsRoundStep: project.moodlePointsRoundStep,
    }),
  };
}

export function templateLabel(t: StructureTemplate): string {
  return targetLabel({ form: examFormOf(t.examType), mode: t.mode });
}

/** Kurzinfo zur Vorlage („2 Teilleistungen, 7 Kriterien“) */
export function templateSummary(t: StructureTemplate): string {
  const s = t.structure;
  const parts: string[] = [templateLabel(t)];
  if (t.examType === "portfolio") {
    const comps = s.portfolioComponents ?? [];
    parts.push(`${comps.length} Teilleistung(en)`);
    if (s.portfolioCriteriaMode) {
      parts.push(`${comps.reduce((n, c) => n + (c.criteria?.length ?? 0), 0)} Kriterien`);
    }
  } else if (t.examType === "sta_criteria") {
    parts.push(`${s.criteria?.length ?? 0} Kriterien`);
  } else if ((s.questionDefs?.length ?? 0) > 0) {
    parts.push(`${s.questionDefs!.length} Aufgabe(n)`);
  }
  if (s.gradeSchema?.maxPoints) parts.push(`max. ${String(s.gradeSchema.maxPoints).replace(".", ",")}`);
  return parts.join(" · ");
}

export function parseStructureTemplate(text: string): StructureTemplate {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Die Datei ist kein gültiges JSON.");
  }
  const t = raw as Partial<StructureTemplate>;
  if (!t || t.kind !== STRUCTURE_TEMPLATE_KIND || t.version !== 1) {
    throw new Error("Keine ExamGrade-Vorlage für den Bewertungsaufbau.");
  }
  if (!t.examType || !t.mode || !t.structure?.gradeSchema || !Array.isArray(t.structure.subAreas)) {
    throw new Error("Die Vorlage ist unvollständig.");
  }
  return t as StructureTemplate;
}

export function structureTemplateFilename(t: StructureTemplate): string {
  const base = t.name.replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "") || "Vorlage";
  return `Bewertungsaufbau_${base}.json`;
}

/** Wie viele Personen haben Bewertungswerte, die beim Übernehmen archiviert werden? */
export function peopleAffectedByTemplate(project: ExamProject): number {
  return countPeopleWithModeValues(project, assessmentModeOf(project));
}

/**
 * Vorlage übernehmen: Prüfungsform, Bewertungsart und Struktur werden ersetzt.
 * Vorhandene Bewertungswerte werden vorher archiviert; Teilnehmer bleiben.
 */
export function applyStructureTemplate(project: ExamProject, t: StructureTemplate): ExamProject {
  const s = structuredClone(t.structure);
  const archiveEntry = hasAnyValues(project)
    ? putArchive(
        project.assessmentArchive,
        buildArchiveEntry(project, `Vorlage „${t.name}“ übernommen`)
      )
    : project.assessmentArchive;
  const points = project.points.map((rec) => {
    const next = { ...rec } as Record<string, unknown>;
    for (const f of VALUE_FIELDS) delete next[f];
    return { ...next, bySubArea: {}, totalPoints: null } as typeof rec;
  });
  return {
    ...project,
    examType: t.examType,
    subAreas: s.subAreas,
    questionDefs: s.questionDefs ?? [],
    criteria: s.criteria,
    portfolioComponents: s.portfolioComponents,
    pointsEntryMode: s.pointsEntryMode,
    portfolioCriteriaMode: s.portfolioCriteriaMode,
    portfolioPerLecturerGrading: s.portfolioPerLecturerGrading,
    portfolioAllowCompensation: s.portfolioAllowCompensation,
    gradeScenarios: s.gradeScenarios,
    activeScenarioId: s.activeScenarioId,
    gradeSchema: s.gradeSchema,
    bonus: s.bonus,
    moodlePointsRoundStep: s.moodlePointsRoundStep ?? project.moodlePointsRoundStep,
    subAreaMappingConfirmedAt: (s.questionDefs?.length ?? 0) > 0 ? new Date().toISOString() : undefined,
    points,
    assessmentArchive: archiveEntry,
  };
}

/** Vorschau für den Wechsel-Assistenten */
export function planStructureTemplate(project: ExamProject, t: StructureTemplate): ChangePlan {
  const from = currentTarget(project);
  const to = { form: examFormOf(t.examType), mode: t.mode };
  const affected = countPeopleWithModeValues(project, from.mode);
  const withValues = hasAnyValues(project);
  return {
    from,
    to,
    fromLabel: targetLabel(from),
    toLabel: targetLabel(to),
    sameForm: from.form === to.form,
    affected,
    keep: KEEP_ALWAYS,
    convert: [`Struktur aus „${t.name}“: ${templateSummary(t)}.`],
    archive: withValues
      ? [
          `Bisherige Bewertungswerte${affected > 0 ? ` von ${affected} Person(en)` : ""} und die Struktur werden archiviert und bleiben wiederherstellbar.`,
        ]
      : [],
    warnings: project.gradesExportedAt
      ? [
          `Noten wurden am ${formatArchiveDate(project.gradesExportedAt)} exportiert. Nach dem Übernehmen müssen sie neu gemeldet werden.`,
        ]
      : [],
    needsConfirmation: withValues || project.gradesExportedAt != null,
    exportedAt: project.gradesExportedAt,
  };
}

export function hasAnyValues(project: ExamProject): boolean {
  return project.points.some((r) =>
    VALUE_FIELDS.some((f) => {
      const v = r[f];
      if (v == null) return false;
      if (typeof v === "object") return Object.keys(v).length > 0;
      return true;
    })
  );
}
