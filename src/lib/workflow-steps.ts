import {
  hasOpenGrading,
  openGradingSummary,
  countOpenGradingTasks,
} from "@/lib/grades/open-grading";
import { listUnresolvedOrphans } from "@/lib/matching/orphan-resolution";
import { orphanCount } from "@/lib/matching/merge-candidates";
import {
  backupStatusLabel,
  hasSubstantialData,
  isBackupStale,
} from "@/lib/backup-status";
import {
  backupAfterGradesDone,
  backupAfterImportDone,
  gradesDataComplete,
  importsComplete,
} from "@/lib/workflow-milestones";
import {
  isSubAreaMappingComplete,
  needsSubAreaMapping,
  subAreaMappingSummary,
} from "@/lib/grades/subarea-mapping";
import {
  HISINONE_LABEL,
  isHisManualAssessmentExam,
  isOnlineStyleExam,
  isPortfolioExam,
  isStaCriteriaExam,
  isStaManualExam,
  type EnrichedStudentRow,
  type ExamProject,
  type ExamStatistics,
} from "@/lib/types";
import { buildEnrichedRows } from "@/lib/matching/match";
import { buildSetupSteps } from "@/lib/grades/setup-status";
import { computeStatistics } from "@/lib/grades/statistics";
import { validateForExport } from "@/lib/validations";

export type WorkflowStep = {
  id: string;
  done: boolean;
  label: string;
  href: string;
  detail: string;
  critical?: boolean;
  actionLabel?: string;
};

export {
  importsComplete,
  backupAfterImportDone,
  backupAfterGradesDone,
  backupAfterMatchingDone,
} from "@/lib/workflow-milestones";

export function gradesComplete(
  project: ExamProject,
  rows: EnrichedStudentRow[],
  stats: ExamStatistics
): boolean {
  if (!gradesDataComplete(project, stats.graded)) return false;
  const his = rows.filter((r) => r.inHis);
  if (his.length === 0) return stats.graded > 0;
  return his.every(
    (r) => r.status === "no_show" || r.finalGrade != null
  );
}

function formatMilestoneAt(iso?: string): string {
  if (!iso) return "";
  try {
    return ` · ${new Date(iso).toLocaleString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  } catch {
    return "";
  }
}

/**
 * Vollständige Workflow-Schritte für Übersicht und Sidebar.
 */
export function buildWorkflowSteps(
  project: ExamProject,
  rows: EnrichedStudentRow[],
  stats: ExamStatistics,
  examId: string
): WorkflowStep[] {
  const isKlausur = project.examType === "written";
  const isHisManual = isHisManualAssessmentExam(project.examType);
  const skipAttendance = isKlausur || isHisManual;
  const onlineStyle = isOnlineStyleExam(project.examType);
  const openGrading = hasOpenGrading(project);
  const openGradingCount = countOpenGradingTasks(project);
  const unresolvedN = onlineStyle
    ? listUnresolvedOrphans(project, rows).length
    : 0;
  const orphanN = onlineStyle ? orphanCount(project) : 0;
  const mergeN = (project.identityMerges ?? []).filter((m) => m.active).length;
  const dismissN = (project.identityDismissals ?? []).filter(
    (d) => d.active
  ).length;
  const backupOk = hasSubstantialData(project) && !isBackupStale(project);
  const backupStale = isBackupStale(project);
  const importsOk = importsComplete(project);
  const gradesOk = gradesComplete(project, rows, stats);
  const gradedExportReady = rows.filter(
    (r) => r.status === "export_ready"
  ).length;
  const importBackupDone = backupAfterImportDone(project);
  const gradesBackupDone = backupAfterGradesDone(project) && gradesOk;
  const subMapNeeded = needsSubAreaMapping(project);
  const subMapOk = isSubAreaMappingComplete(project);
  const hisInRows = rows.filter((r) => r.inHis);
  /** Bewertet oder explizit/importiert No-Show */
  const isPersonAssessmentComplete = (r: (typeof rows)[0]) =>
    r.status === "no_show" ||
    (r.finalGrade != null &&
      (r.status === "export_ready" || r.status === "graded"));
  const staCriteriaReady =
    isStaCriteriaExam(project.examType) &&
    (project.criteria?.length ?? 0) > 0 &&
    hisInRows.length > 0 &&
    hisInRows.every(isPersonAssessmentComplete);
  const staManualReady =
    isStaManualExam(project.examType) &&
    hisInRows.length > 0 &&
    hisInRows.every(
      (r) =>
        r.status === "no_show" ||
        (r.finalGrade != null && (r.gradeOverride != null || r.hasPoints))
    );
  const portfolioReady =
    isPortfolioExam(project.examType) &&
    (project.portfolioComponents?.length ?? 0) > 0 &&
    hisInRows.length > 0 &&
    hisInRows.every(isPersonAssessmentComplete);
  const pointsDone = isHisManual
    ? isStaCriteriaExam(project.examType)
      ? staCriteriaReady
      : isPortfolioExam(project.examType)
        ? portfolioReady
        : staManualReady
    : project.points.length > 0 &&
      !openGrading &&
      (!subMapNeeded || subMapOk);

  const setup = buildSetupSteps(project);
  const setupOpen = setup.find((s) => !s.done && s.id !== "zusammenfassung");
  const steps: WorkflowStep[] = [
    {
      id: "setup",
      done: setupOpen == null,
      label: "Bewertungsaufbau",
      href: `/exam/${examId}/setup`,
      detail: setupOpen
        ? `${setupOpen.title}: ${setupOpen.summary}`
        : setup[0]?.summary ?? "Festgelegt",
      actionLabel: setupOpen ? "Festlegen" : "Öffnen",
    },
    {
      id: "his",
      done: project.hisRows.length > 0,
      label: "Teilnehmerliste",
      href: `/exam/${examId}/import`,
      detail:
        project.hisRows.length > 0
          ? `${project.hisRows.length} Anmeldungen importiert`
          : "Noch nicht importiert",
      actionLabel: project.hisRows.length > 0 ? "Öffnen" : "Importieren",
    },
    ...(skipAttendance
      ? []
      : [
          {
            id: "attendance",
            done: project.attendance.length > 0,
            label: "Antrittsliste",
            href: `/exam/${examId}/import`,
            detail:
              project.attendance.length > 0
                ? `${project.attendance.length} Moodle · ${stats.attended} gematcht${
                    stats.attendedOrphan > 0
                      ? ` · ${stats.attendedOrphan} ohne ${HISINONE_LABEL}`
                      : ""
                  }`
                : "Noch nicht importiert",
            actionLabel:
              project.attendance.length > 0 ? "Öffnen" : "Importieren",
          } satisfies WorkflowStep,
        ]),
    ...(onlineStyle
      ? [
          {
            id: "matching",
            done: unresolvedN === 0,
            label: "Matrikel-Zuordnung",
            href: `/exam/${examId}/matching`,
            detail:
              unresolvedN > 0
                ? `${unresolvedN} ungeprüfte Orphan(s) – Export gesperrt`
                : orphanN > 0 || mergeN + dismissN > 0
                  ? `Geprüft${mergeN > 0 ? ` · ${mergeN} Merge(s)` : ""}${
                      dismissN > 0 ? ` · ${dismissN} Ablehnung(en)` : ""
                    }`
                  : project.attendance.length === 0
                    ? "Zuerst Antrittsliste importieren"
                    : "Keine Sonderfälle",
            critical: unresolvedN > 0,
            actionLabel: unresolvedN > 0 ? "Jetzt prüfen" : "Zur Zuordnung",
          } satisfies WorkflowStep,
        ]
      : []),
    ...(isStaManualExam(project.examType)
      ? [
          {
            id: "points",
            done: pointsDone,
            label: "Noten manuell",
            href: `/exam/${examId}/grades`,
            detail: pointsDone
              ? `${hisInRows.filter((r) => r.finalGrade != null).length} Noten vergeben`
              : "Noten in der Notenübersicht eintragen",
            critical: importsOk && !pointsDone,
            actionLabel: pointsDone ? "Öffnen" : "Noten eintragen",
          } satisfies WorkflowStep,
        ]
      : isStaCriteriaExam(project.examType)
        ? [
            {
              id: "points",
              done: pointsDone,
              label: "Kriterienbewertung",
              href:
                (project.criteria?.length ?? 0) === 0
                  ? `/exam/${examId}/setup?step=struktur`
                  : `/exam/${examId}/assessment`,
              detail:
                (project.criteria?.length ?? 0) === 0
                  ? "Zuerst Kriterien im Bewertungsaufbau anlegen"
                  : pointsDone
                    ? "Alle Kriterien bewertet"
                    : `${project.criteria?.length ?? 0} Kriterien – Werte eintragen`,
              critical: importsOk && !pointsDone,
              actionLabel:
                (project.criteria?.length ?? 0) === 0
                  ? "Kriterien definieren"
                  : "Bewerten",
            } satisfies WorkflowStep,
          ]
        : isPortfolioExam(project.examType)
          ? [
              {
                id: "points",
                done: pointsDone,
                label: "Teilnoten (Portfolio)",
                href:
                  (project.portfolioComponents?.length ?? 0) === 0
                    ? `/exam/${examId}/setup?step=struktur`
                    : `/exam/${examId}/assessment`,
                detail:
                  (project.portfolioComponents?.length ?? 0) === 0
                    ? "Zuerst Teilleistungen im Bewertungsaufbau festlegen"
                    : pointsDone
                      ? "Alle Teilnoten vergeben"
                      : `${project.portfolioComponents?.length ?? 0} Teilleistungen – Noten eintragen`,
                critical: importsOk && !pointsDone,
                actionLabel:
                  (project.portfolioComponents?.length ?? 0) === 0
                    ? "Teilleistungen"
                    : "Teilnoten",
              } satisfies WorkflowStep,
            ]
          : [
              {
                id: "points",
                done: pointsDone,
                label: isKlausur ? "Punkte (Vorlage)" : "Punkte & Bewertung",
                href:
                  openGrading || (subMapNeeded && !subMapOk)
                    ? `/exam/${examId}/detail-points`
                    : `/exam/${examId}/import?focus=points`,
                detail:
                  project.points.length === 0
                    ? isKlausur
                      ? "Vorlage exportieren & importieren"
                      : "Noch keine Punkte importiert"
                    : openGrading
                      ? openGradingSummary(project)
                      : subMapNeeded && !subMapOk
                        ? subAreaMappingSummary(project)
                        : `${project.points.length} mit Punkten · alle Aufgaben bewertet`,
                critical: openGrading || (subMapNeeded && !subMapOk),
                actionLabel: openGrading
                  ? "Jetzt bewerten"
                  : subMapNeeded && !subMapOk
                    ? "Teilgebiete zuordnen"
                    : project.points.length > 0
                      ? "Öffnen"
                      : "Importieren",
              } satisfies WorkflowStep,
            ]),
    {
      id: "backup-import",
      done: importBackupDone,
      label: "Sicherung nach Import",
      href: `/exam/${examId}/export?stage=import#sicherung`,
      detail: !importsOk
        ? isHisManual || isKlausur
          ? "Zuerst Teilnehmerliste importieren oder manuell erfassen"
          : `Zuerst ${HISINONE_LABEL}, Antritt und Punkte importieren`
        : importBackupDone
          ? `Erledigt${formatMilestoneAt(
              project.workflowMilestones?.backupAfterImportAt
            )}${
              onlineStyle
                ? " · reine Punkte-Updates erfordern keine erneute Import-Sicherung"
                : ""
            }`
          : "JSON-Sicherung …_nach-Import",
      critical: importsOk && !importBackupDone,
      actionLabel: importBackupDone ? "Öffnen" : "Jetzt sichern",
    },
    {
      id: "grades",
      done:
        gradesOk &&
        (!subMapNeeded || subMapOk) &&
        (!isHisManual || pointsDone),
      label: isStaManualExam(project.examType)
        ? "Notenübersicht"
        : "Noten berechnet",
      href:
        isStaCriteriaExam(project.examType) || isPortfolioExam(project.examType)
          ? `/exam/${examId}/assessment`
          : isStaManualExam(project.examType)
            ? `/exam/${examId}/grades`
            : openGrading || (subMapNeeded && !subMapOk)
              ? `/exam/${examId}/detail-points`
              : `/exam/${examId}/grades`,
      detail: isHisManual
        ? pointsDone
          ? `${stats.graded} Noten vorhanden`
          : "Bewertung noch unvollständig"
        : openGrading
          ? `Notenschlüssel gesperrt – ${openGradingCount.people} Person(en), ${openGradingCount.tasks} Aufgabe(n) offen`
          : subMapNeeded && !subMapOk
            ? "Zuerst Teilgebiet-Zuordnung bestätigen"
            : stats.graded > 0
              ? `${stats.graded} Noten vorhanden`
              : "Noch keine Noten",
      critical:
        (!isHisManual && (openGrading || (subMapNeeded && !subMapOk))) ||
        (isHisManual && importsOk && !pointsDone),
      actionLabel: isHisManual
        ? pointsDone
          ? "Zur Notenübersicht"
          : "Bewertung fortsetzen"
        : openGrading
          ? "Bewertung abschließen"
          : subMapNeeded && !subMapOk
            ? "Teilgebiete zuordnen"
            : "Zur Notenübersicht",
    },
    {
      id: "backup-grades",
      done: gradesBackupDone,
      label: "Sicherung nach Noten",
      href: `/exam/${examId}/export?stage=grades#sicherung`,
      detail: !gradesOk
        ? "Zuerst Bewertung abschließen und Noten berechnen"
        : gradesBackupDone
          ? `Erledigt${formatMilestoneAt(
              project.workflowMilestones?.backupAfterGradesAt
            )}`
          : "JSON-Sicherung …_nach-Noten – vor dem Export",
      critical: gradesOk && !gradesBackupDone,
      actionLabel: gradesBackupDone ? "Öffnen" : "Jetzt sichern",
    },
    {
      id: "documents",
      done:
        gradedExportReady > 0 &&
        backupOk &&
        !openGrading &&
        (!onlineStyle || unresolvedN === 0) &&
        (!subMapNeeded || subMapOk) &&
        validateForExport(project, rows).every((i) => i.level !== "error"),
      label: "Dokumente / HISinOne-Export",
      href: !backupOk
        ? `/exam/${examId}/export#sicherung`
        : openGrading || (subMapNeeded && !subMapOk)
          ? `/exam/${examId}/detail-points`
          : onlineStyle && unresolvedN > 0
            ? `/exam/${examId}/matching`
            : `/exam/${examId}/documents`,
      detail: openGrading
        ? "Zuerst alle Aufgaben bewerten (Export gesperrt)"
        : subMapNeeded && !subMapOk
          ? "Zuerst Teilgebiet-Zuordnung"
          : !backupOk
            ? `Aktuelle Sicherung erforderlich (${backupStatusLabel(project)})`
            : onlineStyle && unresolvedN > 0
              ? "Zuerst Matrikel-Zuordnung abschließen"
              : gradedExportReady > 0
                ? `${gradedExportReady} mit Note exportbereit` +
                  (stats.noShow > 0 ? ` · ${stats.noShow} No-Show(s)` : "")
                : "Noch nicht exportbereit",
      critical:
        openGrading ||
        (subMapNeeded && !subMapOk) ||
        (backupStale && hasSubstantialData(project)) ||
        (onlineStyle && unresolvedN > 0),
      actionLabel: openGrading
        ? "Bewertung abschließen"
        : subMapNeeded && !subMapOk
          ? "Teilgebiete zuordnen"
          : !backupOk
            ? "Zuerst sichern"
            : onlineStyle && unresolvedN > 0
              ? "Zuordnung prüfen"
              : "Zu Dokumente",
    },
  ];

  return steps;
}

export function workflowProgress(steps: WorkflowStep[]): {
  doneCount: number;
  totalCount: number;
  progressPct: number;
  nextOpen: WorkflowStep | undefined;
} {
  const doneCount = steps.filter((s) => s.done).length;
  const totalCount = steps.length;
  return {
    doneCount,
    totalCount,
    progressPct: totalCount > 0 ? (doneCount / totalCount) * 100 : 0,
    nextOpen: steps.find((s) => !s.done),
  };
}

export type ExamWorkflowSummary = {
  doneCount: number;
  totalCount: number;
  progressPct: number;
  complete: boolean;
  nextOpen: WorkflowStep | undefined;
  /** Kurztext für Karten (nächster Schritt oder Abgeschlossen) */
  statusLabel: string;
};

/** Manuell in der Übersicht als abgeschlossen markiert. */
export function isWorkflowManuallyCompleted(project: ExamProject): boolean {
  return Boolean(project.workflowManuallyCompletedAt);
}

/**
 * Workflow-Zusammenfassung für die Prüfungsübersicht (Hauptseite).
 * Berechnet Enriched Rows + Stats pro Projekt – bei üblichen Listengrößen unkritisch.
 */
export function getExamWorkflowSummary(
  project: ExamProject
): ExamWorkflowSummary {
  const rows = buildEnrichedRows(project);
  const stats = computeStatistics(rows, project.gradeSchema, undefined, project);
  const steps = buildWorkflowSteps(project, rows, stats, project.id);
  const { doneCount, totalCount, progressPct, nextOpen } =
    workflowProgress(steps);
  const autoComplete = totalCount > 0 && doneCount === totalCount;
  const manual = isWorkflowManuallyCompleted(project);
  const complete = autoComplete;
  const statusLabel = manual && !autoComplete
    ? `Archiviert · ${doneCount}/${totalCount}`
    : autoComplete
      ? `Abgeschlossen · ${doneCount}/${totalCount}`
      : nextOpen
        ? `${nextOpen.label} · ${doneCount}/${totalCount}`
        : totalCount === 0
          ? "Kein Workflow"
          : `${doneCount}/${totalCount}`;
  return {
    doneCount,
    totalCount,
    progressPct: autoComplete ? 100 : progressPct,
    complete,
    nextOpen: autoComplete ? undefined : nextOpen,
    statusLabel,
  };
}
