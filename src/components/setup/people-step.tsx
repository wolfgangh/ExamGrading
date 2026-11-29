"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ExamProject } from "@/lib/types";
import { isPortfolioExam, supportsStudentGroups } from "@/lib/types";
import {
  collapseLecturerGradesToSimple,
  seedLecturerGradesFromSimple,
} from "@/lib/grades/portfolio";
import {
  createStudentGroup,
  removeStudentGroup,
  sortedStudentGroups,
} from "@/lib/student-groups";
import { LecturerPicker } from "@/components/exam/lecturer-picker";

/** Schritt 4: Prüfer (Teilnoten je Dozent) und Gruppen */
export function PeopleStep({
  project,
  setProject,
}: {
  project: ExamProject;
  setProject: (updater: (prev: ExamProject) => ExamProject) => void;
}) {
  const portfolio = isPortfolioExam(project.examType);
  const groups = sortedStudentGroups(project);
  const perLecturer = project.portfolioPerLecturerGrading === true;

  return (
    <div className="space-y-5">
      {portfolio && (
        <section className="space-y-3">
          <div className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-0.5">
              <Label htmlFor="setup-per-lecturer" className="text-sm">
                Teilnoten je Dozent (Gleichgewichtung)
              </Label>
              <p className="text-xs text-muted-foreground">
                {project.portfolioCriteriaMode
                  ? "Jeder Dozent bewertet die Kriterien je Teilleistung; die Teilnote ist das Mittel der Dozenten."
                  : "Jeder Dozent vergibt eine Note je Teilleistung; die Teilnote ist das Mittel der Dozenten."}
              </p>
            </div>
            <Switch
              id="setup-per-lecturer"
              checked={perLecturer}
              onCheckedChange={(on) =>
                setProject((prev) => (on ? seedLecturerGradesFromSimple(prev) : collapseLecturerGradesToSimple(prev)))
              }
            />
          </div>
          {perLecturer && (
            <div className="space-y-1">
              <LecturerPicker
                value={project.lecturers ?? []}
                onChange={(lecturers) => setProject((prev) => ({ ...prev, lecturers }))}
                id="setup-lecturers"
              />
              {(project.lecturers ?? []).length === 0 && (
                <p className="text-xs text-amber-800 dark:text-amber-200">Bitte mindestens einen Dozenten eintragen.</p>
              )}
            </div>
          )}
        </section>
      )}

      {supportsStudentGroups(project.examType) && (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">Gruppen</p>
              <p className="text-xs text-muted-foreground">
                Für Gruppenarbeiten: Gruppen hier anlegen, Personen in der Bewertung zuordnen. Dort lässt
                sich mit „Gruppenleistung“ ein Wert für alle Mitglieder eintragen.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setProject((prev) => ({
                  ...prev,
                  studentGroups: [
                    ...(prev.studentGroups ?? []),
                    createStudentGroup(`Gruppe ${(prev.studentGroups?.length ?? 0) + 1}`, prev.studentGroups ?? []),
                  ],
                }))
              }
            >
              <Plus className="size-4" />
              Gruppe
            </Button>
          </div>
          {groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch keine Gruppen (optional).</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {groups.map((g) => {
                const n = Object.values(project.students).filter((s) => s.groupId === g.id).length;
                return (
                  <div key={g.id} className="flex items-center gap-2 rounded-lg border px-2 py-1.5">
                    <Input
                      className="h-8"
                      value={g.name}
                      aria-label="Gruppenname"
                      onChange={(e) =>
                        setProject((prev) => ({
                          ...prev,
                          studentGroups: (prev.studentGroups ?? []).map((x) =>
                            x.id === g.id ? { ...x, name: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{n} Pers.</span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Gruppe ${g.name} entfernen`}
                      onClick={() => setProject((prev) => removeStudentGroup(prev, g.id))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
