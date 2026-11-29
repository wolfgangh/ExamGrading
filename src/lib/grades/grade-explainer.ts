import type {
  AssessmentCriterion,
  ExamProject,
  PointsRecord,
} from "@/lib/types";
import { assessmentModeOf } from "@/lib/grades/assessment-model";
import {
  computePortfolioComponentDetails,
  computePortfolioGradeForProject,
  computePortfolioRawAverageForProject,
  portfolioAllowsCompensation,
  resolveComponentCriteriaScale,
} from "@/lib/grades/portfolio";
import {
  CRITERION_SCALE_LABELS,
  computeCriteriaTotalPoints,
  computeStaFinalGrade,
  staCriteriaAllGradeScale,
  staCriteriaScale,
} from "@/lib/grades/sta-criteria";
import { calculateGrade } from "@/lib/grades/schema";
import { getActiveScenario } from "@/lib/grades/scenarios";
import { applyBonus, getBonusConfig } from "@/lib/grades/bonus";
import { getMoodlePointsRoundStep, moodleRoundStepLabel } from "@/lib/grades/round-half-points";
import { taskGroups, sumMaxPoints } from "@/lib/grades/task-structure";
import { normalizeMatriculation } from "@/lib/matching/matriculation";

const matKey = (m: string): string => normalizeMatriculation(m) ?? String(m).trim();
import { formatGrade } from "@/lib/utils";

/**
 * Klartext-Erklärung „So wird die Note berechnet“ und ein Rechenbeispiel
 * (erfundene Werte oder eine echte Person) für den Bewertungsaufbau.
 */

export type ExplainLine = { label: string; text: string };

export type ExampleStep = { label: string; value: string };

export type ExampleCalc = {
  steps: ExampleStep[];
  result: string;
  /** Hinweis, wenn keine vollständige Berechnung möglich ist */
  note?: string;
};

function num(n: number, digits = 2): string {
  const r = Math.round(n * 10 ** digits) / 10 ** digits;
  return String(r).replace(".", ",");
}

function pct(part: number, whole: number): string {
  if (whole <= 0) return "–";
  return `${num((part / whole) * 100, 1)} %`;
}

function activeWeights<T extends { weight: number }>(list: readonly T[]): number {
  return list.reduce((s, x) => s + (Number.isFinite(x.weight) && x.weight > 0 ? x.weight : 0), 0);
}

function criteriaText(criteria: readonly AssessmentCriterion[], max = 6): string {
  const total = activeWeights(criteria);
  const items = criteria
    .filter((c) => c.weight > 0)
    .map((c) => `${c.name || c.code} ${pct(c.weight, total)}`);
  const shown = items.slice(0, max).join(", ");
  return items.length > max ? `${shown} und ${items.length - max} weitere` : shown || "keine Kriterien";
}

function schemaText(project: ExamProject): string {
  const sc = getActiveScenario(project);
  const s = project.gradeSchema;
  return `Notenschlüssel „${sc.name}“: Bestehen ab ${num(s.passThreshold)} von ${num(s.maxPoints)} Punkten (${pct(s.passThreshold, s.maxPoints)})`;
}

const RAPO_TEXT =
  "Das Mittel wird auf eine Nachkommastelle abgeschnitten und auf die nächste Notenstufe gebracht; über 4,0 ergibt 5,0 (RaPO / APO).";

function commonTail(project: ExamProject): ExplainLine[] {
  const out: ExplainLine[] = [];
  const bonus = getBonusConfig(project);
  if (bonus.mode === "grade") {
    out.push({ label: "Bonus", text: "Notenbonus: bestandene Noten werden um eine Notenstufe besser (1,0 bleibt 1,0)." });
  } else if (bonus.mode === "points") {
    out.push({
      label: "Bonus",
      text: `Bonuspunkte werden vor der Notenfindung addiert (höchstens bis zum Maximum${
        bonus.maxPoints ? `, je Person max. ${num(bonus.maxPoints)}` : ""
      }), nur bei bestandener Prüfung.`,
    });
  }
  out.push({
    label: "Korrektur",
    text: "Manuell überschriebene Noten (z. B. nach der Einsicht) haben Vorrang und erhalten keinen Bonus.",
  });
  return out;
}

/** Erklärung der Notenberechnung in Klartext */
export function explainGrading(project: ExamProject): ExplainLine[] {
  const mode = assessmentModeOf(project);
  const lines: ExplainLine[] = [];
  switch (mode) {
    case "moodle":
      lines.push({
        label: "Punkte",
        text: `Punkte je Frage aus dem Moodle-Import (Rundung: ${moodleRoundStepLabel(getMoodlePointsRoundStep(project))}); die Summe ergibt die Gesamtpunkte.`,
      });
      lines.push({ label: "Note", text: `${schemaText(project)}.` });
      break;
    case "points_total":
      lines.push({
        label: "Punkte",
        text: `Eine Punktzahl je Person, maximal ${num(project.gradeSchema.maxPoints)}${
          project.subAreas.length > 1 ? `, aufgeteilt auf ${project.subAreas.length} Teilgebiete` : ""
        }.`,
      });
      lines.push({ label: "Note", text: `${schemaText(project)}.` });
      break;
    case "points_task":
    case "points_subtask": {
      const defs = project.questionDefs ?? [];
      const groups = taskGroups(defs);
      const shown = groups
        .slice(0, 8)
        .map((g) => `${g.label} (${num(g.maxPoints)})`)
        .join(", ");
      lines.push({
        label: "Punkte",
        text:
          defs.length === 0
            ? "Noch keine Aufgaben angelegt."
            : `${mode === "points_subtask" ? `Punkte je Teilaufgabe (${defs.length}) unter ` : "Punkte je "}Aufgabe: ${shown}${
                groups.length > 8 ? ` und ${groups.length - 8} weitere` : ""
              }; Summe maximal ${num(sumMaxPoints(defs))} Punkte.`,
      });
      lines.push({ label: "Note", text: `Summe der Punkte → ${schemaText(project)}.` });
      break;
    }
    case "sta_criteria": {
      const criteria = project.criteria ?? [];
      const scale = staCriteriaScale(criteria) ?? "points";
      lines.push({
        label: "Kriterien",
        text: `${criteriaText(criteria)} · Skala ${CRITERION_SCALE_LABELS[scale]}.`,
      });
      lines.push({
        label: "Note",
        text: staCriteriaAllGradeScale(criteria)
          ? `Gewichtetes Notenmittel der Kriterien. ${RAPO_TEXT}`
          : `Gewichtete Erfüllung der Kriterien × Maximum → ${schemaText(project)}.`,
      });
      break;
    }
    case "sta_manual":
      lines.push({ label: "Note", text: "Die Note wird je Person direkt eingetragen (1,0–5,0)." });
      break;
    case "portfolio_direct":
    case "portfolio_criteria": {
      const comps = project.portfolioComponents ?? [];
      const total = activeWeights(comps);
      const perLecturer = project.portfolioPerLecturerGrading === true;
      for (const c of comps) {
        let text: string;
        if (mode === "portfolio_direct") {
          text = perLecturer
            ? "Jeder Dozent vergibt eine Note; die Teilnote ist das Mittel."
            : "Teilnote wird direkt eingetragen (1,0–5,0).";
        } else {
          const scale = resolveComponentCriteriaScale(c);
          const via =
            scale === "grade"
              ? "gewichtetes Notenmittel → Teilnote"
              : "gewichtete Erfüllung → Teilnote über den Notenschlüssel";
          text = `${criteriaText(c.criteria ?? [])} · Skala ${CRITERION_SCALE_LABELS[scale]} → ${via}${
            perLecturer ? " (Mittel der Dozenten)" : ""
          }.`;
        }
        lines.push({
          label: `${c.code || c.name} ${c.name && c.code ? c.name : ""} (${pct(c.weight, total)})`.replace(/\s+/g, " ").trim(),
          text,
        });
      }
      if (mode === "portfolio_criteria" && comps.some((c) => resolveComponentCriteriaScale(c) !== "grade")) {
        lines.push({ label: "Notenschlüssel", text: `${schemaText(project)}.` });
      }
      lines.push({
        label: "Gesamtnote",
        text: `Gewichtetes Mittel der Teilnoten. ${RAPO_TEXT}`,
      });
      lines.push({
        label: "Ausgleich",
        text: portfolioAllowsCompensation(project)
          ? "Eine nicht bestandene Teilleistung kann durch andere ausgeglichen werden."
          : "Eine Teilnote 5,0 ergibt die Gesamtnote 5,0 (kein Ausgleich).",
      });
      break;
    }
  }
  return [...lines, ...commonTail(project)];
}

// ——— Rechenbeispiel ————————————————————————————————————————

const FACTORS = [0.75, 0.6, 0.85, 0.7];
const GRADES = [2.3, 3.0, 1.7, 2.7];

function half(n: number): number {
  return Math.round(n * 2) / 2;
}

function exampleValue(c: AssessmentCriterion, scale: string, i: number): number {
  const f = FACTORS[i % FACTORS.length];
  if (scale === "points") return half((c.maxPoints ?? 6) * f);
  if (scale === "percent") return Math.round(f * 100);
  return GRADES[i % GRADES.length];
}

/** Erfundene Werte im mittleren Bereich */
export function fictitiousRecord(project: ExamProject): PointsRecord {
  const mode = assessmentModeOf(project);
  const rec: PointsRecord = {
    matriculationNumber: "beispiel",
    bySubArea: {},
    totalPoints: null,
    source: "manual",
  };
  const lecturers = (project.lecturers ?? []).map((l) => l.trim()).filter(Boolean);
  const perLecturer = project.portfolioPerLecturerGrading === true && lecturers.length > 0;
  switch (mode) {
    case "moodle":
    case "points_total":
      rec.totalPoints = half(project.gradeSchema.maxPoints * 0.7);
      break;
    case "points_task":
    case "points_subtask": {
      const defs = project.questionDefs ?? [];
      rec.byQuestion = Object.fromEntries(
        defs.map((d, i) => [d.id, half(d.maxPoints * FACTORS[i % FACTORS.length])])
      );
      rec.totalPoints = Math.round(Object.values(rec.byQuestion).reduce<number>((s, v) => s + (v ?? 0), 0) * 100) / 100;
      break;
    }
    case "sta_criteria": {
      const criteria = project.criteria ?? [];
      const scale = staCriteriaScale(criteria) ?? "points";
      rec.criterionValues = Object.fromEntries(criteria.map((c, i) => [c.id, exampleValue(c, scale, i)]));
      break;
    }
    case "sta_manual":
      rec.gradeOverride = 2.3;
      break;
    case "portfolio_direct": {
      const grades = Object.fromEntries(
        (project.portfolioComponents ?? []).map((c, i) => [c.id, GRADES[i % GRADES.length]])
      );
      rec.portfolioGrades = grades;
      if (perLecturer) {
        rec.portfolioGradesByLecturer = Object.fromEntries(
          Object.entries(grades).map(([cid, g]) => [cid, Object.fromEntries(lecturers.map((l) => [l, g]))])
        );
      }
      break;
    }
    case "portfolio_criteria": {
      const vals: Record<string, Record<string, number | null>> = {};
      (project.portfolioComponents ?? []).forEach((c, ci) => {
        const scale = resolveComponentCriteriaScale(c);
        vals[c.id] = Object.fromEntries(
          (c.criteria ?? []).map((k, i) => [k.id, exampleValue(k, scale, i + ci)])
        );
      });
      rec.portfolioCriterionValues = vals;
      if (perLecturer) {
        rec.portfolioCriterionValuesByLecturer = Object.fromEntries(
          Object.entries(vals).map(([cid, v]) => [cid, Object.fromEntries(lecturers.map((l) => [l, v]))])
        );
      }
      break;
    }
  }
  return rec;
}

function withBonusStep(
  project: ExamProject,
  rec: PointsRecord,
  base: number | null,
  totalPoints: number | null,
  steps: ExampleStep[]
): number | null {
  if (base == null) return null;
  const cfg = getBonusConfig(project);
  if (cfg.mode === "off") return base;
  const probe: PointsRecord =
    rec.matriculationNumber === "beispiel" ? { ...rec, bonus: cfg.mode === "grade" ? true : (cfg.maxPoints ?? 2) } : rec;
  const res = applyBonus(project, probe, base, project.examType === "portfolio" ? null : totalPoints, project.gradeSchema);
  if (rec.matriculationNumber === "beispiel") {
    steps.push({
      label: "Mit Bonus (Beispiel)",
      value: res.applied ? formatGrade(res.grade) : `kein Bonus – ${res.reason ?? "nicht bestanden"}`,
    });
    return base;
  }
  if (res.applied) steps.push({ label: "Mit Bonus", value: formatGrade(res.grade) });
  return res.applied ? res.grade : base;
}

/**
 * Rechenweg für einen Datensatz. Für eine echte Person `rec` aus dem Projekt
 * übergeben; ohne `rec` wird mit erfundenen Werten gerechnet.
 */
export function exampleCalculation(project: ExamProject, rec?: PointsRecord): ExampleCalc {
  const r = rec ?? fictitiousRecord(project);
  const mode = assessmentModeOf(project);
  const schema = project.gradeSchema;
  const steps: ExampleStep[] = [];
  const groupId = rec
    ? project.students[matKey(rec.matriculationNumber)]?.groupId ?? null
    : null;

  if (rec?.notAttended) {
    return { steps, result: "Nicht angetreten – keine Note" };
  }

  let grade: number | null = null;
  switch (mode) {
    case "moodle":
    case "points_total":
    case "points_task":
    case "points_subtask": {
      if (mode === "points_task" || mode === "points_subtask") {
        for (const g of taskGroups(project.questionDefs ?? [])) {
          const vals = g.defs.map((d) => r.byQuestion?.[d.id]);
          const got = vals.some((v) => v != null)
            ? vals.reduce<number>((s, v) => s + (v ?? 0), 0)
            : null;
          steps.push({ label: g.label, value: got == null ? "–" : `${num(got)} / ${num(g.maxPoints)}` });
        }
      }
      const total = r.totalPoints;
      steps.push({ label: "Gesamtpunkte", value: total == null ? "–" : `${num(total)} / ${num(schema.maxPoints)}` });
      if (total != null) {
        const base = calculateGrade(total, schema);
        steps.push({ label: "Note laut Notenschlüssel", value: formatGrade(base) });
        grade = withBonusStep(project, r, base, total, steps);
      }
      break;
    }
    case "sta_criteria": {
      const criteria = project.criteria ?? [];
      const scale = staCriteriaScale(criteria) ?? "points";
      for (const c of criteria.filter((k) => k.weight > 0)) {
        const v = r.criterionValues?.[c.id];
        steps.push({
          label: c.name || c.code,
          value:
            v == null
              ? "–"
              : scale === "points"
                ? `${num(v)} / ${num(c.maxPoints ?? 0)}`
                : scale === "percent"
                  ? `${num(v)} %`
                  : formatGrade(v),
        });
      }
      if (!staCriteriaAllGradeScale(criteria)) {
        const pts = computeCriteriaTotalPoints(r.criterionValues, criteria, schema.maxPoints);
        if (pts != null) steps.push({ label: "Gewichtete Erfüllung", value: pct(pts, schema.maxPoints) });
      }
      const base = computeStaFinalGrade(r.criterionValues, criteria, schema);
      if (base != null) steps.push({ label: "Note", value: formatGrade(base) });
      grade = withBonusStep(project, r, base, null, steps);
      break;
    }
    case "sta_manual":
      grade = r.gradeOverride ?? null;
      steps.push({ label: "Eingetragene Note", value: grade == null ? "–" : formatGrade(grade) });
      break;
    case "portfolio_direct":
    case "portfolio_criteria": {
      const details = computePortfolioComponentDetails(project, r, groupId, undefined, schema);
      const comps = project.portfolioComponents ?? [];
      const total = activeWeights(comps);
      for (const c of comps) {
        const d = details[c.id];
        const extra =
          d?.pointsRaw != null && d.pointsMax != null
            ? `${num(d.pointsRaw)} / ${num(d.pointsMax)} Punkte → `
            : d?.percent != null && mode === "portfolio_criteria"
              ? `Erfüllung ${num(d.percent * 100, 1)} % → `
              : "";
        steps.push({
          label: `${c.code || c.name} (${pct(c.weight, total)})`,
          value: d?.grade == null ? "–" : `${extra}Teilnote ${formatGrade(d.grade)}`,
        });
      }
      const raw = computePortfolioRawAverageForProject(project, r, { groupId, schema });
      if (raw != null) steps.push({ label: "Gewichtetes Mittel", value: num(raw, 3) });
      const base = computePortfolioGradeForProject(project, r, { groupId, schema });
      if (base != null) steps.push({ label: "Gesamtnote", value: formatGrade(base) });
      grade = withBonusStep(project, r, base, null, steps);
      break;
    }
  }

  if (rec && rec.gradeOverride != null && mode !== "sta_manual") {
    steps.push({ label: "Manuell überschrieben", value: formatGrade(rec.gradeOverride) });
    grade = rec.gradeOverride;
  }
  if (grade == null) {
    return {
      steps,
      result: "Noch keine Note",
      note: rec ? "Für diese Person fehlen noch Werte." : "Für das Beispiel fehlt noch die Struktur (z. B. Aufgaben oder Kriterien).",
    };
  }
  return { steps, result: formatGrade(grade) };
}
