"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createId } from "@/lib/id";
import type { ExamProject, SubArea } from "@/lib/types";
import { rebuildScenariosForMaxPoints } from "@/lib/grades/scenarios";

/** Teilgebiete (Klausur, elektrP/THE, Sonstige) */
export function SubAreasEditor({
  project,
  setProject,
  maxFromTasks,
}: {
  project: ExamProject;
  setProject: (updater: (prev: ExamProject) => ExamProject) => void;
  /** Maxima ergeben sich aus den Aufgaben (nicht editierbar) */
  maxFromTasks: boolean;
}) {
  const update = (id: string, patch: Partial<SubArea>) => {
    setProject((prev) => {
      const subAreas = prev.subAreas.map((sa) => (sa.id === id ? { ...sa, ...patch } : sa));
      if (maxFromTasks || patch.maxPoints === undefined) return { ...prev, subAreas };
      const maxPoints = subAreas.reduce((s, sa) => s + sa.maxPoints, 0);
      return rebuildScenariosForMaxPoints({ ...prev, subAreas }, maxPoints || prev.gradeSchema.maxPoints);
    });
  };
  const total = project.subAreas.reduce((s, sa) => s + sa.maxPoints, 0);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Teilgebiete</p>
          <p className="text-xs text-muted-foreground">
            {maxFromTasks
              ? "Optionale Gruppierung der Aufgaben; die Maximalpunkte ergeben sich aus den zugeordneten Aufgaben."
              : `Summe der Maxima = Gesamtpunktzahl (${String(total).replace(".", ",")}).`}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setProject((prev) => ({
              ...prev,
              subAreas: [...prev.subAreas, { id: createId("sa"), name: "Neues Teilgebiet", code: "X", maxPoints: 0 }],
            }))
          }
        >
          <Plus className="size-4" />
          Teilgebiet
        </Button>
      </div>
      {project.subAreas.map((sa) => (
        <div key={sa.id} className="grid grid-cols-[1fr_5rem_6rem_auto] items-end gap-2">
          <div className="grid gap-1">
            <Label className="text-xs">Name</Label>
            <Input value={sa.name} onChange={(e) => update(sa.id, { name: e.target.value })} />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Kürzel</Label>
            <Input value={sa.code} onChange={(e) => update(sa.id, { code: e.target.value })} />
          </div>
          <div className="grid gap-1">
            <Label className="text-xs">Max. Punkte</Label>
            <Input
              type="number"
              value={sa.maxPoints}
              disabled={maxFromTasks}
              title={maxFromTasks ? "Aus den Aufgaben berechnet" : undefined}
              onChange={(e) => update(sa.id, { maxPoints: Number(e.target.value) || 0 })}
            />
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Teilgebiet ${sa.name} entfernen`}
            disabled={project.subAreas.length <= 1}
            onClick={() => setProject((prev) => ({ ...prev, subAreas: prev.subAreas.filter((s) => s.id !== sa.id) }))}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
