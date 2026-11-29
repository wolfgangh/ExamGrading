/** ExamGrade – Kerndatenmodell (Excel-Workflow HIS → Antritt → Punkte → Note) */

export type MatriculationKey = string;

/**
 * the / elektr_p: Antritt selbst ausgefüllt, Moodle-Punkte, Matrikel-Zuordnung
 * (elektrP = Ablauf wie THE, Prüfung vor Ort an der Hochschule)
 * sta_criteria: Studienarbeit mit gewichteten Kriterien
 * sta_manual: Studienarbeit mit manueller Note
 * portfolio: Portfolioprüfung – Teilnoten → gewichtete Gesamtnote
 */
export type ExamType =
  | "the"
  | "elektr_p"
  | "written"
  | "sta_criteria"
  | "sta_manual"
  | "portfolio"
  | "other";

/**
 * Aufrunden-Raster für Moodle/THE-Punkteimport (THE / elektrP).
 * "none" = keine Rundung.
 */
export type MoodlePointsRoundStep = "none" | 0.25 | 0.5;

/** Skala eines Bewertungskriteriums (Studienarbeit) */
export type CriterionScale = "percent" | "points" | "grade";

/** Kriterium für Studienarbeit (sta_criteria) */
export interface AssessmentCriterion {
  id: string;
  name: string;
  code: string;
  /** Relatives Gewicht (z. B. 1, 2, 30) */
  weight: number;
  scale: CriterionScale;
  /** Bei scale === "points" */
  maxPoints?: number;
  /**
   * Ausführliche Erläuterung des Kriteriums.
   * Wird in der Bewertung als Hover-Tooltip angezeigt.
   */
  description?: string;
}

/**
 * Teilleistung einer Portfolioprüfung.
 * Standard: eine Note 1,0–5,0. Optional: Kriterien → berechnete Teilnote.
 */
export interface PortfolioComponent {
  id: string;
  name: string;
  code: string;
  /** Relatives Gewicht (z. B. 1 und 1 = je 50 %) */
  weight: number;
  /**
   * Einheitliche Bewertungsart aller Kriterien dieser TL (Kriterienmodus).
   * points/percent → Noten über Szenario-Schema; grade → feste Umrechnung.
   */
  criteriaScale?: CriterionScale;
  /**
   * Optional: Bewertungskriterien dieser Teilleistung
   * (wenn project.portfolioCriteriaMode aktiv).
   */
  criteria?: AssessmentCriterion[];
}

export type StudentStatus =
  | "registered"
  | "attended"
  | "points"
  | "graded"
  | "export_ready"
  | "no_show"
  | "mismatch";

export type ImportType = "his" | "attendance" | "points";

export type PointsSource = "moodle" | "manual" | "import" | "mixed";

export interface SubArea {
  id: string;
  name: string;
  code: string;
  maxPoints: number;
  weight?: number;
}

export interface GradeThreshold {
  /** Deutsche Note z. B. 1.0, 1.3, …, 5.0 */
  grade: number;
  /** Mindestpunkte für diese Note */
  minPoints: number;
}

export interface GradeSchema {
  mode: "points";
  maxPoints: number;
  passThreshold: number;
  /** absteigend nach minPoints */
  thresholds: GradeThreshold[];
  /**
   * Historisch: Excel ROUNDUP auf ganze Punkte vor Notenbildung.
   * Wird bei der Notenfindung nicht mehr angewendet (halbe Punkte blieben sonst
   * z. B. 80,5 → 81 und fälschlich an der nächsthöheren Schwelle hängen).
   */
  roundPointsUp: boolean;
}

/** Ein Notenszenario (Bestehensgrenze → Schwellen) */
export interface GradeScenario {
  id: string;
  name: string;
  passThreshold: number;
  /** true = Nutzer darf Bestehensgrenze ändern (Szenario 3) */
  editable: boolean;
  /**
   * Sichtbar/wählbar. Presets sind immer aktiv;
   * editierbares Szenario standardmäßig `false`.
   */
  enabled?: boolean;
  schema: GradeSchema;
  /**
   * Portfolio: Bestehen als % vom Maximum (0–100).
   * Intern passThreshold in Punkten bei schema.maxPoints.
   */
  passPercent?: number;
  /**
   * Portfolio: Schwellen je Note manuell (nicht linear aus Pass abgeleitet).
   */
  customThresholds?: boolean;
  /** Stabiler Preset-Schlüssel (Portfolio / Klausur) */
  presetKind?: "pass50" | "pass40" | "free" | "custom";
}

export interface Student {
  matriculationNumber: string;
  lastName: string;
  firstName: string;
  email?: string;
  attempt?: number | null;
  /** Gruppe (StA / Portfolio) */
  groupId?: string | null;
  /** Aus manueller Teilnehmerliste in eine HISinOne-Datei übernommen */
  takenOverFromManual?: { at: string; previousName?: string };
}

/** Arbeitsgruppe für StA / Portfolioprüfung */
export interface StudentGroup {
  id: string;
  name: string;
  orderIndex: number;
  /**
   * Portfolio-Kriterienmodus: deaktivierte Kriterien je Teilleistung.
   * componentId → criterionId[]
   * Gilt nur für diese Gruppe; fließt nicht in die Notenberechnung ein.
   */
  disabledPortfolioCriteria?: Record<string, string[]>;
}

export interface AttendanceRecord {
  matriculationNumber: string;
  attended: boolean;
  sourceRow?: number;
}

/** Aufgabe aus THE-Import (F 1 /10,00 …) */
export interface QuestionDef {
  id: string;
  label: string;
  maxPoints: number;
  orderIndex: number;
  subAreaId?: string;
  /** Teilaufgabe: Bezeichnung der übergeordneten Aufgabe (z. B. „A1“) */
  taskGroup?: string;
}

/** Wie Punkte verbucht werden (Klausur / Sonstige) */
export type PointsEntryMode = "total" | "task" | "subtask";

/** Bonus je Prüfung: Notenbonus (eine Stufe) oder Bonuspunkte */
export interface BonusConfig {
  mode: "off" | "grade" | "points";
  /** Bonuspunkte: Obergrenze je Person */
  maxPoints?: number;
}

export interface PointsRecord {
  matriculationNumber: string;
  /** Bonus: true = Notenbonus berechtigt; Zahl = Bonuspunkte */
  bonus?: boolean | number | null;
  bySubArea: Record<string, number | null>;
  /** Berechnet aus byQuestion oder Import – nicht manuell setzen */
  totalPoints: number | null;
  /** @deprecated nicht mehr über UI */
  totalOverride?: number | null;
  gradeOverride?: number | null;
  /**
   * Note vor manueller Korrektur (Klausureinsicht).
   * Wird beim ersten Setzen von gradeOverride aus der berechneten Note übernommen.
   */
  previousGrade?: number | null;
  /**
   * Portfolio/StA: Person nicht angetreten.
   * Keine Teilnoten/Kriterien nötig; Status no_show (leere Note im HIS-Export).
   */
  notAttended?: boolean;
  comment?: string;
  source: PointsSource;
  /** Punkte pro Aufgabe (questionId) */
  byQuestion?: Record<string, number | null>;
  /** Offene manuelle Bewertungen */
  needsGrading?: string[];
  /**
   * Bearbeitungsdauer aus Moodle/THE (Minuten).
   * Spalte z. B. „Bearbeitungsdauer“.
   */
  processingDurationMinutes?: number | null;
  /** Manueller Studiengang, wenn nicht aus HIS ableitbar */
  manualProgramCode?: string | null;
  /** Zweitkorrektur-Punkte (Durchfaller) */
  secondCorrectionPoints?: number | null;
  /** Anmerkungen zur Zweitkorrektur */
  secondCorrectionNotes?: string;
  /**
   * Rohwerte je Kriterium (Studienarbeit sta_criteria).
   * Einheit = scale des jeweiligen AssessmentCriterion.
   */
  criterionValues?: Record<string, number | null>;
  /** Teilnoten je Portfolio-Teilleistung (1,0–5,0) – einfacher Modus */
  portfolioGrades?: Record<string, number | null>;
  /**
   * Portfolio mit Dozenten-Teilnoten: Teilleistungs-Id → Dozentenname → Note.
   * Dozenten-Schlüssel = exakter Eintrag in project.lecturers.
   */
  portfolioGradesByLecturer?: Record<
    string,
    Record<string, number | null>
  >;
  /**
   * Portfolio-Kriterienmodus: Teilleistungs-Id → Kriterium-Id → Rohwert.
   */
  portfolioCriterionValues?: Record<
    string,
    Record<string, number | null>
  >;
  /**
   * Portfolio-Kriterien + Dozenten:
   * Teilleistungs-Id → Dozentenname → Kriterium-Id → Rohwert.
   */
  portfolioCriterionValuesByLecturer?: Record<
    string,
    Record<string, Record<string, number | null>>
  >;
}

/** Bewertungsart (wie innerhalb einer Prüfungsform bewertet wird) */
export type AssessmentMode =
  | "moodle"
  | "points_total"
  | "points_task"
  | "points_subtask"
  | "sta_criteria"
  | "sta_manual"
  | "portfolio_direct"
  | "portfolio_criteria";

/** Struktur, die eine Bewertungsart festlegt (ohne Personenwerte) */
export interface AssessmentStructure {
  subAreas: SubArea[];
  questionDefs?: QuestionDef[];
  criteria?: AssessmentCriterion[];
  portfolioComponents?: PortfolioComponent[];
  pointsEntryMode?: PointsEntryMode;
  portfolioCriteriaMode?: boolean;
  portfolioPerLecturerGrading?: boolean;
  portfolioAllowCompensation?: boolean;
  gradeScenarios?: GradeScenario[];
  activeScenarioId?: string;
  gradeSchema: GradeSchema;
  bonus?: BonusConfig;
  moodlePointsRoundStep?: MoodlePointsRoundStep;
  subAreaMappingConfirmedAt?: string;
}

/** Bewertungswerte einer Person (Teilmenge eines PointsRecord) */
export type ArchivedPersonValues = Partial<
  Pick<
    PointsRecord,
    | "byQuestion"
    | "bySubArea"
    | "totalPoints"
    | "criterionValues"
    | "portfolioGrades"
    | "portfolioGradesByLecturer"
    | "portfolioCriterionValues"
    | "portfolioCriterionValuesByLecturer"
    | "gradeOverride"
    | "previousGrade"
    | "needsGrading"
    | "secondCorrectionPoints"
    | "secondCorrectionNotes"
  >
>;

/** Archivierte Bewertungswerte einer Bewertungsart */
export interface AssessmentArchiveEntry {
  mode: AssessmentMode;
  examType: ExamType;
  archivedAt: string;
  /** z. B. „Wechsel zu Portfolio – direkte Teilnote“ */
  reason: string;
  personCount: number;
  structure: AssessmentStructure;
  values: Record<MatriculationKey, ArchivedPersonValues>;
}

export interface HISTemplateRow {
  matriculationNumber: string;
  lastName: string;
  firstName: string;
  orderIndex: number;
  /** Verweis auf HisSource.id (Multi-Studiengang) */
  sourceId?: string;
  /** Studiengang je Person (manuelle Teilnehmerliste); sonst aus der Quelle */
  programCode?: string;
  /** 1-basierte Excel-Zeile in der Originalvorlage */
  sourceExcelRow?: number;
  examPlanId?: string;
  examNumber?: string;
  title?: string;
  status?: string;
  leistung?: string | number | null;
  vermerk?: string;
  semester?: string;
  year?: string | number;
  extra?: Record<string, unknown>;
}

export type HisFileFormat = "legacy" | "hisinone_v2";

export interface HisTemplateMeta {
  titleCell?: string;
  /** aus HISinOne-Titelzeile / Spalte PrüfungsNr. */
  examNumber?: string;
  examCheckToken?: string;
  lecturers?: string[];
  semesterLabel?: string;
  examPeriod?: string;
  originalFileName?: string;
  /** 0-basiert (Matrix) – Header-Zeile */
  headerRowIndex?: number;
  dataStartRowIndex?: number;
  format?: HisFileFormat;
  /** Original-Header für Re-Export */
  headerColumns?: string[];
  /** 0-basierter Spaltenindex Matrikelnummer */
  matriculationColIndex?: number;
  /** 0-basierter Spaltenindex Note (Leistung/bewertung) */
  leistungColIndex?: number;
  /** Blattname der Originalvorlage */
  sheetName?: string;
}

/** Eine HISinOne-Quelle = ein Studiengang / eine Prüfungsnummer */
export interface HisSource {
  id: string;
  /**
   * "manual" = manuelle Teilnehmerliste (ohne HISinOne-Datei, kein HIS-Export);
   * fehlt/"hisinone" = importierte HISinOne-Datei.
   */
  kind?: "hisinone" | "manual";
  /** z. B. MEB, MBW */
  programCode: string;
  /** z. B. "MEB 20242 8010260 RMT" */
  examNumber: string;
  label: string;
  originalFileName?: string;
  /** Original-.xlsx (Base64) für formatgetreuen HisinOne-Export */
  originalXlsxBase64?: string;
  /** Arbeitsblatt der Vorlage beim Import */
  sheetName?: string;
  meta: HisTemplateMeta;
  rows: HISTemplateRow[];
}

export interface ImportLogEntry {
  at: string;
  type: ImportType;
  fileName: string;
  rowCount: number;
  matched: number;
  unmatched: number;
  warnings: string[];
  errors: string[];
}

/**
 * Manuelle Zusammenführung einer fehlerhaften Antritts-/Punkte-Matrikel
 * mit der korrekten HISinOne-Matrikel (THE/elektrP: Tippfehler in der Antrittsliste).
 * Nie automatisch – nur nach Prüfer-Freigabe.
 */
export interface IdentityMerge {
  id: string;
  at: string;
  examType: ExamType;
  /** Falsche Matr. (Antritt/Punkte) */
  sourceMatriculation: string;
  /** Korrekte HISinOne-Matr. */
  targetMatriculation: string;
  sourceSnapshot: {
    lastName: string;
    firstName: string;
    email?: string;
    totalPoints?: number | null;
    finalGrade?: number | null;
  };
  targetSnapshot: {
    lastName: string;
    firstName: string;
    statusBefore: string;
  };
  /** Für Undo: vollständige Datensätze vor dem Merge */
  sourcePointsRecord?: PointsRecord | null;
  sourceStudent?: Student | null;
  sourceAttended?: boolean;
  targetPointsBefore?: PointsRecord | null;
  targetAttendedBefore?: boolean | null;
  /** Pflicht: Prüfer-Begründung */
  reason: string;
  /** z. B. „nach Abgleich HISinOne-Dokument und Antrittsdaten“ */
  confirmedByNote: string;
  active: boolean;
  /** Undo-Dokumentation */
  undoneAt?: string;
  undoReason?: string;
  undoConfirmedByNote?: string;
}

/**
 * Orphan geprüft und bewusst nicht zusammengeführt
 * (kein Tippfehler / andere Person / …).
 */
export interface IdentityDismissal {
  id: string;
  at: string;
  examType: ExamType;
  sourceMatriculation: string;
  sourceSnapshot: {
    lastName: string;
    firstName: string;
    email?: string;
    totalPoints?: number | null;
    finalGrade?: number | null;
  };
  reason: string;
  confirmedByNote: string;
  active: boolean;
  /** true bei Sammelablehnung „ohne Vorschlag“ */
  bulk?: boolean;
  /** Undo-Dokumentation */
  undoneAt?: string;
  undoReason?: string;
  undoConfirmedByNote?: string;
}

export interface ExamProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** 1 = gradeSchema; 2 = scenarios; 3 = multi HIS sources */
  schemaVersion: 1 | 2 | 3;

  name: string;
  /** Anzeige: eine oder mehrere Prüfungsnummern (kommagetrennt) */
  examNumber: string;
  semester: string;
  lecturers: string[];
  examType: ExamType;
  subAreas: SubArea[];
  /** Spiegel des aktiven Szenarios (Export / Matching) */
  gradeSchema: GradeSchema;
  /** Drei Szenarien: 45, 40, editierbar */
  gradeScenarios?: GradeScenario[];
  activeScenarioId?: string;

  /** Mehrere HIS-Quellen (Studiengänge) */
  hisSources?: HisSource[];
  /** Ab v3 aus hisSources abgeleitet (Kompatibilität) */
  hisRows: HISTemplateRow[];
  hisTemplateMeta?: HisTemplateMeta;
  attendance: AttendanceRecord[];
  points: PointsRecord[];
  students: Record<MatriculationKey, Student>;
  /** Aufgaben aus THE-Import */
  questionDefs?: QuestionDef[];
  /**
   * THE/elektrP: Aufrunden-Raster beim Moodle-/THE-Import.
   * Default 0,5 wenn undefined (online). "none" = aus.
   * Manuelle Matrix-Eingaben unberührt.
   */
  moodlePointsRoundStep?: MoodlePointsRoundStep;
  /**
   * @deprecated Bitte moodlePointsRoundStep nutzen.
   * false → none; true/undefined → 0,5 (Legacy-Migration).
   */
  roundMoodlePointsToHalf?: boolean;
  /**
   * Zeitpunkt der bestätigten Aufgaben→Teilgebiet-Zuordnung
   * (nur relevant bei mehreren Teilgebieten).
   */
  subAreaMappingConfirmedAt?: string;
  /** Bewertungskriterien (Studienarbeit sta_criteria) */
  criteria?: AssessmentCriterion[];
  /** Teilleistungen (Portfolioprüfung) */
  portfolioComponents?: PortfolioComponent[];
  /**
   * Portfolio: Teilnoten je Dozent (Gleichgewichtung), dann gewichtete Teilleistungen.
   * Default false / undefined = eine Note pro Teilleistung.
   */
  portfolioPerLecturerGrading?: boolean;
  /**
   * Portfolio: Teilleistungen über Kriterien bewerten (statt direkter Note).
   * Default false. Kombinierbar mit portfolioPerLecturerGrading.
   */
  portfolioCriteriaMode?: boolean;
  /**
   * Portfolio: Ausgleich einer nicht bestandenen Teilleistung (Teilnote 5,0)
   * durch andere Teilleistungen. Default true / undefined = erlaubt;
   * false = eine Teilnote 5,0 ergibt Gesamtnote 5,0.
   */
  portfolioAllowCompensation?: boolean;
  /**
   * Version der Notenregeln, mit der das Projekt zuletzt bestätigt wurde
   * (siehe lib/grades/grade-average). Fehlt = 1 (bis v0.4.74).
   */
  gradeRulesVersion?: number;
  /**
   * Teilnehmer-Quelle: HISinOne-Datei(en) und/oder manuelle Liste.
   * Fehlt = aus vorhandenen Daten abgeleitet (Standard: HISinOne).
   */
  participantSources?: { his: boolean; manual: boolean };
  /** Klausur/Sonstige: Punkte gesamt, je Aufgabe oder je Teilaufgabe */
  pointsEntryMode?: PointsEntryMode;
  /** Bonus (Standard: aus) */
  bonus?: BonusConfig;
  /** Bisherige manuelle „Extras“ wurden in die manuelle Teilnehmerliste übernommen */
  manualExtrasMigrated?: boolean;
  /**
   * Archivierte Bewertungswerte: beim Wechsel von Bewertungsart oder
   * Prüfungsform nicht übertragbare Werte (je Bewertungsart der letzte Stand).
   */
  assessmentArchive?: AssessmentArchiveEntry[];
  /** Zeitpunkt des letzten HISinOne- bzw. Notenlisten-Exports */
  gradesExportedAt?: string;
  /** Studentengruppen (StA / Portfolio) */
  studentGroups?: StudentGroup[];

  /**
   * Dokumentierte manuelle Matrikel-Zusammenführungen (THE/elektrP).
   * Wirksam bereits durch physisches Verschieben von Antritt/Punkten;
   * Einträge dienen Audit und Hinweisen.
   */
  identityMerges?: IdentityMerge[];
  /** Orphans geprüft und abgelehnt (nicht zusammengeführt) */
  identityDismissals?: IdentityDismissal[];

  /**
   * Workflow-Meilensteine (JSON-Sicherung zu definierten Zeitpunkten).
   * Unabhängig vom aktuellen isBackupStale-Gate.
   */
  workflowMilestones?: {
    /** Sicherung nach vollständigem XLSX-Import */
    backupAfterImportAt?: string;
    /** Sicherung nach Matrikel-Zuordnung (THE/elektrP) */
    backupAfterMatchingAt?: string;
    /** Sicherung nach abgeschlossener Notenberechnung */
    backupAfterGradesAt?: string;
  };

  /**
   * Manuell in der Übersicht als Workflow-abgeschlossen markiert
   * (z. B. wenn Exporte außerhalb der App liefen oder Schritte bewusst entfallen).
   * Beeinflusst die Statusanzeige, nicht die Export-Gates.
   */
  workflowManuallyCompletedAt?: string;

  importLogs: ImportLogEntry[];

  /**
   * Letzte JSON-Projektsicherung (Download).
   * Daten liegen nur im Browser – ohne Sicherung droht Datenverlust.
   */
  lastBackupAt?: string;
  /**
   * `updatedAt` des Projekts zum Zeitpunkt der letzten Sicherung.
   * Backup ist veraltet, wenn `updatedAt !== lastBackupSyncedUpdatedAt`.
   */
  lastBackupSyncedUpdatedAt?: string;

  /**
   * Beim Import als zusätzliche Version angelegt (nicht ersetzt).
   * Ermöglicht Erkennung auf der Startseite ohne die Prüfung zu öffnen.
   */
  importedAsCopyAt?: string;
  /** Anzeigename der lokalen Prüfung, die beim Import als Duplikat erkannt wurde */
  importedAsCopyOfName?: string;
  /** Id der lokalen Prüfung, die beim Import als Duplikat erkannt wurde */
  importedAsCopyOfId?: string;
}

/** Abgeleitetes Zeilenmodell für Tabellen/Export (nicht persistiert) */
export interface EnrichedStudentRow {
  key: MatriculationKey;
  student: Student;
  inHis: boolean;
  attended: boolean | null;
  hasPoints: boolean;
  totalPoints: number | null;
  percent: number | null;
  calculatedGrade: number | null;
  finalGrade: number | null;
  status: StudentStatus;
  warnings: string[];
  subAreaPoints: Record<string, number | null>;
  gradeOverride: number | null;
  comment?: string;
  attempt?: number | null;
  orderIndex: number;
  /**
   * Abstand bis zur nächstbesseren Notenstufe, in der Größe, aus der die Note entsteht.
   * Klausur/StA-Punkte: Punkte; Notenmittel (Portfolio, StA-Noten): Notengrade
   * bezogen auf das abgeschnittene Notenmittel.
   */
  pointsToNext: number | null;
  nextGrade: number | null;
  /** better = nächstbesser, worse = nächstschlechter (Portfolio) */
  nextGradeDirection?: "better" | "worse" | null;
  /** Einheit der Spalte „bis nächste Note“ */
  nextGradeUnit?: "points" | "grade";
  /** Portfolio: effektive Teilnoten je Teilleistungs-Id */
  portfolioComponentGrades?: Record<string, number | null>;
  /**
   * Portfolio: Detail je Teilleistung (% vom Max, optional Rohpunkte, bis nächste Note).
   */
  portfolioComponentDetails?: Record<
    string,
    {
      grade: number | null;
      /** 0…1 Erfüllung */
      percent: number | null;
      pointsRaw?: number | null;
      pointsMax?: number | null;
      pointsToNext: number | null;
      nextGrade: number | null;
      nextGradeDirection: "better" | "worse" | null;
    }
  >;
  /** Note ohne Bonus (nur gesetzt, wenn ein Bonus angewendet wurde) */
  gradeWithoutBonus?: number | null;
  /** Bonus wurde angewendet */
  bonusApplied?: boolean;
  /** Bonus vorhanden, aber wegen Überschreibung oder Nichtbestehen nicht angewendet */
  bonusNotAppliedReason?: string | null;
  /** Person stammt aus der manuellen Teilnehmerliste (keine HISinOne-Datei) */
  fromManualList?: boolean;
  /** Portfolio ohne Ausgleich: Code/Name der nicht bestandenen Teilleistung */
  failedComponentLabel?: string | null;
  /** Note > 4,0 und mit Bewertung */
  isFailed: boolean;
  /** Abstand zur Bestehensgrenze (positiv = darunter) */
  pointsBelowPass: number | null;
  /** Noten in allen Szenarien (Vergleich) */
  scenarioGrades: { scenarioId: string; name: string; grade: number | null }[];
  /** Studiengang / HIS-Quelle */
  hisSourceId?: string;
  programCode?: string;
  examNumber?: string;
  /** Matnr. kommt in mehreren HIS-Quellen vor */
  multiProgram?: boolean;
  /** In Antrittsliste, aber nicht in HIS */
  attendanceWithoutHis?: boolean;
  /** Offene Aufgabenbewertungen */
  needsGradingCount?: number;
  /** Aktive Zusammenführung: falsche Quell-Matr. */
  mergedFromMatriculation?: string;
}

export interface ExamStatistics {
  registered: number;
  /** Gematchte Antritte (HIS ∩ Moodle) */
  attended: number;
  /** Rohanzahl importierter Antrittszeilen */
  attendanceImported: number;
  /** Antritt ohne HIS-Match */
  attendedOrphan: number;
  noShow: number;
  /** null = keine Antrittsliste importiert */
  noShowRate: number | null;
  hasAttendanceList: boolean;
  withPoints: number;
  graded: number;
  exportReady: number;
  mismatches: number;
  averageGrade: number | null;
  medianGrade: number | null;
  /** 25-%-Quantil der Noten */
  q25Grade: number | null;
  /** 75-%-Quantil der Noten */
  q75Grade: number | null;
  /** Stichproben-Standardabweichung der Noten (n-1), null wenn n < 2 */
  stdDevGrade: number | null;
  passRate: number | null;
  averagePoints: number | null;
  medianPoints: number | null;
  stdDevPoints: number | null;
  failCount: number;
  borderlineCount: number;
  /** Eindeutige Personen in Ø/Bestehensquote (nach Matrikel) */
  gradeSampleSize: number;
  gradeDistribution: { grade: number; count: number }[];
  pointsHistogram: { bin: string; from: number; to: number; count: number }[];
}

export interface FailerAnalysis {
  count: number;
  averagePoints: number | null;
  medianPoints: number | null;
  nearPass: { within: number; count: number }[];
  rows: EnrichedStudentRow[];
}

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  registered: "Angemeldet",
  attended: "Angetreten",
  points: "Punkte vorhanden",
  graded: "Note berechnet",
  export_ready: "Exportbereit",
  no_show: "No-Show",
  mismatch: "Unstimmigkeit",
};

export const EXAM_TYPE_LABELS: Record<ExamType, string> = {
  the: "Take-Home-Exam (THE)",
  elektr_p: "Elektronische Prüfung (elektrP)",
  written: "Klausur",
  sta_criteria: "Studienarbeit (StA) – Kriterien",
  sta_manual: "Studienarbeit (StA) – manuelle Note",
  portfolio: "Portfolioprüfung",
  other: "Sonstige",
};

/** Anzeigename des Campus-Systems (UI; Code-Interna bleiben his*) */
export const HISINONE_LABEL = "HISinOne";

/**
 * THE und elektrP: selbst ausgefüllter Antritt, Moodle-Punkte, Matrikel-Zuordnung.
 * (elektrP: Prüfung vor Ort, Ablauf sonst wie THE)
 */
export function isOnlineStyleExam(examType: ExamType): boolean {
  return examType === "the" || examType === "elektr_p";
}

export function isStudienarbeitExam(examType: ExamType): boolean {
  return examType === "sta_criteria" || examType === "sta_manual";
}

export function isStaCriteriaExam(examType: ExamType): boolean {
  return examType === "sta_criteria";
}

export function isStaManualExam(examType: ExamType): boolean {
  return examType === "sta_manual";
}

export function isPortfolioExam(examType: ExamType): boolean {
  return examType === "portfolio";
}

/** StA oder Portfolio: HIS + manuelle Personen, kein Antritt/Matching */
export function isHisManualAssessmentExam(examType: ExamType): boolean {
  return isStudienarbeitExam(examType) || isPortfolioExam(examType);
}

/** Gruppenzuordnung in Bewertung (StA + Portfolio) */
export function supportsStudentGroups(examType: ExamType): boolean {
  return isHisManualAssessmentExam(examType);
}

/** Kein Moodle-Antritt / keine Matrikel-Zuordnung */
export function isHisOnlyImportExam(examType: ExamType): boolean {
  return (
    examType === "written" ||
    isHisManualAssessmentExam(examType) ||
    examType === "other"
  );
}

export const GERMAN_GRADES = [
  1.0, 1.3, 1.7, 2.0, 2.3, 2.7, 3.0, 3.3, 3.7, 4.0, 5.0,
] as const;
