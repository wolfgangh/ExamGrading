import { createId } from "@/lib/id";
import type {
  ExamProject,
  PointsEntryMode,
  QuestionDef,
} from "@/lib/types";
import { recomputePointsRecord } from "@/lib/grades/points-total";
import { rebuildScenariosForMaxPoints } from "@/lib/grades/scenarios";

/**
 * Aufgabenstruktur für Klausur / Sonstige: Aufgaben (A1, A2, …) und optional
 * Teilaufgaben (1a, 1b, …). Erfasst wird je „Eingabeeinheit“ (QuestionDef):
 * bei „je Aufgabe“ die Aufgaben, bei „je Teilaufgabe“ die Teilaufgaben
 * (mit taskGroup = übergeordnete Aufgabe). Summen werden berechnet.
 */

export const POINTS_ENTRY_MODE_LABELS: Record<PointsEntryMode, string> = {
  total: "Nur Gesamtpunkte",
  task: "Je Aufgabe",
  subtask: "Je Teilaufgabe",
};

/** Aufgabenstruktur ist nur für Klausur / Sonstige wählbar */
export function supportsTaskStructure(
  project: Pick<ExamProject, "examType">
): boolean {
  return project.examType === "written" || project.examType === "other";
}

/**
 * Wirksamer Modus. Ältere Klausuren ohne Aufgaben bleiben bei „Gesamt“,
 * neue Klausuren starten mit „je Aufgabe“.
 */
export function getPointsEntryMode(
  project: Pick<ExamProject, "examType" | "pointsEntryMode" | "questionDefs">
): PointsEntryMode {
  if (!supportsTaskStructure(project)) return "task";
  if (project.pointsEntryMode) return project.pointsEntryMode;
  return (project.questionDefs?.length ?? 0) > 0 ? "task" : "total";
}

/** Punkte werden je Aufgabe/Teilaufgabe erfasst (Gesamt nur berechnet) */
export function usesTaskEntry(
  project: Pick<ExamProject, "examType" | "pointsEntryMode" | "questionDefs">
): boolean {
  return supportsTaskStructure(project) && getPointsEntryMode(project) !== "total";
}

export type TaskGroup = {
  label: string;
  maxPoints: number;
  defs: QuestionDef[];
};

/** Aufgaben (mit ihren Teilaufgaben) für Anzeige und Summen */
export function taskGroups(defs: readonly QuestionDef[]): TaskGroup[] {
  const out: TaskGroup[] = [];
  for (const d of [...defs].sort((a, b) => a.orderIndex - b.orderIndex)) {
    const label = d.taskGroup ?? d.label;
    let g = out.find((x) => x.label === label);
    if (!g) {
      g = { label, maxPoints: 0, defs: [] };
      out.push(g);
    }
    g.defs.push(d);
    g.maxPoints = Math.round((g.maxPoints + (d.maxPoints || 0)) * 100) / 100;
  }
  return out;
}

export function sumMaxPoints(defs: readonly QuestionDef[]): number {
  return Math.round(defs.reduce((s, d) => s + (d.maxPoints || 0), 0) * 100) / 100;
}

export type TaskGeneratorInput = {
  taskCount: number;
  pointsPerTask: number;
  /** nur bei „je Teilaufgabe“ */
  subtasksPerTask?: number;
  subAreaId?: string;
};

const SUB_LETTERS = "abcdefghijklmnopqrstuvwxyz";

/** Aufgaben (A1…An) bzw. Teilaufgaben (1a, 1b, …) erzeugen */
export function generateTaskDefs(
  input: TaskGeneratorInput,
  mode: Exclude<PointsEntryMode, "total">
): QuestionDef[] {
  const n = Math.max(1, Math.min(50, Math.floor(input.taskCount)));
  const per = Math.max(0, input.pointsPerTask);
  const defs: QuestionDef[] = [];
  if (mode === "task") {
    for (let i = 1; i <= n; i++) {
      defs.push({
        id: createId("q"),
        label: `A${i}`,
        maxPoints: per,
        orderIndex: defs.length,
        subAreaId: input.subAreaId,
      });
    }
    return defs;
  }
  const subs = Math.max(1, Math.min(26, Math.floor(input.subtasksPerTask ?? 2)));
  const subMax = Math.round((per / subs) * 100) / 100;
  for (let i = 1; i <= n; i++) {
    for (let j = 0; j < subs; j++) {
      defs.push({
        id: createId("q"),
        label: `${i}${SUB_LETTERS[j]}`,
        maxPoints: subMax,
        orderIndex: defs.length,
        subAreaId: input.subAreaId,
        taskGroup: `A${i}`,
      });
    }
  }
  return defs;
}

/** Wie viele Personen haben Punkte in Aufgaben, die entfallen würden? */
export function peopleWithPointsInRemovedDefs(
  project: ExamProject,
  nextDefs: readonly QuestionDef[]
): number {
  const keep = new Set(nextDefs.map((d) => d.id));
  const removed = (project.questionDefs ?? []).filter((d) => !keep.has(d.id));
  if (removed.length === 0) return 0;
  return project.points.filter((p) =>
    removed.some((d) => {
      const v = p.byQuestion?.[d.id];
      return v != null && Number.isFinite(v);
    })
  ).length;
}

/**
 * Struktur übernehmen: Aufgaben speichern, Teilgebiets-Maxima und
 * Prüfungs-Maximum aus den Aufgaben ableiten, Punkte neu summieren
 * (Punkte entfernter Aufgaben entfallen).
 */
export function applyTaskStructure(
  project: ExamProject,
  defs: QuestionDef[],
  mode: PointsEntryMode
): ExamProject {
  const ordered = defs.map((d, i) => ({ ...d, orderIndex: i }));
  if (mode === "total") {
    return { ...project, pointsEntryMode: "total" };
  }
  const keep = new Set(ordered.map((d) => d.id));
  const fallbackSa = project.subAreas[0]?.id;
  const withSa = ordered.map((d) => ({
    ...d,
    subAreaId:
      d.subAreaId && project.subAreas.some((s) => s.id === d.subAreaId)
        ? d.subAreaId
        : fallbackSa,
  }));
  const subAreas = project.subAreas.map((sa) => {
    const m = sumMaxPoints(withSa.filter((d) => d.subAreaId === sa.id));
    return { ...sa, maxPoints: m };
  });
  const points = project.points.map((rec) => {
    if (!rec.byQuestion) return rec;
    const byQuestion = Object.fromEntries(
      Object.entries(rec.byQuestion).filter(([id]) => keep.has(id))
    );
    return recomputePointsRecord({ ...rec, byQuestion }, withSa, subAreas);
  });
  let next: ExamProject = {
    ...project,
    pointsEntryMode: mode,
    questionDefs: withSa,
    subAreas,
    points,
    // Teilgebiets-Zuordnung kommt aus der eigenen Struktur
    subAreaMappingConfirmedAt: project.subAreaMappingConfirmedAt ?? new Date().toISOString(),
  };
  const max = sumMaxPoints(withSa);
  if (max > 0 && Math.abs(max - project.gradeSchema.maxPoints) > 1e-9) {
    next = rebuildScenariosForMaxPoints(next, max);
  }
  return next;
}
