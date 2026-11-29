"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Archive, ArrowRight, Check, HardDrive, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ChangePlan } from "@/lib/grades/assessment-change";
import { formatArchiveDate } from "@/lib/grades/assessment-change";
import type { ExamProject } from "@/lib/types";
import { downloadAndMarkBackup } from "@/lib/backup-actions";
import { hasSubstantialData, isBackupStale } from "@/lib/backup-status";

/**
 * Wechsel-Assistent: zeigt vor jedem Wechsel, was erhalten bleibt, umgerechnet
 * oder archiviert wird, bietet eine Sicherung an und verlangt eine
 * ausdrückliche Bestätigung (zusätzlich, wenn Noten bereits exportiert wurden).
 */
export function AssessmentChangeDialog({
  open,
  title,
  plan,
  project,
  setProject,
  confirmLabel = "Wechsel durchführen",
  restoreChoice,
  onRestoreChoiceChange,
  onCancel,
  onConfirm,
  extra,
}: {
  open: boolean;
  title: string;
  plan: ChangePlan | null;
  project: ExamProject;
  setProject: (updater: ExamProject | ((prev: ExamProject) => ExamProject)) => void;
  confirmLabel?: string;
  /** Archivierte Werte der Zielbewertungsart wiederherstellen? (nur wenn vorhanden) */
  restoreChoice?: boolean;
  onRestoreChoiceChange?: (restore: boolean) => void;
  onCancel: () => void;
  onConfirm: () => void;
  /** Zusätzliche Auswahl oben im Dialog (z. B. Bewertungsart der neuen Prüfungsform) */
  extra?: React.ReactNode;
}) {
  const [understood, setUnderstood] = useState(false);
  const [exportAck, setExportAck] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setUnderstood(false);
      setExportAck(false);
      setBackupMsg(null);
    }
  }, [open, plan?.toLabel]);

  if (!plan) return null;
  const needsBackup = hasSubstantialData(project) && isBackupStale(project);
  const canConfirm = understood && (!plan.exportedAt || exportAck);

  const backup = async () => {
    setBackupBusy(true);
    setBackupMsg(null);
    try {
      await downloadAndMarkBackup(project, setProject);
      setBackupMsg("Sicherung heruntergeladen.");
    } catch (e) {
      setBackupMsg(e instanceof Error ? e.message : "Sicherung fehlgeschlagen.");
    } finally {
      setBackupBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent className="max-h-[min(92vh,44rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{plan.fromLabel}</span>
            <ArrowRight className="size-3.5" aria-hidden />
            <span className="font-medium text-foreground">{plan.toLabel}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          {extra}
          {plan.restorable && onRestoreChoiceChange && (
            <label className="flex items-start gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
              <Checkbox
                checked={restoreChoice !== false}
                onCheckedChange={(v) => onRestoreChoiceChange(v === true)}
                className="mt-0.5"
              />
              <span>
                <span className="font-medium">Archivierte Werte wiederherstellen</span>
                <span className="block text-xs text-muted-foreground">
                  Stand vom {formatArchiveDate(plan.restorable.archivedAt)} ·{" "}
                  {plan.restorable.personCount} Person(en) mit Werten. Ohne Häkchen
                  startet die Bewertungsart neu.
                </span>
              </span>
            </label>
          )}

          <PlanList icon={<Check className="size-4 text-emerald-600" />} title="Bleibt erhalten" items={plan.keep} />
          <PlanList icon={<RefreshCw className="size-4 text-primary" />} title="Wird übernommen bzw. umgerechnet" items={plan.convert} />
          {plan.archive.length > 0 && (
            <PlanList icon={<Archive className="size-4 text-amber-600" />} title="Wird archiviert" items={plan.archive} />
          )}
          {plan.warnings.length > 0 && (
            <div
              role="alert"
              className="space-y-1 rounded-lg border border-amber-500/60 bg-amber-50 p-3 text-amber-950 dark:bg-amber-950/40 dark:text-amber-50"
            >
              {plan.warnings.map((w) => (
                <p key={w} className="flex gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {w}
                </p>
              ))}
            </div>
          )}

          {hasSubstantialData(project) && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-3">
              <HardDrive className="size-4 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 text-xs text-muted-foreground">
                {needsBackup
                  ? "Empfohlen: vor dem Wechsel eine JSON-Sicherung herunterladen."
                  : "Die Sicherung ist aktuell."}
              </span>
              <Button type="button" size="sm" variant={needsBackup ? "default" : "outline"} disabled={backupBusy} onClick={backup}>
                {backupBusy ? "…" : "Sicherung herunterladen"}
              </Button>
              {backupMsg && <span className="w-full text-xs">{backupMsg}</span>}
            </div>
          )}

          <label className="flex items-start gap-2">
            <Checkbox checked={understood} onCheckedChange={(v) => setUnderstood(v === true)} className="mt-0.5" />
            <span>Ich habe die Auswirkungen geprüft und möchte den Wechsel durchführen.</span>
          </label>
          {plan.exportedAt && (
            <label className="flex items-start gap-2 font-medium">
              <Checkbox checked={exportAck} onCheckedChange={(v) => setExportAck(v === true)} className="mt-0.5" />
              <span>
                Mir ist bekannt, dass die am {formatArchiveDate(plan.exportedAt)} exportierten
                Noten danach neu gemeldet werden müssen.
              </span>
            </label>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Abbrechen
          </Button>
          <Button type="button" disabled={!canConfirm} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PlanList({ icon, title, items }: { icon: React.ReactNode; title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="mb-1 flex items-center gap-2 font-medium">
        {icon}
        {title}
      </p>
      <ul className="ml-6 list-disc space-y-0.5 text-muted-foreground">
        {items.map((it) => (
          <li key={it}>{it}</li>
        ))}
      </ul>
    </div>
  );
}
