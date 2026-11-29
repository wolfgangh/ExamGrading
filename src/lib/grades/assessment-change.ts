import { createId } from "@/lib/id";
import type {
  ArchivedPersonValues,
  AssessmentArchiveEntry,
  AssessmentMode,
  AssessmentStructure,
  ExamProject,
  ExamType,
  PointsRecord,
  PortfolioComponent,
  QuestionDef,
} from "@/lib/types";
import { isHisManualAssessmentExam } from "@/lib/types";
import {
  type AssessmentTarget,
  type ExamForm,
  ASSESSMENT_MODE_LABELS,
  EXAM_FORM_SHORT,
  currentTarget,
  defaultModeForForm,
  examFormOf,
  examTypeFor,
  modesForForm,
  pointsEntryModeOf,
  targetLabel,
} from "@/lib/grades/assessment-model";
import {
  createDefaultScenarios,
  ensurePortfolioScenarios,
} from "@/lib/grades/scenarios";
import {
  defaultPortfolioComponents,
  disabledCriteriaForGroup,
  effectivePortfolioGrades,
  gradeFromUnitAvg,
  resolveComponentCriteriaScale,
  unitAvgFromCriterionValues,
  withComponentCriteriaScale,
} from "@/lib/grades/portfolio";
import {
  computeStaFinalGrade,
  defaultCriteriaForPortfolioComponent,
  defaultStaCriteria,
  staCriteriaScale,
} from "@/lib/grades/sta-criteria";
import { recomputePointsRecord } from "@/lib/grades/points-total";
import { supportsBonusPoints, supportsGradeBonus } from "@/lib/grades/bonus";
import { DEFAULT_MOODLE_ROUND_STEP } from "@/lib/grades/round-half-points";
import { normalizeMatriculation } from "@/lib/matching/matriculation";

const matKey = (m: string): string => normalizeMatriculation(m) ?? String(m).trim();

/**
 * Wechsel von Bewertungsart und Prüfungsform.
 *
 * Grundsatz: Was sich eindeutig ableiten lässt, wird übernommen; alles andere
 * wird archiviert (je Bewertungsart der letzte Stand) und lässt sich
 * wiederherstellen. Teilnehmer, Antritt, Gruppen, Dozenten, Kommentare,
 * Nicht angetreten und Bonusberechtigungen bleiben immer erhalten.
 */

/** Bewertungswerte einer Person – werden beim Wechsel archiviert */
export const VALUE_FIELDS = [
  "byQuestion",
  "bySubArea",
  "totalPoints",
  "criterionValues",
  "portfolioGrades",
  "portfolioGradesByLecturer",
  "portfolioCriterionValues",
  "portfolioCriterionValuesByLecturer",
  "gradeOverride",
  "previousGrade",
  "needsGrading",
  "secondCorrectionPoints",
  "secondCorrectionNotes",
] as const satisfies readonly (keyof ArchivedPersonValues)[];


function hasNumber(obj: Record<string, number | null | undefined> | undefined): boolean {
  return Object.values(obj ?? {}).some((v) => v != null && Number.isFinite(v));
}

function hasNested(obj: Record<string, Record<string, unknown>> | undefined): boolean {
  return Object.values(obj ?? {}).some((inner) =>
    Object.values(inner ?? {}).some((v) =>
      v != null && typeof v === "object"
        ? hasNumber(v as Record<string, number | null>)
        : typeof v === "number" && Number.isFinite(v)
    )
  );
}

/** Hat die Person Werte der angegebenen Bewertungsart? */
export function recordHasModeValues(rec: PointsRecord, mode: AssessmentMode): boolean {
  switch (mode) {
    case "moodle":
    case "points_total":
    case "points_task":
    case "points_subtask":
      return hasNumber(rec.byQuestion) || rec.totalPoints != null || hasNumber(rec.bySubArea);
    case "sta_criteria":
      return hasNumber(rec.criterionValues);
    case "sta_manual":
      return rec.gradeOverride != null;
    case "portfolio_direct":
      return hasNumber(rec.portfolioGrades) || hasNested(rec.portfolioGradesByLecturer);
    case "portfolio_criteria":
      return (
        hasNested(rec.portfolioCriterionValues) ||
        hasNested(rec.portfolioCriterionValuesByLecturer as Record<string, Record<string, unknown>>)
      );
  }
}

export function countPeopleWithModeValues(project: ExamProject, mode: AssessmentMode): number {
  return project.points.filter((r) => recordHasModeValues(r, mode)).length;
}

function pickValues(rec: PointsRecord): ArchivedPersonValues {
  const out: ArchivedPersonValues = {};
  for (const f of VALUE_FIELDS) {
    const v = rec[f];
    if (v !== undefined) (out as Record<string, unknown>)[f] = structuredClone(v);
  }
  return out;
}

function stripValues(rec: PointsRecord): PointsRecord {
  const next = { ...rec } as PointsRecord & Record<string, unknown>;
  for (const f of VALUE_FIELDS) delete next[f];
  return { ...next, bySubArea: {}, totalPoints: null } as PointsRecord;
}

function structureOf(project: ExamProject): AssessmentStructure {
  return structuredClone({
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
    subAreaMappingConfirmedAt: project.subAreaMappingConfirmedAt,
  });
}

export function buildArchiveEntry(project: ExamProject, reason: string): AssessmentArchiveEntry {
  const mode = currentTarget(project).mode;
  const values: Record<string, ArchivedPersonValues> = {};
  for (const rec of project.points) {
    const v = pickValues(rec);
    if (Object.keys(v).length > 0) values[matKey(rec.matriculationNumber)] = v;
  }
  return {
    mode,
    examType: project.examType,
    archivedAt: new Date().toISOString(),
    reason,
    personCount: countPeopleWithModeValues(project, mode),
    structure: structureOf(project),
    values,
  };
}

/** Archiv-Eintrag zu einer Bewertungsart (falls vorhanden) */
export function archiveEntryFor(
  project: ExamProject,
  mode: AssessmentMode
): AssessmentArchiveEntry | undefined {
  return (project.assessmentArchive ?? []).find((e) => e.mode === mode);
}

export function putArchive(
  archive: AssessmentArchiveEntry[] | undefined,
  entry: AssessmentArchiveEntry | null,
  removeMode?: AssessmentMode
): AssessmentArchiveEntry[] | undefined {
  let list = (archive ?? []).filter((e) => e.mode !== removeMode);
  if (entry) list = [...list.filter((e) => e.mode !== entry.mode), entry];
  return list.length > 0 ? list : undefined;
}

// ——— Struktur-Standardwerte ————————————————————————————————

function gesamtSubArea(maxPoints = 100) {
  return [{ id: createId("sa"), name: "Gesamt", code: "G", maxPoints }];
}

function withDefaultScenarios(project: ExamProject, maxPoints: number): ExamProject {
  const scenarios = createDefaultScenarios(maxPoints);
  return {
    ...project,
    gradeScenarios: scenarios,
    activeScenarioId: scenarios[0].id,
    gradeSchema: scenarios[0].schema,
  };
}

function ensurePortfolioCriteria(project: ExamProject): ExamProject {
  const comps = (project.portfolioComponents ?? []).map((pc, idx) => {
    if (pc.criteria?.length) {
      return withComponentCriteriaScale(pc, resolveComponentCriteriaScale(pc));
    }
    return withComponentCriteriaScale(
      { ...pc, criteria: defaultCriteriaForPortfolioComponent(pc, idx, createId) },
      "points"
    );
  });
  return ensurePortfolioScenarios({
    ...project,
    portfolioComponents: comps,
    portfolioCriteriaMode: true,
  });
}

/** Leere Standardstruktur für eine Prüfungsform / Bewertungsart */
function applyDefaultStructure(
  project: ExamProject,
  prevType: ExamType,
  target: AssessmentTarget
): ExamProject {
  const examType = examTypeFor(target.form, target.mode);
  let next: ExamProject = {
    ...project,
    examType,
    questionDefs: [],
    pointsEntryMode: pointsEntryModeOf(target.mode),
    subAreaMappingConfirmedAt: undefined,
  };
  const fromHisManual = isHisManualAssessmentExam(prevType);
  const toHisManual = isHisManualAssessmentExam(examType);

  if (toHisManual) {
    next.subAreas = gesamtSubArea(100);
    next = withDefaultScenarios(next, 100);
  } else if (fromHisManual) {
    next.subAreas = gesamtSubArea(90);
    next = withDefaultScenarios(next, 90);
  } else {
    const max = next.subAreas.reduce((s, sa) => s + sa.maxPoints, 0) || 90;
    next = withDefaultScenarios(next, max);
  }

  if (target.form === "elektr_p" || target.form === "the") {
    next.moodlePointsRoundStep = next.moodlePointsRoundStep ?? DEFAULT_MOODLE_ROUND_STEP;
  }
  if (examType === "sta_criteria") {
    next.criteria = next.criteria?.length ? next.criteria : defaultStaCriteria(createId);
  }
  if (examType === "portfolio") {
    next.portfolioComponents = next.portfolioComponents?.length
      ? next.portfolioComponents
      : defaultPortfolioComponents(createId);
    next.portfolioCriteriaMode = target.mode === "portfolio_criteria";
    if (next.portfolioCriteriaMode) next = ensurePortfolioCriteria(next);
  } else {
    next.portfolioCriteriaMode = undefined;
  }
  return next;
}

// ——— Umrechnungen ———————————————————————————————————————————

type Conversion = {
  /** Kurzbeschreibung für die Vorschau */
  convert: string[];
  /** verlustfrei → kein Archiv nötig */
  lossless?: boolean;
  run: (project: ExamProject) => ExamProject;
};

function mapPoints(project: ExamProject, fn: (rec: PointsRecord) => PointsRecord): ExamProject {
  return { ...project, points: project.points.map(fn) };
}

function groupIdOf(project: ExamProject, mat: string): string | null {
  return project.students[matKey(mat)]?.groupId ?? null;
}

/** Portfolio: Kriterien → direkte Teilnote */
function portfolioCriteriaToDirect(project: ExamProject): ExamProject {
  const comps = project.portfolioComponents ?? [];
  const lecturers = (project.lecturers ?? []).map((l) => l.trim()).filter(Boolean);
  const perLecturer = project.portfolioPerLecturerGrading === true && lecturers.length > 0;
  const schema = project.gradeSchema;
  const next = mapPoints(project, (rec) => {
    const groupId = groupIdOf(project, rec.matriculationNumber);
    const grades = effectivePortfolioGrades(project, rec, { groupId, schema });
    const portfolioGrades: Record<string, number | null> = {};
    for (const c of comps) portfolioGrades[c.id] = grades[c.id] ?? null;
    let byLecturer: PointsRecord["portfolioGradesByLecturer"];
    if (perLecturer) {
      byLecturer = {};
      for (const c of comps) {
        const scale = resolveComponentCriteriaScale(c);
        const crits = (c.criteria ?? []).map((k) => ({ ...k, scale }));
        const disabled = disabledCriteriaForGroup(project, groupId, c.id);
        const per: Record<string, number | null> = {};
        for (const name of lecturers) {
          const u = unitAvgFromCriterionValues(
            rec.portfolioCriterionValuesByLecturer?.[c.id]?.[name],
            crits,
            { disabledCriterionIds: disabled }
          );
          per[name] = u == null ? null : gradeFromUnitAvg(u, scale, schema);
        }
        byLecturer[c.id] = per;
      }
    }
    const r = { ...rec } as PointsRecord;
    delete r.portfolioCriterionValues;
    delete r.portfolioCriterionValuesByLecturer;
    return {
      ...r,
      portfolioGrades,
      ...(byLecturer ? { portfolioGradesByLecturer: byLecturer } : {}),
    };
  });
  return { ...next, portfolioCriteriaMode: false };
}

/** Portfolio: direkte Teilnote → Kriterien (Teilnoten archiviert) */
function portfolioDirectToCriteria(project: ExamProject): ExamProject {
  const next = mapPoints(project, (rec) => {
    const r = { ...rec } as PointsRecord;
    delete r.portfolioGrades;
    delete r.portfolioGradesByLecturer;
    return r;
  });
  return ensurePortfolioCriteria(next);
}

/** StA: Kriterien → manuelle Note */
function staCriteriaToManual(project: ExamProject): ExamProject {
  const criteria = project.criteria ?? [];
  const next = mapPoints(project, (rec) => {
    const computed = computeStaFinalGrade(rec.criterionValues, criteria, project.gradeSchema);
    const r = { ...rec } as PointsRecord;
    delete r.criterionValues;
    return {
      ...r,
      totalPoints: null,
      gradeOverride: rec.gradeOverride ?? computed ?? null,
    };
  });
  return { ...next, examType: "sta_manual" };
}

/** StA: manuelle Note → Kriterien (Noten archiviert) */
function staManualToCriteria(project: ExamProject): ExamProject {
  const next = mapPoints(project, (rec) => {
    const r = { ...rec } as PointsRecord;
    delete r.gradeOverride;
    delete r.previousGrade;
    return { ...r, totalPoints: null };
  });
  return {
    ...next,
    examType: "sta_criteria",
    criteria: next.criteria?.length ? next.criteria : defaultStaCriteria(createId),
  };
}

function nonNullSum(values: (number | null | undefined)[]): number | null {
  const nums = values.filter((v): v is number => v != null && Number.isFinite(v));
  if (nums.length === 0) return null;
  return Math.round(nums.reduce((s, v) => s + v, 0) * 100) / 100;
}

/** Klausur: je Teilaufgabe → je Aufgabe (Summe je Aufgabe) */
function subtaskToTask(project: ExamProject): ExamProject {
  const defs = project.questionDefs ?? [];
  const groups: { label: string; children: QuestionDef[] }[] = [];
  for (const d of defs) {
    const label = d.taskGroup?.trim() || d.label;
    let g = groups.find((x) => x.label === label);
    if (!g) {
      g = { label, children: [] };
      groups.push(g);
    }
    g.children.push(d);
  }
  const newDefs: QuestionDef[] = groups.map((g, i) => ({
    id: createId("q"),
    label: g.label,
    maxPoints: Math.round(g.children.reduce((s, d) => s + d.maxPoints, 0) * 100) / 100,
    orderIndex: i,
    subAreaId: g.children[0]?.subAreaId,
  }));
  const next = mapPoints(project, (rec) => {
    if (!rec.byQuestion) return rec;
    const byQuestion: Record<string, number | null> = {};
    groups.forEach((g, i) => {
      byQuestion[newDefs[i].id] = nonNullSum(g.children.map((d) => rec.byQuestion?.[d.id]));
    });
    return recomputePointsRecord({ ...rec, byQuestion }, newDefs, project.subAreas);
  });
  return { ...next, questionDefs: newDefs, pointsEntryMode: "task" };
}

/** Klausur: je Aufgabe → je Teilaufgabe (jede Aufgabe wird Teilaufgabe „a“) */
function taskToSubtask(project: ExamProject): ExamProject {
  const defs = project.questionDefs ?? [];
  const newDefs: QuestionDef[] = defs.map((d, i) => {
    const n = d.label.replace(/^A/i, "") || String(i + 1);
    return { ...d, label: `${n}a`, taskGroup: d.label, orderIndex: i };
  });
  return { ...project, questionDefs: newDefs, pointsEntryMode: "subtask" };
}

/** Klausur: Aufgaben → nur Gesamtpunkte (Summen bleiben) */
function taskToTotal(project: ExamProject): ExamProject {
  const next = mapPoints(project, (rec) => {
    const r = { ...rec } as PointsRecord;
    delete r.byQuestion;
    delete r.needsGrading;
    return r;
  });
  return { ...next, questionDefs: [], pointsEntryMode: "total", subAreaMappingConfirmedAt: undefined };
}

/** Klausur: Gesamtpunkte → Aufgaben (Gesamtpunkte archiviert) */
function totalToTask(project: ExamProject, mode: "task" | "subtask"): ExamProject {
  const next = mapPoints(project, (rec) => {
    const r = { ...rec } as PointsRecord;
    delete r.byQuestion;
    return { ...r, totalPoints: null, bySubArea: {} };
  });
  return { ...next, questionDefs: [], pointsEntryMode: mode };
}

/** StA (Kriterien) → Portfolio (Kriterien): die StA wird eine Teilleistung */
function staCriteriaToPortfolio(project: ExamProject): ExamProject {
  const criteria = structuredClone(project.criteria ?? []);
  const scale = staCriteriaScale(criteria) ?? "points";
  const pc: PortfolioComponent = withComponentCriteriaScale(
    { id: createId("pc"), name: "Studienarbeit", code: "StA", weight: 1, criteria },
    scale
  );
  const next = mapPoints(project, (rec) => {
    const r = { ...rec } as PointsRecord;
    const vals = rec.criterionValues;
    delete r.criterionValues;
    return {
      ...r,
      totalPoints: null,
      ...(vals && hasNumber(vals) ? { portfolioCriterionValues: { [pc.id]: { ...vals } } } : {}),
    };
  });
  return {
    ...next,
    examType: "portfolio",
    portfolioComponents: [pc],
    portfolioCriteriaMode: true,
  };
}

/** StA (manuell) → Portfolio (direkt): die Note wird Teilnote einer Teilleistung */
function staManualToPortfolio(project: ExamProject): ExamProject {
  const pc: PortfolioComponent = { id: createId("pc"), name: "Studienarbeit", code: "StA", weight: 1 };
  const next = mapPoints(project, (rec) => {
    const r = { ...rec } as PointsRecord;
    const g = rec.gradeOverride;
    delete r.gradeOverride;
    delete r.previousGrade;
    return { ...r, totalPoints: null, ...(g != null ? { portfolioGrades: { [pc.id]: g } } : {}) };
  });
  return {
    ...next,
    examType: "portfolio",
    portfolioComponents: [pc],
    portfolioCriteriaMode: false,
  };
}

/** Klausur / Sonstige → Portfolio (Kriterien): Klausur wird Teilleistung mit Punkte-Skala */
function pointsToPortfolio(project: ExamProject): ExamProject {
  const form = examFormOf(project.examType);
  const defs = project.questionDefs ?? [];
  const useTasks = (project.pointsEntryMode ?? "task") !== "total" && defs.length > 0;
  const max = project.gradeSchema.maxPoints;
  const criteria = useTasks
    ? defs.map((d) => ({
        id: d.id,
        name: d.taskGroup ? `${d.taskGroup} ${d.label}` : d.label,
        code: d.label,
        weight: d.maxPoints,
        scale: "points" as const,
        maxPoints: d.maxPoints,
      }))
    : [
        {
          id: createId("crit"),
          name: "Gesamtpunkte",
          code: "G",
          weight: max,
          scale: "points" as const,
          maxPoints: max,
        },
      ];
  const pc: PortfolioComponent = {
    id: createId("pc"),
    name: EXAM_FORM_SHORT[form],
    code: form === "written" ? "KL" : "TL1",
    weight: 1,
    criteriaScale: "points",
    criteria,
  };
  const next = mapPoints(project, (rec) => {
    const hasAny = hasNumber(rec.byQuestion) || rec.totalPoints != null;
    const r = { ...rec } as PointsRecord;
    delete r.byQuestion;
    delete r.needsGrading;
    if (!hasAny) return { ...r, totalPoints: null, bySubArea: {} };
    const vals: Record<string, number | null> = {};
    if (useTasks) {
      for (const d of defs) {
        const v = rec.byQuestion?.[d.id];
        vals[d.id] = v != null && Number.isFinite(v) ? v : 0;
      }
    } else {
      vals[criteria[0].id] = rec.totalPoints ?? 0;
    }
    return {
      ...r,
      totalPoints: null,
      bySubArea: {},
      portfolioCriterionValues: { [pc.id]: vals },
    };
  });
  return {
    ...next,
    examType: "portfolio",
    questionDefs: [],
    pointsEntryMode: undefined,
    subAreaMappingConfirmedAt: undefined,
    subAreas: gesamtSubArea(max),
    portfolioComponents: [pc],
    portfolioCriteriaMode: true,
    // Notenszenarien bleiben: Teilnote = Erfüllung × Maximum → gleiche Note
  };
}

/**
 * Direkte Umrechnung von → nach, falls fachlich eindeutig.
 * Liefert null, wenn die Werte nur archiviert werden können.
 */
function conversionFor(
  from: AssessmentTarget,
  to: AssessmentTarget
): Conversion | null {
  const sameForm = from.form === to.form;
  const isPoints = (m: AssessmentMode) => m.startsWith("points_");

  // elektrP ↔ THE: gleiche Logik
  if (from.mode === "moodle" && to.mode === "moodle") {
    return {
      convert: ["Alle Punkte und Zuordnungen bleiben unverändert (gleiche Logik)."],
      lossless: true,
      run: (p) => ({ ...p, examType: examTypeFor(to.form, to.mode) }),
    };
  }
  // Klausur ↔ Sonstige: gleiche Logik, ggf. danach Erfassung wechseln
  if (isPoints(from.mode) && isPoints(to.mode) && !sameForm) {
    const inner = conversionFor({ form: to.form, mode: from.mode }, to);
    return {
      convert: ["Punkte und Aufgaben bleiben erhalten.", ...(inner?.convert ?? [])],
      lossless: inner ? inner.lossless : true,
      run: (p) => {
        const q = { ...p, examType: examTypeFor(to.form, from.mode) };
        return inner ? inner.run(q) : q;
      },
    };
  }

  if (sameForm) {
    const key = `${from.mode}>${to.mode}`;
    switch (key) {
      case "portfolio_criteria>portfolio_direct":
        return {
          convert: ["Die berechnete Teilnote je Teilleistung wird als direkte Teilnote übernommen."],
          run: portfolioCriteriaToDirect,
        };
      case "portfolio_direct>portfolio_criteria":
        return {
          convert: ["Kriterien sind danach leer; bitte neu bewerten."],
          run: portfolioDirectToCriteria,
        };
      case "sta_criteria>sta_manual":
        return {
          convert: ["Die berechnete Note wird als manuelle Note übernommen."],
          run: staCriteriaToManual,
        };
      case "sta_manual>sta_criteria":
        return {
          convert: ["Kriterien sind danach leer; bitte neu bewerten."],
          run: staManualToCriteria,
        };
      case "points_task>points_total":
      case "points_subtask>points_total":
        return {
          convert: ["Die Summe wird als Gesamtpunkte übernommen."],
          run: taskToTotal,
        };
      case "points_total>points_task":
      case "points_total>points_subtask":
        return {
          convert: ["Aufgaben sind danach leer; Struktur im nächsten Schritt anlegen."],
          run: (p) => totalToTask(p, to.mode === "points_subtask" ? "subtask" : "task"),
        };
      case "points_subtask>points_task":
        return {
          convert: ["Die Summe der Teilaufgaben wird als Punkte je Aufgabe übernommen."],
          run: subtaskToTask,
        };
      case "points_task>points_subtask":
        return {
          convert: ["Jede Aufgabe wird zur Teilaufgabe „a“; die Punkte bleiben."],
          lossless: true,
          run: taskToSubtask,
        };
    }
    return null;
  }

  if (to.form === "portfolio") {
    let base: Conversion | null = null;
    if (from.mode === "sta_criteria") {
      base = {
        convert: ["Die Kriterien der Studienarbeit werden eine Teilleistung „Studienarbeit“; die Werte bleiben."],
        run: staCriteriaToPortfolio,
      };
    } else if (from.mode === "sta_manual") {
      base = {
        convert: ["Die Studienarbeit wird eine Teilleistung; die Note wird Teilnote."],
        run: staManualToPortfolio,
      };
    } else if (isPoints(from.mode)) {
      base = {
        convert: [
          "Die Prüfung wird eine Teilleistung mit Punkte-Skala; Aufgaben werden Kriterien, die Punkte bleiben.",
          "Notenszenarien bleiben – die Teilnote entspricht der bisherigen Note.",
        ],
        run: pointsToPortfolio,
      };
    }
    if (!base) return null;
    const produced: AssessmentMode =
      from.mode === "sta_manual" ? "portfolio_direct" : "portfolio_criteria";
    if (produced === to.mode) return base;
    const inner = conversionFor({ form: "portfolio", mode: produced }, to);
    if (!inner) return base;
    return {
      convert: [...base.convert, ...inner.convert],
      run: (p) => inner.run(base!.run(p)),
    };
  }
  return null;
}

// ——— Vorschau und Durchführung ——————————————————————————————

export type ChangePlan = {
  from: AssessmentTarget;
  to: AssessmentTarget;
  fromLabel: string;
  toLabel: string;
  sameForm: boolean;
  /** Personen mit Bewertungswerten der bisherigen Bewertungsart */
  affected: number;
  keep: string[];
  convert: string[];
  archive: string[];
  warnings: string[];
  /** Archivierte Werte der Zielbewertungsart, die wiederhergestellt werden können */
  restorable?: { archivedAt: string; personCount: number };
  /** Es gehen Werte verloren bzw. werden archiviert → Dialog nötig */
  needsConfirmation: boolean;
  /** Noten wurden bereits exportiert → zusätzliche Bestätigung */
  exportedAt?: string;
};

export const KEEP_ALWAYS = [
  "Teilnehmerliste, Antritt und Nicht angetreten",
  "Gruppen, Dozenten, Kommentare und Bonusberechtigungen",
];

export function planAssessmentChange(
  project: ExamProject,
  to: AssessmentTarget,
  options?: { restore?: boolean }
): ChangePlan {
  const from = currentTarget(project);
  const conv = conversionFor(from, to);
  const affected = countPeopleWithModeValues(project, from.mode);
  const restorableEntry = to.mode !== from.mode ? archiveEntryFor(project, to.mode) : undefined;
  const restore = options?.restore !== false && restorableEntry != null;
  const sameForm = from.form === to.form;
  const archive: string[] = [];
  const convert: string[] = [];
  const warnings: string[] = [];

  if (restore) {
    convert.push(
      `Archivierte Werte „${ASSESSMENT_MODE_LABELS[to.mode]}“ vom ${formatDate(restorableEntry!.archivedAt)} werden wiederhergestellt (${restorableEntry!.personCount} Person(en)).`
    );
  } else if (conv) {
    convert.push(...conv.convert);
  } else {
    convert.push(
      sameForm
        ? "Die neue Bewertungsart startet leer."
        : `Neue Struktur mit Standardvorgaben für ${EXAM_FORM_SHORT[to.form]}.`
    );
  }
  const lossless = !restore && conv?.lossless === true;
  if (!lossless && (affected > 0 || !sameForm || hasStructure(project, from.mode))) {
    archive.push(
      affected > 0
        ? `Bisherige Werte „${targetLabel(from)}“ von ${affected} Person(en) und die Struktur werden archiviert und bleiben wiederherstellbar.`
        : `Die bisherige Struktur „${targetLabel(from)}“ wird archiviert.`
    );
  }
  const nextType = examTypeFor(to.form, to.mode);
  const bonusMode = project.bonus?.mode ?? "off";
  if (bonusMode !== "off" && !restore) {
    const probe = { ...project, examType: nextType };
    if (!supportsGradeBonus(probe)) {
      warnings.push("Der Bonus wird ausgeschaltet (bei manueller Note nicht möglich).");
    } else if (bonusMode === "points" && !supportsBonusPointsFor(nextType)) {
      warnings.push("Bonuspunkte sind hier nicht möglich; der Bonus wird auf „Notenbonus“ umgestellt.");
    }
  }
  if (project.gradesExportedAt) {
    warnings.push(
      `Noten wurden am ${formatDate(project.gradesExportedAt)} exportiert. Nach dem Wechsel müssen sie neu gemeldet werden.`
    );
  }
  return {
    from,
    to,
    fromLabel: targetLabel(from),
    toLabel: targetLabel(to),
    sameForm,
    affected,
    keep: sameForm ? KEEP_ALWAYS.slice(0, 2) : KEEP_ALWAYS,
    convert,
    archive,
    warnings,
    restorable: restorableEntry
      ? { archivedAt: restorableEntry.archivedAt, personCount: restorableEntry.personCount }
      : undefined,
    needsConfirmation:
      affected > 0 || archive.length > 0 || restorableEntry != null || project.gradesExportedAt != null,
    exportedAt: project.gradesExportedAt,
  };
}

function supportsBonusPointsFor(examType: ExamType): boolean {
  return examType === "written" || examType === "the" || examType === "elektr_p" || examType === "other";
}

function hasStructure(project: ExamProject, mode: AssessmentMode): boolean {
  if (mode.startsWith("points_") || mode === "moodle") return (project.questionDefs?.length ?? 0) > 0;
  return false;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function adjustBonus(project: ExamProject): ExamProject {
  const mode = project.bonus?.mode ?? "off";
  if (mode === "off") return project;
  if (!supportsGradeBonus(project)) return { ...project, bonus: { mode: "off" } };
  if (mode === "points" && !supportsBonusPoints(project)) {
    return { ...project, bonus: { mode: "grade" } };
  }
  return project;
}

function restoreFromArchive(
  project: ExamProject,
  entry: AssessmentArchiveEntry,
  examType: ExamType = entry.examType
): ExamProject {
  const s = structuredClone(entry.structure);
  const known = new Set(project.points.map((r) => matKey(r.matriculationNumber)));
  const points: PointsRecord[] = project.points.map((rec) => {
    const v = entry.values[matKey(rec.matriculationNumber)];
    const base = stripValues(rec);
    return v ? ({ ...base, ...structuredClone(v) } as PointsRecord) : base;
  });
  for (const [mat, v] of Object.entries(entry.values)) {
    if (known.has(mat)) continue;
    points.push({
      matriculationNumber: mat,
      bySubArea: {},
      totalPoints: null,
      source: "manual",
      ...structuredClone(v),
    } as PointsRecord);
  }
  return {
    ...project,
    examType,
    subAreas: s.subAreas,
    questionDefs: s.questionDefs,
    criteria: s.criteria ?? project.criteria,
    portfolioComponents: s.portfolioComponents ?? project.portfolioComponents,
    pointsEntryMode: s.pointsEntryMode,
    portfolioCriteriaMode: s.portfolioCriteriaMode,
    portfolioPerLecturerGrading: s.portfolioPerLecturerGrading,
    portfolioAllowCompensation: s.portfolioAllowCompensation,
    gradeScenarios: s.gradeScenarios,
    activeScenarioId: s.activeScenarioId,
    gradeSchema: s.gradeSchema,
    bonus: s.bonus,
    moodlePointsRoundStep: s.moodlePointsRoundStep ?? project.moodlePointsRoundStep,
    subAreaMappingConfirmedAt: s.subAreaMappingConfirmedAt,
    points,
  };
}

/**
 * Wechsel durchführen. `restore` (Standard: an) stellt archivierte Werte der
 * Zielbewertungsart wieder her, falls vorhanden.
 */
export function applyAssessmentChange(
  project: ExamProject,
  to: AssessmentTarget,
  options?: { restore?: boolean }
): ExamProject {
  const from = currentTarget(project);
  if (from.form === to.form && from.mode === to.mode) return project;
  if (!modesForForm(to.form).includes(to.mode)) {
    throw new Error(`Bewertungsart ${to.mode} passt nicht zu ${to.form}`);
  }
  const plan = planAssessmentChange(project, to, options);
  const restoreEntry =
    options?.restore !== false ? archiveEntryFor(project, to.mode) : undefined;
  const conv = conversionFor(from, to);
  const lossless = !restoreEntry && conv?.lossless === true;
  const entry = lossless || plan.archive.length === 0
    ? null
    : buildArchiveEntry(project, `Wechsel zu ${targetLabel(to)}`);

  let next: ExamProject;
  if (restoreEntry) {
    next = restoreFromArchive(project, restoreEntry, examTypeFor(to.form, to.mode));
  } else if (conv) {
    next = conv.run(project);
  } else {
    next = applyDefaultStructure(
      mapPoints(project, (rec) => stripValues(rec)),
      project.examType,
      to
    );
  }
  next = adjustBonus(next);
  return {
    ...next,
    assessmentArchive: putArchive(project.assessmentArchive, entry, restoreEntry?.mode),
  };
}

/**
 * Vorgeschlagene Bewertungsart beim Wechsel der Prüfungsform: archivierte
 * Werte zuerst, dann eine Bewertungsart mit direkter Übernahme, sonst Standard.
 */
export function suggestedModeFor(project: ExamProject, form: ExamForm): AssessmentMode {
  const modes = modesForForm(form);
  const archived = modes.find((m) => archiveEntryFor(project, m) != null);
  if (archived) return archived;
  const from = currentTarget(project);
  if (form === "portfolio") {
    if (from.mode === "sta_manual") return "portfolio_direct";
    if (from.mode === "sta_criteria" || from.mode.startsWith("points_")) return "portfolio_criteria";
  }
  if (modes.includes(from.mode)) return from.mode;
  return defaultModeForForm(form);
}

/** Archiv-Eintrag endgültig löschen */
export function deleteArchiveEntry(project: ExamProject, mode: AssessmentMode): ExamProject {
  return { ...project, assessmentArchive: putArchive(project.assessmentArchive, null, mode) };
}

/** Ziel einer Wiederherstellung */
export function archiveTarget(entry: AssessmentArchiveEntry): AssessmentTarget {
  return { form: examFormOf(entry.examType), mode: entry.mode };
}

/** Vorschau: archivierte Werte wiederherstellen (auch in der aktuellen Bewertungsart) */
export function planRestoreArchive(project: ExamProject, entry: AssessmentArchiveEntry): ChangePlan {
  const to = archiveTarget(entry);
  const from = currentTarget(project);
  if (from.mode !== to.mode || from.form !== to.form) {
    return planAssessmentChange(project, to, { restore: true });
  }
  const affected = countPeopleWithModeValues(project, from.mode);
  return {
    from,
    to,
    fromLabel: targetLabel(from),
    toLabel: targetLabel(to),
    sameForm: true,
    affected,
    keep: KEEP_ALWAYS,
    convert: [
      `Archivierte Werte vom ${formatDate(entry.archivedAt)} werden wiederhergestellt (${entry.personCount} Person(en)).`,
    ],
    archive:
      affected > 0
        ? [`Die aktuellen Werte von ${affected} Person(en) werden stattdessen archiviert.`]
        : [],
    warnings: project.gradesExportedAt
      ? [
          `Noten wurden am ${formatDate(project.gradesExportedAt)} exportiert. Nach dem Wechsel müssen sie neu gemeldet werden.`,
        ]
      : [],
    restorable: { archivedAt: entry.archivedAt, personCount: entry.personCount },
    needsConfirmation: true,
    exportedAt: project.gradesExportedAt,
  };
}

/** Archivierte Werte wiederherstellen; der aktuelle Stand wird archiviert */
export function restoreArchiveEntry(project: ExamProject, mode: AssessmentMode): ExamProject {
  const entry = archiveEntryFor(project, mode);
  if (!entry) return project;
  const to = archiveTarget(entry);
  const from = currentTarget(project);
  if (from.mode !== to.mode || from.form !== to.form) {
    return applyAssessmentChange(project, to, { restore: true });
  }
  const current = buildArchiveEntry(project, "Ersetzt durch Wiederherstellung");
  const next = restoreFromArchive(project, entry);
  const without = putArchive(project.assessmentArchive, null, mode);
  return {
    ...next,
    assessmentArchive: putArchive(without, current.personCount > 0 ? current : null),
  };
}

export function archiveLabel(entry: AssessmentArchiveEntry): string {
  return targetLabel({ form: examFormOf(entry.examType), mode: entry.mode });
}

export function formatArchiveDate(iso: string): string {
  return formatDate(iso);
}

/** Export-Zeitpunkt setzen, ohne die Sicherung als veraltet zu markieren */
export function markGradesExported(project: ExamProject): ExamProject {
  const now = new Date().toISOString();
  const wasSynced =
    project.lastBackupSyncedUpdatedAt != null &&
    project.updatedAt === project.lastBackupSyncedUpdatedAt;
  return {
    ...project,
    gradesExportedAt: now,
    updatedAt: now,
    ...(wasSynced ? { lastBackupSyncedUpdatedAt: now } : {}),
  };
}

export type { ExamForm };
