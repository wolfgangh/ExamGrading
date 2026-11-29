"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useExamContext } from "@/components/exam/exam-context";
import { ImportDropzone } from "@/components/import/import-dropzone";
import { ImportPreviewDialog } from "@/components/import/import-preview-dialog";
import { Badge } from "@/components/ui/badge";
import {
  loadWorkbookFromFile,
  pickPointsWorksheet,
  worksheetToMatrix,
} from "@/lib/excel/workbook";
import { fileToBase64 } from "@/lib/excel/binary";
import { parseHisMatrix } from "@/lib/excel/parse-his";
import { parseAttendanceMatrix } from "@/lib/excel/parse-attendance";
import { parsePointsMatrix } from "@/lib/excel/parse-moodle-points";
import {
  buildHisSourceFromParse,
  findHisSourceExamNumberConflict,
  removeHisSource,
  upsertHisSource,
} from "@/lib/his-sources";
import {
  clearMilestonesOnPointsReimport,
  clearWorkflowMilestonesOnImport,
} from "@/lib/workflow-milestones";
import {
  applyMoodlePointRoundingToPointsList,
  getMoodlePointsRoundStep,
  isMoodleRoundStepActive,
  moodleRoundImportWarning,
  moodleRoundStepLabel,
} from "@/lib/grades/round-half-points";
import { normalizeMatriculation } from "@/lib/matching/matriculation";
import type {
  ExamProject,
  ImportLogEntry,
  ImportType,
  PointsRecord,
  Student,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { exportPointsTemplate } from "@/lib/excel/export-points-template";
import {
  exportTaskPointsTemplate,
  parseTaskPointsMatrix,
  readBonusColumn,
} from "@/lib/excel/task-points";
import { getPointsEntryMode, usesTaskEntry } from "@/lib/grades/task-structure";
import { getBonusConfig } from "@/lib/grades/bonus";
import { Download, Trash2 } from "lucide-react";
import {
  HISINONE_LABEL,
  isHisManualAssessmentExam,
  isOnlineStyleExam,
} from "@/lib/types";
import { ManualParticipantsPanel } from "@/components/import/manual-participants-panel";
import { BonusListImport } from "@/components/import/bonus-list-import";
import {
  getHisinoneSources,
  listManualParticipants,
  takeOverManualParticipantsByHis,
} from "@/lib/manual-participants";
import {
  getParticipantSources,
  toggleParticipantSource,
} from "@/lib/participant-sources";
import { ParticipantSourceToggle } from "@/components/exam/participant-source-toggle";
import { MoreOptions, PageHeader, StepCard } from "@/components/layout/page-kit";
import { SECTION_SCROLL_MT } from "@/components/layout/page-section-nav";
import { cn } from "@/lib/utils";

type PreviewState = {
  type: ImportType;
  fileName: string;
  rowCount: number;
  preview: Record<string, string>[];
  warnings: string[];
  errors: string[];
  apply: () => void;
  isPointsReimport?: boolean;
  hisCollisionLabel?: string;
};

/** Beim Punkte-Reimport Overrides, No-Show und Korrekturfelder behalten. */
function preservePointsMetaOnReimport(
  rec: PointsRecord,
  old: PointsRecord
): PointsRecord {
  return {
    ...rec,
    gradeOverride: old.gradeOverride,
    totalOverride: old.totalOverride,
    previousGrade: old.previousGrade ?? rec.previousGrade,
    comment: old.comment ?? rec.comment,
    notAttended: old.notAttended,
    secondCorrectionPoints: old.secondCorrectionPoints,
    secondCorrectionNotes: old.secondCorrectionNotes,
    criterionValues: old.criterionValues ?? rec.criterionValues,
    portfolioGrades: old.portfolioGrades ?? rec.portfolioGrades,
    portfolioGradesByLecturer:
      old.portfolioGradesByLecturer ?? rec.portfolioGradesByLecturer,
    portfolioCriterionValues:
      old.portfolioCriterionValues ?? rec.portfolioCriterionValues,
    portfolioCriterionValuesByLecturer:
      old.portfolioCriterionValuesByLecturer ??
      rec.portfolioCriterionValuesByLecturer,
    manualProgramCode: old.manualProgramCode ?? rec.manualProgramCode,
    source:
      old.gradeOverride != null ||
      old.totalOverride != null ||
      old.notAttended
        ? "mixed"
        : rec.source,
  };
}

function mergeStudents(
  existing: Record<string, Student>,
  incoming: Student[]
): Record<string, Student> {
  const next = { ...existing };
  for (const s of incoming) {
    const key = normalizeMatriculation(s.matriculationNumber);
    if (!key) continue;
    const prev = next[key];
    next[key] = {
      matriculationNumber: s.matriculationNumber,
      lastName: s.lastName || prev?.lastName || "",
      firstName: s.firstName || prev?.firstName || "",
      email: s.email || prev?.email,
      attempt: s.attempt ?? prev?.attempt ?? null,
      groupId: prev?.groupId ?? s.groupId ?? null,
      takenOverFromManual: prev?.takenOverFromManual,
    };
  }
  return next;
}

/** HISinOne hat Vorrang: Personen der manuellen Liste in die HIS-Quelle übernehmen. */
function withHisTakeover(p: ExamProject): ExamProject {
  const { project: q, takeovers } = takeOverManualParticipantsByHis(p);
  if (takeovers.length === 0) return q;
  const msg = `${takeovers.length} Person(en) aus der manuellen Teilnehmerliste in ${HISINONE_LABEL} übernommen (Bewertungen bleiben): ${takeovers
    .map((t) => `${t.newName} (${t.key})`)
    .join(", ")}`;
  const [first, ...rest] = q.importLogs;
  return {
    ...q,
    importLogs: first
      ? [{ ...first, warnings: [msg, ...first.warnings] }, ...rest]
      : q.importLogs,
  };
}

export default function ImportPage() {
  const { project, setProject } = useExamContext();
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [openSteps, setOpenSteps] = useState<Set<string> | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [keepOverrides, setKeepOverrides] = useState(true);
  const [replaceAllPoints, setReplaceAllPoints] = useState(true);
  const keepOverridesRef = useRef(keepOverrides);
  const replaceAllPointsRef = useRef(replaceAllPoints);
  keepOverridesRef.current = keepOverrides;
  replaceAllPointsRef.current = replaceAllPoints;
  const hisReplaceRef = useRef(false);
  const pointsRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("focus") === "points") {
      pointsRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [searchParams]);

  if (!project) return null;

  const pushLog = (
    type: ImportType,
    fileName: string,
    log: Omit<ImportLogEntry, "at" | "fileName">
  ): ImportLogEntry => ({
    ...log,
    type,
    fileName,
    at: new Date().toISOString(),
  });

  const parseHisFile = async (file: File) => {
    const [wb, originalXlsxBase64] = await Promise.all([
      loadWorkbookFromFile(file),
      fileToBase64(file),
    ]);
    const sheet =
      wb.worksheets.find((s) => /noteneintrag|his|qis/i.test(s.name)) ??
      wb.worksheets[0];
    const matrix = worksheetToMatrix(sheet);
    const result = parseHisMatrix(matrix, { fileName: file.name });
    const source = buildHisSourceFromParse({
      rows: result.rows,
      meta: {
        ...result.meta,
        sheetName: sheet.name,
      },
      fileName: file.name,
      originalXlsxBase64,
      sheetName: sheet.name,
    });
    return { result, source, sheetName: sheet.name };
  };

  const handleHisFile = async (file: File) => {
    const { result, source } = await parseHisFile(file);

    const warnings = [...result.log.warnings];
    if (result.meta.examNumber) {
      warnings.unshift(`Prüfungsnummer: ${result.meta.examNumber}`);
    }
    if (source.programCode) {
      warnings.unshift(`Studiengang: ${source.programCode}`);
    }
    warnings.unshift(
      "Originaldatei gespeichert – Export bleibt HisinOne-kompatibel."
    );

    const collision = findHisSourceExamNumberConflict(project, source);
    if (collision) {
      hisReplaceRef.current = false;
      warnings.unshift(
        `Prüfungsnr. ${source.examNumber} ist bereits in „${collision.originalFileName || collision.label}“. Standard: zusätzlich behalten.`
      );
    }

    setPreview({
      type: "his",
      fileName: file.name,
      rowCount: result.rows.length,
      preview: result.preview,
      warnings,
      errors: result.log.errors,
      hisCollisionLabel: collision
        ? collision.originalFileName || collision.label
        : undefined,
      apply: () => {
        setProject((prev) => {
          const students = mergeStudents(
            prev.students,
            result.rows.map((r) => ({
              matriculationNumber: r.matriculationNumber,
              lastName: r.lastName,
              firstName: r.firstName,
            }))
          );
          const lecturers =
            prev.lecturers.length > 0
              ? prev.lecturers
              : result.meta.lecturers ?? prev.lecturers;
          const conflict = findHisSourceExamNumberConflict(prev, source);
          const replaceId =
            hisReplaceRef.current && conflict ? conflict.id : undefined;
          let next = upsertHisSource(prev, source, {
            replaceSourceId: replaceId,
          });
          next = {
            ...next,
            lecturers,
            students,
            importLogs: [
              pushLog("his", file.name, {
                ...result.log,
                warnings,
              }),
              ...prev.importLogs,
            ].slice(0, 30),
          };
          return clearWorkflowMilestonesOnImport(withHisTakeover(next));
        });
      },
    });
  };

  const handleHisFiles = async (files: File[]) => {
    if (files.length === 1) {
      await handleHisFile(files[0]);
      return;
    }
    // Mehrere Dateien: nacheinander einlesen und ohne Einzel-Preview hinzufügen
    for (const file of files) {
      const { result, source } = await parseHisFile(file);
      if (result.log.errors.length) continue;
      setProject((prev) => {
        const students = mergeStudents(
          prev.students,
          result.rows.map((r) => ({
            matriculationNumber: r.matriculationNumber,
            lastName: r.lastName,
            firstName: r.firstName,
          }))
        );
        const lecturers =
          prev.lecturers.length > 0
            ? prev.lecturers
            : result.meta.lecturers ?? prev.lecturers;
        const conflict = findHisSourceExamNumberConflict(prev, source);
        const extraWarn = conflict
          ? `Prüfungsnr. ${source.examNumber} schon in „${conflict.originalFileName || conflict.label}“ – als weitere Quelle behalten.`
          : null;
        return clearWorkflowMilestonesOnImport(withHisTakeover({
          ...upsertHisSource(prev, source),
          lecturers,
          students,
          importLogs: [
            pushLog("his", file.name, {
              ...result.log,
              warnings: [
                "Originaldatei gespeichert – Export bleibt HisinOne-kompatibel.",
                ...(extraWarn ? [extraWarn] : []),
                ...result.log.warnings,
              ],
            }),
            ...prev.importLogs,
          ].slice(0, 30),
        }));
      });
    }
  };

  const handleAttendance = async (file: File) => {
    const wb = await loadWorkbookFromFile(file);
    const sheet =
      wb.worksheets.find((s) => /antritt/i.test(s.name)) ?? wb.worksheets[0];
    const matrix = worksheetToMatrix(sheet);
    const result = parseAttendanceMatrix(matrix);

    const hisKeys = new Set(
      project.hisRows
        .map((r) => normalizeMatriculation(r.matriculationNumber))
        .filter(Boolean) as string[]
    );
    const matched = result.records.filter((a) => {
      const k = normalizeMatriculation(a.matriculationNumber);
      return k && hisKeys.has(k);
    }).length;
    const orphan = result.records.length - matched;
    const warnings = [...result.log.warnings];
    if (project.attendance.length > 0) {
      warnings.unshift(
        `Ersetzt die bisherige Antrittsliste (${project.attendance.length} Einträge).`
      );
    }
    warnings.unshift(
      `Matching: ${matched} in HIS gefunden, ${orphan} ohne HIS-Zuordnung.`
    );

    setPreview({
      type: "attendance",
      fileName: file.name,
      rowCount: result.records.length,
      preview: result.preview,
      warnings,
      errors: result.log.errors,
      apply: () => {
        setProject((prev) =>
          clearWorkflowMilestonesOnImport({
            ...prev,
            attendance: result.records,
            students: mergeStudents(prev.students, result.students),
            importLogs: [
              pushLog("attendance", file.name, {
                ...result.log,
                warnings,
                matched,
                unmatched: orphan,
              }),
              ...prev.importLogs,
            ].slice(0, 30),
          })
        );
      },
    });
  };

  const handlePoints = async (file: File) => {
    const wb = await loadWorkbookFromFile(file);
    const taskEntry = usesTaskEntry(project);
    // Aufgaben-Vorlage: Blatt „Punkte“; sonst Detailpunkte mit F-Spalten bevorzugen
    const sheet = taskEntry
      ? (wb.getWorksheet("Punkte") ?? wb.worksheets[0])
      : pickPointsWorksheet(wb);
    const matrix = worksheetToMatrix(sheet);
    const result = taskEntry
      ? parseTaskPointsMatrix(matrix, project)
      : parsePointsMatrix(matrix, project.subAreas, {
          knownStudents: project.students,
        });
    // Bonus-Spalte (auch in der Gesamtpunkte-Vorlage)
    const bonusCfg = getBonusConfig(project);
    if (!taskEntry && bonusCfg.mode !== "off") {
      const bonusMap = readBonusColumn(matrix, bonusCfg.mode);
      if (bonusMap) {
        result.records = result.records.map((rec) => {
          const k = normalizeMatriculation(rec.matriculationNumber);
          return k && bonusMap.has(k) ? { ...rec, bonus: bonusMap.get(k) ?? null } : rec;
        });
      }
    }
    const isReimport = project.points.length > 0;

    const warnings = [...result.log.warnings];
    if (wb.worksheets.length > 1) {
      warnings.unshift(`Arbeitsblatt „${sheet.name}“ verwendet.`);
    }
    if (
      !taskEntry &&
      project.examType !== "written" &&
      !result.questionDefs?.length &&
      result.records.length > 0
    ) {
      warnings.unshift(
        "Keine Aufgaben-Spalten (F 1, F 2, …) – Gesamtpunkte werden genutzt (bei THE optional Detailblatt wählen)."
      );
    }
    if (
      project.examType === "written" &&
      result.records.length > 0
    ) {
      warnings.unshift(
        "Klausur-Punkteimport: Match über Matrikelnummer. Personen ohne HIS erscheinen als Sonderfälle."
      );
    }
    if (isReimport) {
      warnings.unshift(
        `Re-Import: bisher ${project.points.length} Punktedatensätze – Optionen im Dialog prüfen.`
      );
      if (
        isOnlineStyleExam(project.examType) &&
        project.workflowMilestones?.backupAfterImportAt
      ) {
        warnings.unshift(
          project.workflowMilestones?.backupAfterGradesAt
            ? "Import-Sicherung bleibt gültig; bitte nach Noten erneut sichern (Sicherung nach Noten)."
            : "Import-Sicherung bleibt gültig. Nach abgeschlossener Bewertung erneut „Sicherung nach Noten“."
        );
      }
    }
    {
      const roundWarn = moodleRoundImportWarning(
        getMoodlePointsRoundStep(project)
      );
      if (roundWarn) warnings.unshift(roundWarn);
    }
    if (result.matchStats?.length) {
      const viaLogin = result.matchStats.find((m) => m.method === "login");
      if (viaLogin) {
        warnings.unshift(
          `${viaLogin.count} Zuordnung(en) über Anmeldename.`
        );
      }
    }
    if (Object.keys(project.students).length === 0) {
      warnings.unshift(
        "Noch keine Studentenstammdaten – bitte zuerst HIS und Antritt importieren (Match über Anmeldename)."
      );
    }

    setPreview({
      type: "points",
      fileName: file.name,
      rowCount: result.records.length,
      preview: result.preview,
      warnings,
      errors: result.log.errors,
      isPointsReimport: isReimport,
      apply: () => {
        const replace = replaceAllPointsRef.current;
        const keep = keepOverridesRef.current;
        setProject((prev) => {
          let nextPoints: PointsRecord[];

          if (replace) {
            nextPoints = result.records.map((rec) => {
              if (!keep) return rec;
              const key = normalizeMatriculation(rec.matriculationNumber);
              const old = prev.points.find(
                (p) =>
                  normalizeMatriculation(p.matriculationNumber) === key
              );
              if (!old) return rec;
              return preservePointsMetaOnReimport(rec, old);
            });
          } else {
            const byKey = new Map(
              prev.points.map((p) => [
                normalizeMatriculation(p.matriculationNumber) ??
                  p.matriculationNumber,
                p,
              ])
            );
            for (const rec of result.records) {
              const key =
                normalizeMatriculation(rec.matriculationNumber) ??
                rec.matriculationNumber;
              const old = byKey.get(key);
              if (old && keep) {
                byKey.set(key, preservePointsMetaOnReimport(rec, old));
              } else {
                byKey.set(key, rec);
              }
            }
            nextPoints = [...byKey.values()];
          }

          {
            const oldByKey = new Map(
              prev.points.map((p) => [normalizeMatriculation(p.matriculationNumber), p])
            );
            nextPoints = nextPoints.map((rec) => {
              if ("bonus" in rec) return rec;
              const old = oldByKey.get(normalizeMatriculation(rec.matriculationNumber));
              return old?.bonus != null ? { ...rec, bonus: old.bonus } : rec;
            });
          }
          const qDefs =
            result.questionDefs?.length > 0
              ? result.questionDefs
              : prev.questionDefs ?? [];
          {
            const step = getMoodlePointsRoundStep(prev);
            if (isMoodleRoundStepActive(step)) {
              nextPoints = applyMoodlePointRoundingToPointsList(
                nextPoints,
                qDefs,
                prev.subAreas,
                step
              );
            }
          }

          const next = {
            ...prev,
            points: nextPoints,
            questionDefs:
              result.questionDefs?.length > 0
                ? result.questionDefs
                : prev.questionDefs,
            students: mergeStudents(prev.students, result.students),
            importLogs: [
              pushLog("points", file.name, {
                ...result.log,
                warnings,
              }),
              ...prev.importLogs,
            ].slice(0, 30),
          };
          // THE/elektrP: reiner Punkte-Reimport invalidiert nur die
          // Noten-Sicherung (Import-/Matching-Sicherung bleiben).
          // Klausur u. a.: Punkte-Import strukturell → alle Meilensteine.
          if (isOnlineStyleExam(prev.examType)) {
            return clearMilestonesOnPointsReimport(next);
          }
          return clearWorkflowMilestonesOnImport(next);
        });
      },
    });
  };

  const lastByType = (type: ImportType) =>
    project.importLogs.find((l) => l.type === type);

  const hisSources = getHisinoneSources(project);
  const isKlausur = project.examType === "written";
  const isHisManual = isHisManualAssessmentExam(project.examType);
  const canExportTemplate = project.hisRows.length > 0;

  const taskEntry = usesTaskEntry(project);
  const taskCount = project.questionDefs?.length ?? 0;
  const downloadTemplate = async () => {
    if (!canExportTemplate) return;
    if (taskEntry) await exportTaskPointsTemplate(project);
    else await exportPointsTemplate(project);
  };

  const sources = getParticipantSources(project);
  const manualCount = listManualParticipants(project).length;
  const hisCount = hisSources.reduce((n, s) => n + s.rows.length, 0);
  const roundStep = getMoodlePointsRoundStep(project);
  const participantSummary =
    project.hisRows.length > 0
      ? `${project.hisRows.length} Person(en)` +
        (sources.his && sources.manual
          ? ` · ${hisCount} HISinOne, ${manualCount} manuell`
          : "")
      : "noch keine Teilnehmer";

  type ImportStep = {
    id: string;
    title: string;
    done: boolean;
    summary: string;
    body: React.ReactNode;
  };

  const participantBody = (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">Quelle:</span>
        <ParticipantSourceToggle
          value={sources}
          onToggle={(key) =>
            setProject((prev) => toggleParticipantSource(prev, key))
          }
        />
      </div>
      {sources.his && (
        <div id="import-his" className={cn("space-y-2", SECTION_SCROLL_MT)}>
          <ImportDropzone
            label="HISinOne-Datei"
            description="Eine oder mehrere Noteneintrags-Dateien (z. B. MEB + MBW). Wird ergänzt, nicht überschrieben."
            multiple
            onFiles={handleHisFiles}
          />
          <StatusLine count={hisCount} log={lastByType("his")} />
          {hisSources.length > 0 && (
            <div className="space-y-1 rounded-lg border p-2 text-xs">
              {hisSources.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span>
                    <Badge variant="outline" className="mr-1">
                      {s.programCode}
                    </Badge>
                    {s.examNumber || s.label} · {s.rows.length}
                  </span>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    onClick={() =>
                      setProject((prev) => removeHisSource(prev, s.id))
                    }
                    aria-label="HISinOne-Datei entfernen"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {sources.manual ? (
        <ManualParticipantsPanel
          id="import-manual"
          className={SECTION_SCROLL_MT}
          project={project}
          setProject={setProject}
        />
      ) : (
        <MoreOptions
          label={`Einzelne Teilnehmer manuell ergänzen${manualCount ? ` (${manualCount})` : ""}`}
        >
          <ManualParticipantsPanel
            id="import-manual"
            project={project}
            setProject={setProject}
          />
        </MoreOptions>
      )}
    </>
  );

  const steps: ImportStep[] = [
    {
      id: "teilnehmer",
      title: "Teilnehmerliste",
      done: project.hisRows.length > 0,
      summary: participantSummary,
      body: participantBody,
    },
  ];

  if (isKlausur) {
    steps.push({
      id: "punkte",
      title: "Punktevorlage und Punkte",
      done: project.points.length > 0,
      summary:
        project.points.length > 0
          ? `${project.points.length} Punkte-Datensätze`
          : "Vorlage herunterladen, ausfüllen, importieren",
      body: (
        <div
          ref={pointsRef}
          id="points-import"
          className={cn("space-y-3", SECTION_SCROLL_MT)}
        >
          <p className="text-sm text-muted-foreground">
            {taskEntry
              ? taskCount > 0
                ? `Erfassung ${getPointsEntryMode(project) === "subtask" ? "je Teilaufgabe" : "je Aufgabe"} (${taskCount} Spalten) – Gesamtpunkte werden berechnet. Struktur: `
                : "Noch keine Aufgaben angelegt – zuerst unter "
              : "Erfassung nur Gesamtpunkte (und Teilgebiete). Aufgaben und Maximalpunkte: "}
            <a
              href={`/exam/${project.id}/settings?tab=bewertung`}
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              Einstellungen › Bewertung
            </a>
            .{" "}
            {taskEntry && taskCount > 0 && (
              <>
                Punkte lassen sich auch direkt unter{" "}
                <a
                  href={`/exam/${project.id}/detail-points`}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Punkte › je Aufgabe
                </a>{" "}
                eintragen.
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canExportTemplate || (taskEntry && taskCount === 0)}
              onClick={() => void downloadTemplate()}
            >
              <Download className="size-4" />
              Punktevorlage herunterladen
            </Button>
            {!canExportTemplate && (
              <span className="text-xs text-muted-foreground">
                Zuerst die Teilnehmerliste anlegen.
              </span>
            )}
          </div>
          <ImportDropzone
            label={
              project.points.length > 0
                ? "Punkte aktualisieren"
                : "Ausgefüllte Vorlage importieren"
            }
            description="Matrikelnummer + Punkte; Personen außerhalb der Teilnehmerliste möglich."
            onFile={handlePoints}
          />
          <StatusLine count={project.points.length} log={lastByType("points")} />
        </div>
      ),
    });
  } else if (!isHisManual) {
    steps.push(
      {
        id: "antritt",
        title: "Antrittsliste (Moodle)",
        done: project.attendance.length > 0,
        summary:
          project.attendance.length > 0
            ? `${project.attendance.length} Antritte`
            : "Moodle-Export „Antritt zur Prüfung“",
        body: (
          <div
            id="import-antritt"
            className={cn("space-y-2", SECTION_SCROLL_MT)}
          >
            <ImportDropzone
              label={
                project.attendance.length > 0
                  ? "Antritt neu laden (ersetzt Liste)"
                  : "Antrittsliste importieren"
              }
              description="Moodle: E-Mail, Datum, Name, Vorname, Matrikelnummer."
              onFile={handleAttendance}
            />
            <StatusLine
              count={project.attendance.length}
              log={lastByType("attendance")}
            />
          </div>
        ),
      },
      {
        id: "punkte",
        title: "Punkte (Moodle / THE)",
        done: project.points.length > 0,
        summary:
          project.points.length > 0
            ? `${project.points.length} Punkte-Datensätze`
            : "Moodle-Bewertungsexport",
        body: (
          <div
            ref={pointsRef}
            id="points-import"
            className={cn("space-y-2", SECTION_SCROLL_MT)}
          >
            <p className="text-sm text-muted-foreground">
              Rundung beim Import:{" "}
              <span className="font-medium text-foreground">
                {moodleRoundStepLabel(roundStep)}
              </span>{" "}
              (
              <a
                href={`/exam/${project.id}/settings?tab=import`}
                className="text-primary underline-offset-2 hover:underline"
              >
                ändern
              </a>
              )
            </p>
            <ImportDropzone
              label={
                project.points.length > 0
                  ? "Punkte aktualisieren"
                  : "Punkte importieren"
              }
              description={
                project.points.length > 0
                  ? "Erneut importieren (Match: Anmeldename). Overrides optional behalten."
                  : "Moodle THE: Nachname, Vorname, Anmeldename, Bewertung/90 – Match über Anmeldename (zuerst Antritt laden)."
              }
              onFile={handlePoints}
            />
            <StatusLine
              count={project.points.length}
              log={lastByType("points")}
            />
          </div>
        ),
      }
    );
  }

  // Optionaler Schritt: Bonusliste (nur wenn ein Bonus aktiv ist)
  if (getBonusConfig(project).mode !== "off") {
    const bonusCount = project.points.filter((p) => p.bonus != null && p.bonus !== false).length;
    steps.push({
      id: "bonus",
      title: "Bonusliste (optional)",
      done: bonusCount > 0,
      summary: bonusCount > 0 ? `Bonus bei ${bonusCount} Person(en)` : "Wer erhält einen Bonus?",
      body: <BonusListImport project={project} setProject={setProject} />,
    });
  }

  const firstOpen = steps.findIndex((st) => !st.done);
  const expanded =
    openSteps ?? new Set([steps[firstOpen >= 0 ? firstOpen : 0].id]);
  const toggleStep = (id: string) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpenSteps(next);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="Import"
        description={
          isHisManual
            ? "Teilnehmerliste anlegen – aus HISinOne und/oder manuell."
            : isKlausur
              ? "Teilnehmerliste anlegen, dann Punktevorlage ausfüllen und importieren."
              : "Teilnehmerliste, Antrittsliste und Punkte aus Moodle – in dieser Reihenfolge."
        }
      />

      <div className="space-y-3">
        {steps.map((st, i) => (
          <StepCard
            key={st.id}
            id={`schritt-${st.id}`}
            index={i + 1}
            title={st.title}
            status={st.done ? "done" : "open"}
            summary={st.summary}
            open={expanded.has(st.id)}
            onToggle={() => toggleStep(st.id)}
          >
            {st.body}
          </StepCard>
        ))}
      </div>

      <MoreOptions label={`Import-Protokoll (${project.importLogs.length})`}>
        {project.importLogs.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Noch keine Importe durchgeführt.
          </p>
        ) : (
          project.importLogs.slice(0, 10).map((log, i) => (
            <div
              key={`${log.at}-${i}`}
              className="rounded-lg border px-3 py-2 text-sm"
            >
              <p className="font-medium">
                {log.type === "his"
                  ? "HISinOne"
                  : log.type === "attendance"
                    ? "Antritt"
                    : "Punkte"}{" "}
                · {log.fileName}
              </p>
              <p className="text-muted-foreground">
                {new Date(log.at).toLocaleString("de-DE")} · {log.rowCount}{" "}
                Zeilen
              </p>
              {log.warnings.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-xs text-muted-foreground">
                  {log.warnings.slice(0, 6).map((w, j) => (
                    <li key={j}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}
      </MoreOptions>

      <ImportPreviewDialog
        open={!!preview}
        onOpenChange={(o) => !o && setPreview(null)}
        title={
          preview?.type === "his"
            ? "HIS-Import bestätigen"
            : preview?.type === "attendance"
              ? "Antritts-Import bestätigen"
              : preview?.isPointsReimport
                ? "Punkte aktualisieren"
                : "Punkte-Import bestätigen"
        }
        description={
          preview?.type === "points"
            ? `${preview.rowCount} Zeilen – Re-Import nach Moodle-Korrektur möglich.`
            : undefined
        }
        preview={preview?.preview ?? []}
        warnings={preview?.warnings ?? []}
        errors={preview?.errors ?? []}
        rowCount={preview?.rowCount ?? 0}
        confirming={confirming}
        confirmLabel={
          preview?.type === "points"
            ? `${preview.rowCount} Punkte übernehmen`
            : undefined
        }
        extra={
          preview?.type === "his" && preview.hisCollisionLabel ? (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/80 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/30">
              <p className="font-medium">
                Gleiche Prüfungsnummer wie „{preview.hisCollisionLabel}“
              </p>
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  name="his-collision"
                  defaultChecked
                  onChange={() => {
                    hisReplaceRef.current = false;
                  }}
                />
                <span>Als weitere HIS-Quelle behalten (empfohlen)</span>
              </label>
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  name="his-collision"
                  onChange={() => {
                    hisReplaceRef.current = true;
                  }}
                />
                <span>Bestehende Quelle mit dieser Datei ersetzen</span>
              </label>
            </div>
          ) : preview?.type === "points" ? (
            <div className="space-y-2 rounded-lg border p-3 text-sm">
              <p className="font-medium">Aktualisierungsoptionen</p>
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  className="mt-1"
                  checked={replaceAllPoints}
                  onChange={() => setReplaceAllPoints(true)}
                />
                <span>
                  <strong>Ersetzen:</strong> Punkteliste durch Import
                  ersetzen (empfohlen nach Korrektur)
                </span>
              </label>
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  className="mt-1"
                  checked={!replaceAllPoints}
                  onChange={() => setReplaceAllPoints(false)}
                />
                <span>
                  <strong>Zusammenführen:</strong> nur Matrikelnummern aus
                  der Datei aktualisieren, übrige behalten
                </span>
              </label>
              <label className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={keepOverrides}
                  onChange={(e) => setKeepOverrides(e.target.checked)}
                />
                Manuelle Noten-/Punkte-Overrides und Kommentare behalten
              </label>
            </div>
          ) : null
        }
        onConfirm={() => {
          if (!preview) return;
          setConfirming(true);
          try {
            preview.apply();
            setPreview(null);
          } finally {
            setConfirming(false);
          }
        }}
      />
    </div>
  );
}

function StatusLine({
  count,
  log,
}: {
  count: number;
  log?: ImportLogEntry;
}) {
  return (
    <p className="text-center text-xs text-muted-foreground">
      {count > 0 ? (
        <>
          <span className="font-medium text-emerald-700 dark:text-emerald-400">
            {count} importiert
          </span>
          {log ? ` · ${log.fileName}` : null}
        </>
      ) : (
        "Noch nicht importiert"
      )}
    </p>
  );
}
