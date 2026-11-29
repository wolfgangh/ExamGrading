# Architektur ExamGrade

Technische Übersicht für Entwicklung und Review.

---

## 1. Überblick

```
┌─────────────────────────────────────────────┐
│  Browser (Next.js Client Components)        │
│  ┌──────────┐  ┌────────────┐  ┌─────────┐  │
│  │ UI / UX  │  │ Domain Lib │  │ IndexedDB│  │
│  │ pages    │→ │ excel/pdf  │→ │ localforage│ │
│  │ components│ │ grades/... │  │           │  │
│  └──────────┘  └────────────┘  └─────────┘  │
└─────────────────────────────────────────────┘
         │
         │ nur statische Assets + SSR-Shell
         ▼
   Hosting (z. B. Vercel) – keine App-API für Noten
```

| Eigenschaft | Umsetzung |
|-------------|-----------|
| Framework | Next.js 15 App Router |
| Rendering | Überwiegend Client Components; Root-Layout mit Auth-Gate |
| API-Routen | **Keine** (`src/app/api` existiert nicht) |
| Persistenz | **IndexedDB** via localforage |
| Auth | Client-Passwort + `sessionStorage` (Zugangshürde) |
| Sprache | TypeScript, UI deutsch |

---

## 2. Verzeichnisstruktur (relevant)

```
src/
  app/                    # Routen
    page.tsx              # Prüfungsliste
    exam/[id]/           # Prüfungskontext
      overview/
      import/
      matching/
      points/ detail-points/
      assessment/         # StA-Kriterien / Portfolio-Teilnoten
      scenarios/ grades/
      documents/ export/
      settings/
  components/             # UI (auth, exam, grades, charts, import, layout, …)
  hooks/                  # useExam, useExams, useAutoSave
  lib/                    # Domänenlogik
    excel/                # Parse/Export XLSX
    grades/               # Schema, Szenarien, Statistik, portfolio, open-grading
    charts/               # SVG→PNG, Canvas-Szenariendiagramme
    matching/             # Identity merge/dismiss
    pdf/                  # jspdf-Exporte (inkl. Szenarienvergleich)
    storage.ts            # IndexedDB
    project-archive.ts    # JSON-Sicherung (Dateiname: Datum + Stufe)
    student-groups.ts     # Gruppen StA/Portfolio
    workflow-steps.ts     # Sidebar/Übersicht + Home-Status
    preferences.ts        # Appearance (Theme, fontScale, Kontrast)
    app-auth.ts           # Passwort-Gate
    import-limits.ts      # Größenlimits
```

---

## 3. Routing

| Route | Zweck |
|-------|--------|
| `/` | Prüfungsliste, JSON-Import/Export der Sicherung |
| `/exam/[id]/` | Redirect/Einstieg in die Prüfung |
| `/exam/[id]/overview` | Übersicht + Workflow |
| `/exam/[id]/import` | HISinOne, Antritt, Punkte |
| `/exam/[id]/matching` | Matrikel-Zuordnung |
| `/exam/[id]/points` | Punkte-Matrix |
| `/exam/[id]/detail-points` | Aufgabenbewertung |
| `/exam/[id]/assessment` | StA-Kriterien / Portfolio-Teilnoten, Gruppen |
| `/exam/[id]/scenarios` | Notenszenarien, Verteilungen, PDF-Vergleich |
| `/exam/[id]/grades` | Notentabelle, Szenario-Charts |
| `/exam/[id]/documents` | Dokumenten-Center |
| `/exam/[id]/export` | Export & Sicherung |
| `/exam/[id]/settings` | Prüfungseinstellungen |

Layout: `exam-client-layout` mit Sidebar (Workflow sticky) und Exam-Context.

---

## 4. Datenmodell

Kernobjekt: **`ExamProject`** (`src/lib/types.ts`).

Wichtige Felder (vereinfacht):

- Identität: `id`, `name`, `examNumber`, `semester`, `lecturers[]`, `examType`, `schemaVersion`  
- Teilnehmerliste: `hisSources[]` – HISinOne-Dateien (inkl. `originalXlsxBase64`) und höchstens eine **manuelle Teilnehmerliste** (`kind: "manual"`, ohne Vorlage, immer letzte Quelle, `programCode` je Zeile); abgeleitet `hisRows`. Logik: `lib/manual-participants.ts` (Hinzufügen/Bearbeiten/Löschen, Einlesen aus Text/Excel/CSV, Übernahme bei HISinOne-Import → `Student.takenOverFromManual`, einmalige Migration alter StA/Portfolio-Extras über `manualExtrasMigrated`). Export: HISinOne-XLSX nur für HISinOne-Dateien; `lib/excel/export-grade-list.ts` = Excel-Notenliste aller Teilnehmer  
- `attendance[]`, `points[]` (inkl. `criterionValues`, `portfolioGrades`, `portfolioGradesByLecturer`), `students{}` (inkl. `groupId`)  
- StA/Portfolio: `criteria[]`, `portfolioComponents[]`, `portfolioPerLecturerGrading`, `studentGroups[]`  
- Noten: `gradeSchema`, `gradeScenarios[]`, `activeScenarioId`  
- Audit Matching: `identityMerges[]`, `identityDismissals[]`  
- Workflow: `workflowMilestones`, `lastBackupAt`, `importLogs[]`  

Migrationen: `migrateExamProject` in `lib/grades/scenarios.ts` (Schema-Versionen 1→2→3).

**JSON-Archiv:** Wrapper `format: "examgrade-project"` (`project-archive.ts`), Legacy: reines Project-JSON.

---

## 5. Wichtige Module

| Modul | Verantwortung |
|-------|----------------|
| `lib/excel/parse-his.ts` | HISinOne-/Legacy-Listen |
| `lib/excel/parse-attendance.ts` | Moodle-Antritt |
| `lib/excel/parse-moodle-points.ts` | Punkte/Aufgaben |
| `lib/excel/export-his.ts` | Formatgetreuer Re-Export |
| `lib/grades/*` | Schwellen, Szenarien, Totals, Portfolio, StA-Kriterien, Open Grading, Notenspiegel, scenario-comparison |
| `lib/charts/*` | SVG→PNG-Export, Canvas-Balken für PDF |
| `lib/matching/*` | Orphans, Merge, Dismiss, Undo |
| `lib/pdf/*` | PDF-Generierung (Noten, Notenspiegel, Szenarienvergleich, …); Kopf über `drawOthHeader` aus dem Briefkopf |
| `components/layout/page-kit.tsx` | Einheitliches Seitenmuster: `PageHeader` (Titel + Hauptaktion), `StatusNotice`, `MoreOptions` („Weitere Optionen“), `PageTabs`/`useTabParam` (Reiter mit `?tab=`), `StepCard` (Import-Schritte) |
| `lib/participant-sources.ts` | Teilnehmer-Quelle je Prüfung (`participantSources`: HISinOne/manuell; abgeleitet aus Daten, mindestens eine aktiv) – steuert Import-Schritte und Notenmeldung |
| `lib/grades/assessment-model.ts` | Prüfungsform (`ExamForm`) und Bewertungsart (`AssessmentMode`) aus `examType`, `pointsEntryMode`, `portfolioCriteriaMode` ableiten; Labels |
| `lib/grades/assessment-change.ts` | Wechsel von Bewertungsart/Prüfungsform: `planAssessmentChange` (Vorschau), `applyAssessmentChange` (Umrechnung oder Archiv), `assessmentArchive` je Bewertungsart, Wiederherstellen/Löschen, `markGradesExported` |
| `lib/grades/structure-template.ts` | Strukturvorlage ohne Personen/Werte (andere Prüfung oder .json), Übernehmen mit Archiv |
| `lib/grades/grade-explainer.ts` | „So wird die Note berechnet“ und Rechenbeispiel (erfunden oder echte Person) |
| `lib/grades/setup-status.ts` | Schritte des Bewertungsaufbaus mit Status (Seite, Workflow-Schritt „Bewertungsaufbau“) |
| `app/exam/[id]/setup` + `components/setup/*` | Seite Bewertungsaufbau: Schritte, Wechsel-Assistent, Struktur-Editoren (Portfolio Liste/Detail, Kriterientabelle, Skala), Notenberechnung, Prüfer und Gruppen, Zusammenfassung |
| `lib/grades/task-structure.ts` | Aufgaben/Teilaufgaben (Klausur/Sonstige): `pointsEntryMode` (total/task/subtask), Generator, `applyTaskStructure` (Maximum, Teilgebiets-Maxima, Neu-Summierung), Teilaufgaben über `QuestionDef.taskGroup` |
| `lib/excel/task-points.ts` | Punktevorlage je Aufgabe (ohne Gesamt) und Import; Bonus-Spalte lesen |
| `lib/grades/bonus.ts` | Bonus (`ExamProject.bonus`, `PointsRecord.bonus`): Notenbonus eine Stufe / Bonuspunkte, nur bei bestanden, nicht auf Überschreibungen; angewendet in `match.ts` (Endnote, Szenarien, Zeilen-Infos) |
| `lib/letterhead.ts` |„Mein Briefkopf“ (localStorage `examgrade-letterhead`, Datei-Export/-Import, Logo-Cache für jsPDF, HTML-/LaTeX-Kopf) – Seite `/briefkopf` |
| `lib/notenspiegel/*` | Notenspiegel als eigenständige HTML (`notenspiegel-html.ts`, interaktive SVG ohne Bibliothek) und Quarto-Paket (`notenspiegel-quarto.ts`; Vorlage `public/briefkopf/notenspiegel.qmd`, Platzhalter + `daten.json`, Observable JS) |
| `lib/student-groups.ts` | Gruppenfilter und Zuordnung |
| `lib/validations.ts` | Export-Gates (fachlich) |
| `lib/download.ts` | Blob-Downloads inkl. Teams-Fallback |
| `lib/workflow-steps.ts` | UI-Workflow-Status, Home-Zusammenfassung |

---

## 6. Persistenz und Auto-Save

- `lib/storage.ts`: Stores für Exams und Drafts.  
- Hooks laden/speichern Projekte; Änderungen aktualisieren `updatedAt`.  
- Backup-Stale: Vergleich `updatedAt` vs. `lastBackupSyncedUpdatedAt`.  

Keine serverseitige Replikation.

---

## 7. Auth und Security (kurz)

- Passwort: `NEXT_PUBLIC_APP_PASSWORD` (Build-Zeit).  
- Production/Vercel-Build **ohne** Variable → Fehler in `next.config.ts`.  
- Session: `sessionStorage` Key `exam-grade-auth`.  
- Headers: CSP light, nosniff, referrer (kein Frame-Deny wegen Teams).  
- Import-Limits: 50 MB JSON, 15 MB Excel.  

Details: [SECURITY.md](../SECURITY.md).

---

## 8. UI und Design

- Tailwind 4, shadcn-Komponenten unter `components/ui`.  
- Theme: `ThemeProvider` + FOUC-Script im Root-Layout (`localStorage` Appearance: Farbe, `fontScale`, Kontrast).  
- Charts: Recharts (`components/charts`, `ExpandableChart`) + SVG→PNG und Canvas für Notenspiegel/Szenarien-PDF.  

---

## 9. Versionierung

| Ort | Inhalt |
|-----|--------|
| `package.json` → `version` | npm-Version |
| `src/lib/app-version.ts` | Anzeige Footer / Labels (`APP_VERSION`) |
| `README.md` Footer | Anzeige für GitHub |

Bei Releases `package.json`, `app-version.ts` und README-Footer abstimmen.

**Stand dieser Doku:** App v0.4.80.

**Noten aus Punkten:** `calculateGrade` vergleicht exakte Punkte mit `minPoints` (≥, Epsilon gegen FP). Kein `Math.ceil`/ROUNDUP auf ganze Punkte vor der Zuordnung.

**Notenmittel → Notenstufe** (`lib/grades/grade-average.ts`, RaPO Bayern / APO OTH): Notenmittel auf eine Dezimale **abschneiden**, > 4,0 → 5,0, sonst nächste Stufe (Gleichstand → bessere, 1,5 → 1,3). Gilt für Portfolio-Gesamtnote, StA mit reinen Note-Kriterien, lineare Note-TLs und Korrektorenmittel je TL (Teilnote = Notenstufe). Regelversion `GRADE_RULES_VERSION = 2`; `runWithGradeRules(1, …)` rechnet die alte Regel (bis v0.4.74) nur für den Hinweisdialog alt → neu (`grade-rules-review.ts`, `ExamProject.gradeRulesVersion`). Entscheidung: [ADR 0001](adr/0001-portfolio-gesamtnote-aus-teilnoten.md).

**Portfolio:** Gesamtnote = gewichtetes Notenmittel der **Teilnoten** → Notenstufe (`computePortfolioGradeForProject`). Teilnote je TL: Punkte-/Prozent-Kriterien `unit × schemaMax → calculateGrade` (aktives Szenario), Note-Kriterien linear `5−4·unit` → Notenstufe. `portfolioAllowCompensation === false`: eine Teilnote 5,0 → Gesamtnote 5,0. „Bis nächste Note“, Grenzfall und Abstand zur 4,0 kommen aus demselben Notenmittel (Notengrade, bezogen auf das abgeschnittene Mittel). **Anzeige** %: gewichtete Erfüllung (TL-Gewichte); bei reinen Punkte-Kriterien Punkte = Erfüllung × Rohpunkte-Max (z. B. 66,7 % × 48 = 32,0); PDF-Bestehensgrenze skaliert in diese Max-Punkte.

**StA-Kriterien:** genau **eine Skala** je Prüfung (`withStaCriteriaScale`); gemischte Skalen sperren den Export (`staCriteriaMixedScales`). Reine Note-Kriterien: Notenmittel → Notenstufe, keine Punkte-Spalte. Punkte/Prozent: Erfüllung × Schema → `calculateGrade`.

**Szenario-Presets bei anderem Maximum:** exakt proportional (`scalePass`, z. B. Max 75 → 37,5), kein Aufrunden.

**Nicht angetreten (Portfolio/StA):** `PointsRecord.notAttended` → Status `no_show`, keine Teilnoten nötig; zählt für Workflow-Vollständigkeit; HIS-Export mit leerer Note. Export-Validierung (`validateForExport`) nimmt No-Shows von „Teilnoten unvollständig“ aus.

---

## 10. Entwicklungshinweise

```bash
npm install
cp .env.example .env.local   # Passwort setzen
npm run dev
npm run lint
npx tsc --noEmit
npm run build                # benötigt Passwort in Env
```

- Keine Secrets außer dem öffentlichen Client-Passwort in `NEXT_PUBLIC_*`.  
- Fachlogik bevorzugt in `lib/`, nicht in Page-Komponenten.  
- Neue HTML-Sinks mit User-Daten vermeiden (React-Text escapen).  

### Versionierung bei Commits

Bei **jedem** Release-Commit die Version **synchron** erhöhen in:

1. `package.json` → `"version"`
2. `src/lib/app-version.ts` → `APP_VERSION`
3. ggf. Erwähnungen in `README.md` (Footer)

SemVer: Patch (`0.1.x`) für Fixes/Docs, Minor (`0.x.0`) für Features, Major bei Breaking Changes.  

