"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ExamProject } from "@/lib/types";
import { getBonusConfig, parseBonusCell, validateBonusPoints } from "@/lib/grades/bonus";
import { normalizeMatriculation } from "@/lib/matching/matriculation";
import { textToMatrix } from "@/lib/manual-participants";
import { loadWorkbookFromFile, worksheetToMatrix } from "@/lib/excel/workbook";
import { readBonusColumn } from "@/lib/excel/task-points";
import { cellToString } from "@/lib/excel/column-detect";

type Updater = (updater: (prev: ExamProject) => ExamProject) => void;

/**
 * Bonusliste einlesen (Matrikelnummer + Bonus). Mit Kopfzeile wird die Spalte
 * „Bonus“ erkannt; ohne Kopfzeile: 1. Spalte Matrikel, 2. Spalte Bonus
 * (beim Notenbonus genügt die Matrikelnummer).
 */
export function BonusListImport({
  project,
  setProject,
}: {
  project: ExamProject;
  setProject: Updater;
}) {
  const cfg = getBonusConfig(project);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  if (cfg.mode === "off") return null;
  const mode = cfg.mode;

  const fromMatrix = (matrix: unknown[][]): Map<string, boolean | number | null> => {
    const withHeader = readBonusColumn(matrix, mode);
    if (withHeader) return withHeader;
    const out = new Map<string, boolean | number | null>();
    for (const row of matrix) {
      const key = normalizeMatriculation(cellToString(row?.[0]));
      if (!key) continue;
      const second = row?.[1];
      out.set(
        key,
        mode === "grade" && (second == null || cellToString(second) === "")
          ? true
          : parseBonusCell(second, mode)
      );
    }
    return out;
  };

  const apply = (map: Map<string, boolean | number | null>, source: string) => {
    if (map.size === 0) {
      setErr("Keine Matrikelnummern erkannt.");
      return;
    }
    const known = new Set(
      (project.hisRows ?? [])
        .map((h) => normalizeMatriculation(h.matriculationNumber))
        .filter(Boolean) as string[]
    );
    let set = 0;
    let unknown = 0;
    let invalid = 0;
    for (const [k, v] of map) {
      if (!known.has(k)) unknown++;
      if (typeof v === "number" && validateBonusPoints(v, cfg)) invalid++;
    }
    setProject((prev) => {
      const points = [...prev.points];
      for (const [k, v] of map) {
        if (!known.has(k)) continue;
        if (typeof v === "number" && validateBonusPoints(v, cfg)) continue;
        const idx = points.findIndex((p) => normalizeMatriculation(p.matriculationNumber) === k);
        if (idx >= 0) points[idx] = { ...points[idx], bonus: v };
        else points.push({ matriculationNumber: k, bySubArea: {}, totalPoints: null, source: "manual", bonus: v });
        set++;
      }
      return { ...prev, points };
    });
    setErr(null);
    setMsg(
      `${source}: Bonus für ${map.size - unknown - invalid} Person(en) übernommen` +
        (unknown ? ` · ${unknown} nicht in der Teilnehmerliste (übersprungen)` : "") +
        (invalid ? ` · ${invalid} über der Obergrenze (übersprungen)` : "") +
        "."
    );
    void set;
    setText("");
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {mode === "grade"
          ? "Liste der Personen mit Notenbonus: Matrikelnummer (optional Spalte „Bonus“ mit ja/nein)."
          : `Matrikelnummer und Bonuspunkte (Spalte „Bonus“)${cfg.maxPoints ? `, höchstens ${String(cfg.maxPoints).replace(".", ",")}` : ""}.`}{" "}
        Einzelwerte lassen sich auch in der Notenübersicht ändern.
      </p>
      <div className="grid gap-1.5">
        <Label htmlFor="bonus-paste">Liste einfügen</Label>
        <Textarea
          id="bonus-paste"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="font-mono text-xs"
          placeholder={mode === "grade" ? "1234567\n2345678" : "1234567\t3\n2345678\t1,5"}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={!text.trim()} onClick={() => apply(fromMatrix(textToMatrix(text)), "Eingefügt")}>
          Übernehmen
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
          <Upload className="size-4" />
          Excel/CSV-Datei
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.csv,.txt"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              const matrix = /\.(csv|txt)$/i.test(f.name)
                ? textToMatrix(await f.text())
                : worksheetToMatrix((await loadWorkbookFromFile(f)).worksheets[0]);
              apply(fromMatrix(matrix), f.name);
            } catch (ex) {
              setErr(ex instanceof Error ? ex.message : "Datei konnte nicht gelesen werden.");
            }
          }}
        />
      </div>
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
      {msg && <p className="text-sm text-emerald-700 dark:text-emerald-300">{msg}</p>}
    </div>
  );
}
