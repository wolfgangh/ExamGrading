"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  BookOpenCheck,
  FileQuestion,
  Home,
  Layers,
  Monitor,
  PenSquare,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AssessmentArchiveEntry, AssessmentMode, ExamProject } from "@/lib/types";
import {
  ASSESSMENT_MODE_HINTS,
  ASSESSMENT_MODE_LABELS,
  EXAM_FORMS,
  EXAM_FORM_HINTS,
  EXAM_FORM_SHORT,
  type AssessmentTarget,
  type ExamForm,
  currentTarget,
  modesForForm,
  targetLabel,
} from "@/lib/grades/assessment-model";
import {
  applyAssessmentChange,
  archiveLabel,
  deleteArchiveEntry,
  formatArchiveDate,
  planAssessmentChange,
  planRestoreArchive,
  restoreArchiveEntry,
  suggestedModeFor,
} from "@/lib/grades/assessment-change";
import { AssessmentChangeDialog } from "@/components/setup/assessment-change-dialog";
import { cn } from "@/lib/utils";

const FORM_ICONS: Record<ExamForm, typeof Monitor> = {
  elektr_p: Monitor,
  the: Home,
  written: PenSquare,
  sta: BookOpenCheck,
  portfolio: Layers,
  other: FileQuestion,
};

type Pending =
  | { kind: "change"; target: AssessmentTarget }
  | { kind: "restore"; entry: AssessmentArchiveEntry };

/** Schritt 1: Prüfungsform und Bewertungsart, Wechsel-Assistent, Archiv */
export function FormModeStep({
  project,
  setProject,
}: {
  project: ExamProject;
  setProject: (updater: ExamProject | ((prev: ExamProject) => ExamProject)) => void;
}) {
  const current = currentTarget(project);
  const [pending, setPending] = useState<Pending | null>(null);
  const [restore, setRestore] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AssessmentMode | null>(null);

  const plan = useMemo(() => {
    if (!pending) return null;
    if (pending.kind === "restore") return planRestoreArchive(project, pending.entry);
    return planAssessmentChange(project, pending.target, { restore });
  }, [pending, project, restore]);

  const choose = (target: AssessmentTarget) => {
    if (target.form === current.form && target.mode === current.mode) return;
    const p = planAssessmentChange(project, target);
    setNotice(null);
    if (!p.needsConfirmation) {
      setProject((prev) => applyAssessmentChange(prev, target));
      setNotice(`Umgestellt auf ${targetLabel(target)}.`);
      return;
    }
    setRestore(true);
    setPending({ kind: "change", target });
  };

  const confirm = () => {
    if (!pending) return;
    if (pending.kind === "restore") {
      const label = archiveLabel(pending.entry);
      setProject((prev) => restoreArchiveEntry(prev, pending.entry.mode));
      setNotice(`Archivierte Werte „${label}“ wiederhergestellt.`);
    } else {
      const t = pending.target;
      setProject((prev) => applyAssessmentChange(prev, t, { restore }));
      setNotice(`Umgestellt auf ${targetLabel(t)}.`);
    }
    setPending(null);
  };

  const formModes = modesForForm(current.form);
  const archive = project.assessmentArchive ?? [];

  const pendingTarget = pending?.kind === "change" ? pending.target : null;
  const targetModes = pendingTarget ? modesForForm(pendingTarget.form) : [];

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium">Prüfungsform</p>
        <div role="radiogroup" aria-label="Prüfungsform" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {EXAM_FORMS.map((f) => {
            const Icon = FORM_ICONS[f];
            const active = f === current.form;
            return (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose({ form: f, mode: suggestedModeFor(project, f) })}
                className={cn(
                  "flex items-start gap-2 rounded-lg border-2 px-3 py-2 text-left transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                )}
              >
                <Icon className={cn("mt-0.5 size-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{EXAM_FORM_SHORT[f]}</span>
                  <span className="block text-xs text-muted-foreground">{EXAM_FORM_HINTS[f]}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">Bewertungsart</p>
        {formModes.length <= 1 ? (
          <p className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
            <span className="font-medium">{ASSESSMENT_MODE_LABELS[current.mode]}</span>
            <span className="block text-xs text-muted-foreground">{ASSESSMENT_MODE_HINTS[current.mode]}</span>
          </p>
        ) : (
          <div role="radiogroup" aria-label="Bewertungsart" className={cn("grid gap-2", formModes.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {formModes.map((m) => {
              const active = m === current.mode;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => choose({ form: current.form, mode: m })}
                  className={cn(
                    "rounded-lg border-2 px-3 py-2 text-left transition-colors",
                    active ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                  )}
                >
                  <span className="block text-sm font-medium">{ASSESSMENT_MODE_LABELS[m]}</span>
                  <span className="block text-xs text-muted-foreground">{ASSESSMENT_MODE_HINTS[m]}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {notice && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </p>
      )}

      {archive.length > 0 && (
        <div className="space-y-2 rounded-lg border border-dashed p-3">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Archive className="size-4 text-amber-600" aria-hidden />
            Archivierte Bewertungswerte
          </p>
          {archive.map((e) => (
            <div key={e.mode} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{archiveLabel(e)}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {e.personCount > 0 ? `${e.personCount} Person(en) mit Werten` : "nur Struktur"} · archiviert am{" "}
                  {formatArchiveDate(e.archivedAt)}
                </span>
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setNotice(null);
                  setPending({ kind: "restore", entry: e });
                }}
              >
                Wiederherstellen
              </Button>
              {confirmDelete === e.mode ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      setProject((prev) => deleteArchiveEntry(prev, e.mode));
                      setConfirmDelete(null);
                      setNotice(`Archiv „${archiveLabel(e)}“ endgültig gelöscht.`);
                    }}
                  >
                    Endgültig löschen
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(null)}>
                    Abbrechen
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Archiv ${archiveLabel(e)} löschen`}
                  title="Endgültig löschen (nicht rückgängig zu machen)"
                  onClick={() => setConfirmDelete(e.mode)}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <AssessmentChangeDialog
        open={pending != null}
        title={pending?.kind === "restore" ? "Archivierte Werte wiederherstellen" : "Bewertungsaufbau ändern"}
        confirmLabel={pending?.kind === "restore" ? "Wiederherstellen" : "Wechsel durchführen"}
        plan={plan}
        project={project}
        setProject={setProject}
        restoreChoice={restore}
        onRestoreChoiceChange={pending?.kind === "change" ? setRestore : undefined}
        onCancel={() => setPending(null)}
        onConfirm={confirm}
        extra={
          pendingTarget && pendingTarget.form !== current.form && targetModes.length > 1 ? (
            <div>
              <p className="mb-1.5 font-medium">Bewertungsart für {EXAM_FORM_SHORT[pendingTarget.form]}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {targetModes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPending({ kind: "change", target: { form: pendingTarget.form, mode: m } })}
                    className={cn(
                      "rounded-lg border-2 px-3 py-1.5 text-left",
                      pendingTarget.mode === m ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                    )}
                  >
                    <span className="block text-sm font-medium">{ASSESSMENT_MODE_LABELS[m]}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null
        }
      />
    </div>
  );
}
