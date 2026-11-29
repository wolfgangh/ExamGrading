import type {
  ExamProject,
  PointsRecord,
  QuestionDef,
  Student,
} from "@/lib/types";
import { getHisSources } from "@/lib/his-sources";
import { normalizeMatriculation } from "@/lib/matching/matriculation";
import { cellToNumber, cellToString, detectField } from "@/lib/excel/column-detect";
import { recomputePointsRecord } from "@/lib/grades/points-total";
import { getPointsEntryMode } from "@/lib/grades/task-structure";
import { getBonusConfig, parseBonusCell } from "@/lib/grades/bonus";
import { downloadBlob } from "@/lib/download";
import { datedExportFilename } from "@/lib/utils";
import type { PointsParseResult } from "@/lib/excel/parse-moodle-points";

const EXTRA_EMPTY_ROWS = 15;

export function taskColumnHeader(def: QuestionDef): string {
  const max = String(def.maxPoints).replace(".", ",");
  return def.taskGroup
    ? `${def.label} (${def.taskGroup}, max. ${max})`
    : `${def.label} (max. ${max})`;
}

function normHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, " ");
}

function isBonusHeader(h: string): boolean {
  return /^bonus\b/i.test(h.trim());
}

function isTotalHeader(h: string): boolean {
  const n = normHeader(h);
  return n.startsWith("gesamtpunkte") || n === "gesamt" || n === "summe" || n.startsWith("σ");
}

/** Sortierte Teilnehmer (Teilnehmerliste + bekannte Stammdaten) */
function participants(project: ExamProject): Student[] {
  const byKey = new Map<string, Student>();
  for (const s of Object.values(project.students ?? {})) {
    const k = normalizeMatriculation(s.matriculationNumber);
    if (k) byKey.set(k, s);
  }
  for (const src of getHisSources(project)) {
    for (const row of src.rows) {
      const k = normalizeMatriculation(row.matriculationNumber);
      if (!k) continue;
      const prev = byKey.get(k);
      byKey.set(k, {
        matriculationNumber: k,
        lastName: row.lastName || prev?.lastName || "",
        firstName: row.firstName || prev?.firstName || "",
      });
    }
  }
  return [...byKey.values()].sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, "de") ||
      a.firstName.localeCompare(b.firstName, "de")
  );
}

/**
 * Punktevorlage je Aufgabe/Teilaufgabe (ohne Gesamtpunkte – die werden berechnet).
 * Optional Spalte „Bonus“, wenn ein Bonus aktiv ist. Vorhandene Werte werden vorbefüllt.
 */
export async function exportTaskPointsTemplate(project: ExamProject): Promise<void> {
  const defs = [...(project.questionDefs ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
  if (defs.length === 0) {
    throw new Error("Noch keine Aufgaben angelegt – Einstellungen › Bewertung.");
  }
  const bonus = getBonusConfig(project);
  const ExcelJS = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = "ExamGrade";
  wb.created = new Date();
  const ws = wb.addWorksheet("Punkte", { views: [{ state: "frozen", ySplit: 1, xSplit: 3 }] });

  const headers = [
    "Matrikelnummer",
    "Nachname",
    "Vorname",
    ...defs.map(taskColumnHeader),
    ...(bonus.mode === "grade" ? ["Bonus (ja/nein)"] : bonus.mode === "points" ? ["Bonus (Punkte)"] : []),
    "Anmerkung",
  ];
  const headerRow = ws.addRow(headers);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF447099" } };

  const recByKey = new Map(
    project.points.map((p) => [normalizeMatriculation(p.matriculationNumber) ?? p.matriculationNumber, p])
  );
  for (const s of participants(project)) {
    const rec = recByKey.get(normalizeMatriculation(s.matriculationNumber) ?? "");
    const row: (string | number | null)[] = [s.matriculationNumber, s.lastName, s.firstName];
    for (const d of defs) {
      const v = rec?.byQuestion?.[d.id];
      row.push(v != null && Number.isFinite(v) ? v : null);
    }
    if (bonus.mode === "grade") row.push(rec?.bonus === true ? "ja" : null);
    if (bonus.mode === "points") row.push(typeof rec?.bonus === "number" ? rec.bonus : null);
    row.push(null);
    ws.addRow(row);
  }
  for (let i = 0; i < EXTRA_EMPTY_ROWS; i++) {
    const row: (string | null)[] = new Array(headers.length).fill(null);
    if (i === 0) row[headers.length - 1] = "(weitere Person ohne Teilnehmerliste hier eintragen)";
    ws.addRow(row);
  }
  ws.getColumn(1).width = 16;
  ws.getColumn(2).width = 18;
  ws.getColumn(3).width = 16;
  for (let c = 4; c <= headers.length; c++) {
    ws.getColumn(c).width = c === headers.length ? 36 : 14;
  }

  const hi = wb.addWorksheet("Hinweise");
  hi.getColumn(1).width = 100;
  const max = defs.reduce((s, d) => s + d.maxPoints, 0);
  [
    "ExamGrade – Punktevorlage je Aufgabe",
    `Prüfung: ${project.name}`,
    `Maximalpunkte: ${String(max).replace(".", ",")}`,
    "",
    "• Punkte je Aufgabe eintragen (Komma oder Punkt). Gesamtpunkte werden in ExamGrade berechnet.",
    "• Spaltenköpfe und Matrikelnummern nicht ändern; neue Personen in den leeren Zeilen ergänzen.",
    ...(bonus.mode === "grade" ? ["• Bonus: „ja“ eintragen, wenn der Notenbonus zusteht."] : []),
    ...(bonus.mode === "points" ? [`• Bonus: Bonuspunkte eintragen${bonus.maxPoints ? ` (höchstens ${String(bonus.maxPoints).replace(".", ",")})` : ""}.`] : []),
    "• Datei unter Import › Punkte wieder hochladen.",
  ].forEach((t, i) => {
    hi.getCell(i + 1, 1).value = t;
    if (i === 0) hi.getCell(1, 1).font = { bold: true, size: 14 };
  });

  const buffer = await wb.xlsx.writeBuffer();
  await downloadBlob(
    datedExportFilename(`Punktevorlage_${project.name || "Pruefung"}`, "xlsx"),
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  );
}

/**
 * Bonus-Spalte aus einer beliebigen Tabelle lesen (Matrikel → Bonus).
 * Gibt null zurück, wenn keine Spalte „Bonus“ vorhanden ist.
 */
export function readBonusColumn(
  matrix: unknown[][],
  mode: "grade" | "points"
): Map<string, boolean | number | null> | null {
  for (let h = 0; h < Math.min(10, matrix.length); h++) {
    const headers = (matrix[h] ?? []).map((c) => cellToString(c));
    const bIdx = headers.findIndex(isBonusHeader);
    const mIdx = headers.findIndex((x) => detectField(x) === "matriculation");
    if (bIdx < 0 || mIdx < 0) continue;
    const out = new Map<string, boolean | number | null>();
    for (let r = h + 1; r < matrix.length; r++) {
      const key = normalizeMatriculation(cellToString(matrix[r]?.[mIdx]));
      if (!key) continue;
      out.set(key, parseBonusCell(matrix[r]?.[bIdx], mode));
    }
    return out;
  }
  return null;
}

/**
 * Ausgefüllte Aufgaben-Vorlage einlesen. Spalten werden über die Bezeichnung
 * der Aufgabe erkannt („A1 (max. 10)“ oder nur „A1“). Eine Gesamtspalte wird ignoriert.
 */
export function parseTaskPointsMatrix(
  matrix: unknown[][],
  project: ExamProject
): PointsParseResult {
  const defs = [...(project.questionDefs ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
  const warnings: string[] = [];
  const errors: string[] = [];
  let headerRowIndex = -1;
  let headers: string[] = [];
  for (let i = 0; i < Math.min(15, matrix.length); i++) {
    const hs = (matrix[i] ?? []).map((c) => cellToString(c));
    if (hs.some((x) => detectField(x) === "matriculation")) {
      headerRowIndex = i;
      headers = hs;
      break;
    }
  }
  const empty: PointsParseResult = {
    records: [],
    students: [],
    log: { type: "points", rowCount: 0, matched: 0, unmatched: 0, warnings, errors },
    preview: [],
    columnMap: {},
    headers,
    headerRowIndex,
    subAreaColumns: [],
    matchStats: [],
    questionDefs: [],
  };
  if (headerRowIndex < 0) {
    errors.push("Keine Kopfzeile mit „Matrikelnummer“ gefunden.");
    return empty;
  }
  const idx = (f: string) => headers.findIndex((x) => detectField(x) === f);
  const mIdx = idx("matriculation");
  const lnIdx = idx("lastName");
  const fnIdx = idx("firstName");

  const colByDef = new Map<string, number>();
  for (const d of defs) {
    const label = normHeader(d.label);
    const c = headers.findIndex((h) => {
      const n = normHeader(h);
      return n === label || n.startsWith(label + " (") || n.startsWith(label + " ");
    });
    if (c >= 0) colByDef.set(d.id, c);
  }
  const missing = defs.filter((d) => !colByDef.has(d.id));
  if (colByDef.size === 0) {
    errors.push(
      "Keine Aufgabenspalten erkannt – bitte die Punktevorlage aus ExamGrade verwenden (Spalten wie „A1 (max. 10)“)."
    );
    return empty;
  }
  if (missing.length > 0) {
    warnings.push(`Spalten fehlen für: ${missing.map((d) => d.label).join(", ")} – dort bleiben die bisherigen Werte.`);
  }
  if (headers.some(isTotalHeader)) {
    warnings.push("Spalte „Gesamtpunkte“ wird ignoriert – die Summe berechnet ExamGrade aus den Aufgaben.");
  }
  const bonusCfg = getBonusConfig(project);
  const bIdx = headers.findIndex(isBonusHeader);

  const records: PointsRecord[] = [];
  const students: Student[] = [];
  const preview: Record<string, string>[] = [];
  let overMax = 0;
  const known = new Set(
    (project.hisRows ?? []).map((h) => normalizeMatriculation(h.matriculationNumber)).filter(Boolean) as string[]
  );
  let unmatched = 0;

  for (let r = headerRowIndex + 1; r < matrix.length; r++) {
    const row = matrix[r] ?? [];
    const key = normalizeMatriculation(cellToString(row[mIdx]));
    if (!key) continue;
    const byQuestion: Record<string, number | null> = {};
    let any = false;
    for (const d of defs) {
      const c = colByDef.get(d.id);
      if (c == null) continue;
      let v = cellToNumber(row[c]);
      if (v != null && d.maxPoints > 0 && v > d.maxPoints + 1e-9) {
        overMax++;
        v = d.maxPoints;
      }
      if (v != null && v < 0) v = null;
      byQuestion[d.id] = v;
      if (v != null) any = true;
    }
    const bonus =
      bIdx >= 0 && bonusCfg.mode !== "off" ? parseBonusCell(row[bIdx], bonusCfg.mode) : undefined;
    if (!any && bonus == null) continue;
    const base: PointsRecord = {
      matriculationNumber: key,
      bySubArea: {},
      totalPoints: null,
      byQuestion,
      source: "manual",
      ...(bonus !== undefined ? { bonus } : {}),
    };
    records.push(recomputePointsRecord(base, defs, project.subAreas));
    if (!known.has(key)) unmatched++;
    const ln = lnIdx >= 0 ? cellToString(row[lnIdx]) : "";
    const fn = fnIdx >= 0 ? cellToString(row[fnIdx]) : "";
    if (ln || fn) students.push({ matriculationNumber: key, lastName: ln, firstName: fn });
    if (preview.length < 8) {
      preview.push({
        Matrikel: key,
        Name: [ln, fn].filter(Boolean).join(", "),
        ...Object.fromEntries(
          defs.slice(0, 6).map((d) => [d.label, byQuestion[d.id] != null ? String(byQuestion[d.id]).replace(".", ",") : ""])
        ),
      });
    }
  }
  if (overMax > 0) {
    warnings.push(`${overMax} Wert(e) über dem Aufgabenmaximum – auf das Maximum begrenzt.`);
  }
  if (unmatched > 0) {
    warnings.push(`${unmatched} Person(en) nicht in der Teilnehmerliste – erscheinen als Sonderfälle.`);
  }
  if (getPointsEntryMode(project) === "subtask") {
    warnings.unshift("Erfassung je Teilaufgabe: Aufgabensummen und Gesamtpunkte werden berechnet.");
  }
  return {
    ...empty,
    records,
    students,
    preview,
    log: {
      type: "points",
      rowCount: records.length,
      matched: records.length - unmatched,
      unmatched,
      warnings,
      errors,
    },
  };
}
