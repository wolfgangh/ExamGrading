import type {
  BonusConfig,
  ExamProject,
  GradeSchema,
  PointsRecord,
} from "@/lib/types";
import { GERMAN_GRADES } from "@/lib/types";
import { calculateGrade } from "@/lib/grades/schema";

/**
 * Bonus je Prüfung:
 * - Notenbonus: Verbesserung um genau eine Notenstufe (1,0 bleibt 1,0)
 * - Bonuspunkte: zu den Punkten addiert (höchstens bis zum Maximum)
 * Beide nur, wenn die Prüfung ohne Bonus bestanden ist; 5,0 bleibt 5,0.
 * Manuell überschriebene Noten erhalten keinen Bonus.
 */

export const BONUS_MODE_LABELS: Record<BonusConfig["mode"], string> = {
  off: "Kein Bonus",
  grade: "Notenbonus (eine Notenstufe)",
  points: "Bonuspunkte",
};

export function getBonusConfig(
  project: Pick<ExamProject, "bonus">
): BonusConfig {
  const b = project.bonus;
  if (!b || (b.mode !== "grade" && b.mode !== "points")) return { mode: "off" };
  return b;
}

/** Prüfungsformen mit Punkten (für Bonuspunkte) */
export function supportsBonusPoints(
  project: Pick<ExamProject, "examType" | "criteria">
): boolean {
  const t = project.examType;
  if (t === "written" || t === "the" || t === "elektr_p" || t === "other") return true;
  if (t === "sta_criteria") {
    const active = (project.criteria ?? []).filter((c) => c.weight > 0);
    return active.length > 0 && !active.every((c) => c.scale === "grade");
  }
  return false;
}

/** Notenbonus für alle Formen mit berechneter Note (nicht StA manuell) */
export function supportsGradeBonus(project: Pick<ExamProject, "examType">): boolean {
  return project.examType !== "sta_manual";
}

/** Notenstufe um eins verbessern (5,0 und 1,0 unverändert) */
export function improveGradeOneStep(grade: number): number {
  if (!(grade <= 4.0 + 1e-9)) return grade;
  const passing = GERMAN_GRADES.filter((g) => g < 5);
  const idx = passing.findIndex((g) => Math.abs(g - grade) < 1e-9);
  if (idx <= 0) return grade;
  return passing[idx - 1];
}

/** Bonuswert einer Person (true / Punkte) oder null */
export function bonusValue(rec: PointsRecord | undefined | null): boolean | number | null {
  const b = rec?.bonus;
  if (b === true) return true;
  if (typeof b === "number" && Number.isFinite(b) && b > 0) return b;
  return null;
}

export type BonusResult = {
  grade: number | null;
  applied: boolean;
  /** Grund, falls ein vorhandener Bonus nicht angewendet wurde */
  reason: string | null;
};

/**
 * Bonus auf eine berechnete Note anwenden.
 * @param totalPoints Punkte ohne Bonus (für Bonuspunkte; null = keine Punkte-Skala)
 */
export function applyBonus(
  project: Pick<ExamProject, "bonus" | "examType" | "criteria">,
  rec: PointsRecord | undefined | null,
  baseGrade: number | null,
  totalPoints: number | null,
  schema: GradeSchema
): BonusResult {
  const cfg = getBonusConfig(project);
  const value = bonusValue(rec);
  if (cfg.mode === "off" || value == null || baseGrade == null) {
    return { grade: baseGrade, applied: false, reason: null };
  }
  if (baseGrade > 4.0 + 1e-9) {
    return { grade: baseGrade, applied: false, reason: "Bonus nur bei bestandener Prüfung" };
  }
  if (cfg.mode === "grade") {
    if (!supportsGradeBonus(project)) return { grade: baseGrade, applied: false, reason: null };
    const g = improveGradeOneStep(baseGrade);
    return { grade: g, applied: g !== baseGrade, reason: g === baseGrade ? "bereits 1,0" : null };
  }
  // Bonuspunkte
  if (!supportsBonusPoints(project) || totalPoints == null || typeof value !== "number") {
    return { grade: baseGrade, applied: false, reason: null };
  }
  const capped = cfg.maxPoints != null && cfg.maxPoints > 0 ? Math.min(value, cfg.maxPoints) : value;
  const pts = Math.min(schema.maxPoints, totalPoints + capped);
  const g = Math.min(baseGrade, calculateGrade(pts, schema));
  return { grade: g, applied: g !== baseGrade, reason: null };
}

/** Eingabe prüfen: Bonuspunkte ≥ 0 und höchstens Obergrenze */
export function validateBonusPoints(
  value: number | null,
  cfg: BonusConfig
): string | null {
  if (value == null) return null;
  if (!Number.isFinite(value) || value < 0) return "Bonuspunkte müssen ≥ 0 sein";
  if (cfg.maxPoints != null && cfg.maxPoints > 0 && value > cfg.maxPoints + 1e-9) {
    return `Höchstens ${String(cfg.maxPoints).replace(".", ",")} Bonuspunkte je Person`;
  }
  return null;
}

/** Bonuswert aus Text/Zelle („ja“, „x“, „1“, Zahl) je nach Modus */
export function parseBonusCell(raw: unknown, mode: BonusConfig["mode"]): boolean | number | null {
  if (raw == null) return null;
  const s = String(raw).trim().toLowerCase();
  if (!s || s === "nein" || s === "no" || s === "0" || s === "-" || s === "–") return null;
  if (mode === "grade") {
    return ["ja", "yes", "x", "1", "true", "wahr", "bonus"].includes(s) ? true : null;
  }
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}
