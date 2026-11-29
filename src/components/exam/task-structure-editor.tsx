"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createId } from "@/lib/id";
import type { ExamProject, PointsEntryMode, QuestionDef } from "@/lib/types";
import {
  POINTS_ENTRY_MODE_LABELS,
  applyTaskStructure,
  generateTaskDefs,
  getPointsEntryMode,
  peopleWithPointsInRemovedDefs,
  sumMaxPoints,
  taskGroups,
} from "@/lib/grades/task-structure";
import { cn } from "@/lib/utils";

const MODE_HINTS: Record<PointsEntryMode, string> = {
  total: "Eine Zahl je Person (plus ggf. Teilgebiete).",
  task: "Punkte je Aufgabe A1, A2, … – Gesamt wird berechnet.",
  subtask: "Punkte je Teilaufgabe 1a, 1b, … – Aufgaben- und Gesamtsumme werden berechnet.",
};

function num(v: string): number {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Aufgabenstruktur (Klausur / Sonstige): Erfassungsart, Generator, Tabelle.
 * Änderungen werden erst mit „Übernehmen“ gespeichert.
 */
export function TaskStructureEditor({
  project,
  setProject,
  embedded = false,
}: {
  project: ExamProject;
  setProject: (updater: (prev: ExamProject) => ExamProject) => void;
  /**
   * Im Bewertungsaufbau: ohne Karte und ohne Auswahl der Erfassung
   * (die Bewertungsart wird in Schritt 1 gewechselt).
   */
  embedded?: boolean;
}) {
  const [mode, setMode] = useState<PointsEntryMode>(getPointsEntryMode(project));
  const [defs, setDefs] = useState<QuestionDef[]>(project.questionDefs ?? []);
  const [taskCount, setTaskCount] = useState("4");
  const [pointsPerTask, setPointsPerTask] = useState("10");
  const [subtasks, setSubtasks] = useState("2");
  const [confirmRemoved, setConfirmRemoved] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // Projektwechsel / externer Stand
  useEffect(() => {
    setMode(getPointsEntryMode(project));
    setDefs(project.questionDefs ?? []);
    // nur bei anderem Projekt bzw. anderer Struktur zurücksetzen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, project.questionDefs, project.pointsEntryMode]);

  const dirty =
    mode !== getPointsEntryMode(project) ||
    JSON.stringify(defs) !== JSON.stringify(project.questionDefs ?? []);
  const total = sumMaxPoints(defs);
  const groups = useMemo(() => taskGroups(defs), [defs]);
  const multiSa = project.subAreas.length > 1;

  const patchDef = (id: string, patch: Partial<QuestionDef>) =>
    setDefs((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  const generate = () => {
    if (mode === "total") return;
    setDefs(
      generateTaskDefs(
        {
          taskCount: num(taskCount),
          pointsPerTask: num(pointsPerTask),
          subtasksPerTask: num(subtasks),
          subAreaId: project.subAreas[0]?.id,
        },
        mode
      )
    );
    setMsg("Struktur erzeugt – prüfen und übernehmen.");
  };

  const addRow = () => {
    const last = defs[defs.length - 1];
    const n = groups.length + 1;
    setDefs((prev) => [
      ...prev,
      {
        id: createId("q"),
        label: mode === "subtask" ? `${n}a` : `A${n}`,
        maxPoints: last?.maxPoints ?? 10,
        orderIndex: prev.length,
        subAreaId: last?.subAreaId ?? project.subAreas[0]?.id,
        ...(mode === "subtask" ? { taskGroup: `A${n}` } : {}),
      },
    ]);
  };

  const apply = (force = false) => {
    const removed = peopleWithPointsInRemovedDefs(project, defs);
    if (removed > 0 && !force) {
      setConfirmRemoved(removed);
      return;
    }
    setConfirmRemoved(null);
    setProject((prev) => applyTaskStructure(prev, defs, mode));
    setMsg(
      mode === "total"
        ? "Erfassung „nur Gesamtpunkte“ gespeichert."
        : `Gespeichert: ${defs.length} Spalte(n), Maximum ${String(total).replace(".", ",")} Punkte.`
    );
  };

  const body = (
      <div className="space-y-4">
        {!embedded && (
        <div role="radiogroup" aria-label="Punkteerfassung" className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(POINTS_ENTRY_MODE_LABELS) as PointsEntryMode[]).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-lg border-2 px-3 py-2 text-left",
                mode === m ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
              )}
            >
              <span className="block text-sm font-medium">{POINTS_ENTRY_MODE_LABELS[m]}</span>
              <span className="block text-xs text-muted-foreground">{MODE_HINTS[m]}</span>
            </button>
          ))}
        </div>
        )}

        {mode !== "total" && (
          <>
            <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-muted/30 p-3">
              <div className="grid gap-1">
                <Label className="text-xs" htmlFor="gen-count">Anzahl Aufgaben</Label>
                <Input id="gen-count" className="w-24" inputMode="numeric" value={taskCount} onChange={(e) => setTaskCount(e.target.value)} />
              </div>
              <div className="grid gap-1">
                <Label className="text-xs" htmlFor="gen-pts">Punkte je Aufgabe</Label>
                <Input id="gen-pts" className="w-24" inputMode="decimal" value={pointsPerTask} onChange={(e) => setPointsPerTask(e.target.value)} />
              </div>
              {mode === "subtask" && (
                <div className="grid gap-1">
                  <Label className="text-xs" htmlFor="gen-sub">Teilaufgaben je Aufgabe</Label>
                  <Input id="gen-sub" className="w-24" inputMode="numeric" value={subtasks} onChange={(e) => setSubtasks(e.target.value)} />
                </div>
              )}
              <Button type="button" variant="outline" size="sm" onClick={generate}>
                <Wand2 className="size-4" />
                Struktur erzeugen
              </Button>
              <p className="w-full text-xs text-muted-foreground">
                Erzeugt {mode === "subtask" ? "Teilaufgaben 1a, 1b, … je Aufgabe A1, A2, …" : "Aufgaben A1, A2, …"}; danach
                Bezeichnungen und Punkte einzeln anpassen.
              </p>
            </div>

            {defs.length > 0 && (
              <div className="max-h-[28rem] overflow-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {mode === "subtask" && <TableHead>Aufgabe</TableHead>}
                      <TableHead>{mode === "subtask" ? "Teilaufgabe" : "Aufgabe"}</TableHead>
                      <TableHead>Max. Punkte</TableHead>
                      {multiSa && <TableHead>Teilgebiet</TableHead>}
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {defs.map((d) => (
                      <TableRow key={d.id}>
                        {mode === "subtask" && (
                          <TableCell>
                            <Input className="h-7 w-20" value={d.taskGroup ?? ""} onChange={(e) => patchDef(d.id, { taskGroup: e.target.value })} aria-label="Aufgabe" />
                          </TableCell>
                        )}
                        <TableCell>
                          <Input className="h-7 w-24" value={d.label} onChange={(e) => patchDef(d.id, { label: e.target.value })} aria-label="Bezeichnung" />
                        </TableCell>
                        <TableCell>
                          <Input
                            className="h-7 w-20"
                            inputMode="decimal"
                            defaultValue={String(d.maxPoints).replace(".", ",")}
                            key={`${d.id}-${d.maxPoints}`}
                            onBlur={(e) => patchDef(d.id, { maxPoints: num(e.target.value) })}
                            aria-label="Maximalpunkte"
                          />
                        </TableCell>
                        {multiSa && (
                          <TableCell>
                            <select
                              className="h-7 rounded-md border bg-background px-2 text-sm"
                              value={d.subAreaId ?? ""}
                              onChange={(e) => patchDef(d.id, { subAreaId: e.target.value })}
                              aria-label="Teilgebiet"
                            >
                              {project.subAreas.map((sa) => (
                                <option key={sa.id} value={sa.id}>
                                  {sa.code || sa.name}
                                </option>
                              ))}
                            </select>
                          </TableCell>
                        )}
                        <TableCell>
                          <Button type="button" size="icon-sm" variant="ghost" aria-label="Zeile entfernen" onClick={() => setDefs((prev) => prev.filter((x) => x.id !== d.id))}>
                            <Trash2 className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={addRow}>
                <Plus className="size-4" />
                {mode === "subtask" ? "Teilaufgabe" : "Aufgabe"} hinzufügen
              </Button>
              <p className="text-sm">
                {groups.length} Aufgabe(n){mode === "subtask" ? `, ${defs.length} Teilaufgaben` : ""} ·{" "}
                <span className="font-semibold">Maximum {String(total).replace(".", ",")} Punkte</span>
              </p>
            </div>
          </>
        )}

        {confirmRemoved != null && (
          <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/60 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-50">
            Bei {confirmRemoved} Person(en) stehen Punkte in Aufgaben, die entfallen. Diese Punkte werden gelöscht.
            <Button type="button" size="xs" variant="destructive" onClick={() => apply(true)}>
              Trotzdem übernehmen
            </Button>
            <Button type="button" size="xs" variant="ghost" onClick={() => setConfirmRemoved(null)}>
              Abbrechen
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" disabled={!dirty || (mode !== "total" && defs.length === 0)} onClick={() => apply()}>
            Übernehmen
          </Button>
          {dirty && <span className="text-xs text-amber-700 dark:text-amber-300">Nicht gespeicherte Änderungen</span>}
          {msg && !dirty && <span className="text-xs text-emerald-700 dark:text-emerald-300">{msg}</span>}
        </div>
      </div>
  );

  if (embedded) return body;
  return (
    <Card className="surface-panel">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Aufgaben und Punkteerfassung</CardTitle>
        <CardDescription>
          Wie Punkte verbucht werden. Bei Aufgaben/Teilaufgaben werden Gesamt-
          und Teilgebietssummen berechnet und sind nicht editierbar.
        </CardDescription>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
