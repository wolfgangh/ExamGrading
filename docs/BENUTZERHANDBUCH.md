# Benutzerhandbuch ExamGrade

Vollständige Anleitung für Prüfer – Einstieg und Nachschlagewerk.

**App-Version:** 0.4.80  
**Zielgruppe:** Personen, die Prüfungen bewerten und Noten an HISinOne bzw. die Studienabteilung melden  
**Datenschutz:** Alle Prüfungsdaten bleiben **im Browser** (IndexedDB). Es gibt **keine** Übertragung von Notenlisten an einen App-Server.

> **Keine Gewähr** für die Richtigkeit der Berechnungen. Ergebnisse vor dem Upload in HISinOne und vor der Weitergabe an Studenten prüfen.

---

## Inhaltsverzeichnis

1. [Einführung](#1-einführung)
2. [Zugang und Darstellung](#2-zugang-und-darstellung)
3. [Startseite](#3-startseite)
4. [Prüfungsformen im Überblick](#4-prüfungsformen-im-überblick)
5. [Navigation und Workflow](#5-navigation-und-workflow)
6. [Bewertungsaufbau und Einstellungen](#6-bewertungsaufbau-und-einstellungen)
7. [Import](#7-importe)
8. [Matrikel-Zuordnung (THE / elektrP)](#8-matrikel-zuordnung-the--elektrp)
9. [Punkte](#9-punkte)
10. [Bewertung (StA und Portfolio)](#10-bewertung-sta-und-portfolio)
11. [Notenübersicht](#11-notenübersicht)
12. [Notenszenarien](#12-notenszenarien)
13. [Dokumente und Export](#13-dokumente-und-export)
14. [Sicherung und Wiederherstellung](#14-sicherung-und-wiederherstellung)
15. [Checklisten je Prüfungsform](#15-checklisten-je-prüfungsform)
16. [Häufige Fragen und Fehlerbehebung](#16-häufige-fragen-und-fehlerbehebung)
17. [Glossar](#17-glossar)
18. [Verantwortungsvoller Umgang](#18-verantwortungsvoller-umgang)

---

## 1. Einführung

### 1.1 Was ist ExamGrade?

ExamGrade unterstützt den Weg von der **HISinOne-Masterliste** über **Antritt und Bewertung** bis zum **formatgetreuen Notenexport** und internen Auswertungen (Notenspiegel, Szenarienvergleich, PDFs).

Typische Einsatzgebiete:

- Take-Home-Exams (THE) und elektronische Prüfungen (elektrP) mit Moodle
- Klassische Klausuren mit Punkteimport oder manueller Punktetabelle
- Studienarbeiten (Kriterienmatrix oder manuelle Note)
- Portfolioprüfungen mit Teilleistungen, optional Kriterien und mehreren Korrektoren
- Mehrere Studiengänge (mehrere HISinOne-Dateien) in **einer** Prüfung

### 1.2 Was ExamGrade **nicht** ist

- Kein HISinOne-Ersatz (Upload der Noten erfolgt weiter über das Campus-System)
- Keine Cloud-Notenverwaltung der App selbst
- Keine automatische rechtliche Finalisierung – **Sie** sind für die gemeldeten Noten verantwortlich

### 1.3 Lokale Datenhaltung

| Aspekt | Bedeutung |
|--------|-----------|
| Speicherort | Browser dieses Geräts (IndexedDB) |
| Server | Keine Noten-API; App kann statisch gehostet sein (z. B. Vercel) |
| Anderer Browser / PC | Daten **nicht** automatisch da – JSON-Sicherung importieren |
| Browser-Profil-Sync | Kann Daten mitnehmen – auf geteilten Konten vorsichtig sein |

---

## 2. Zugang und Darstellung

### 2.1 Anmeldung

1. App-URL öffnen.  
2. **App-Passwort** eingeben (von der Betreuung / aus der Umgebungskonfiguration).  
3. Session gilt für den Browser-Tab bzw. bis zum Schließen der Sitzung (sessionStorage).

Passwort vergessen: nur Personen mit Zugriff auf die Deployment-Umgebung (z. B. Vercel-Env) können es setzen und die App neu ausrollen.

### 2.2 Darstellung (Header)

| Einstellung | Wirkung |
|-------------|---------|
| Hell / Dunkel | Farbschema |
| Schriftgröße | Standard / Groß / Sehr groß (wirkt auf rem-basierte Texte, inkl. Matrix und TL-Nebenangaben) |
| Hoher Kontrast | verstärkte Kontraste |

Einstellungen werden **lokal im Browser** gespeichert.

### 2.3 Sidebar

In einer geöffneten Prüfung:

- Navigation zu den Bereichen (je nach Prüfungsform unterschiedlich)
- **Workflow-Fortschritt** (erledigte / offene Schritte)
- Sidebar **ein-/ausklappbar** (Zustand wird gemerkt)

### 2.4 MS Teams

Die App kann als Website-Tab eingebettet werden. Downloads sind in Teams oft eingeschränkt; die App bietet dann Datei-Dialog oder manuellen Link. Bei Problemen: **Im Browser öffnen**.

---

## 3. Startseite

### 3.1 Prüfungskarten

Pro Prüfung sehen Sie u. a.:

- Name, Semester, Prüfungsform
- **Workflow-Status** (Fortschritt)
- Öffnen, ggf. Löschen

### 3.2 Neue Prüfung anlegen

Der Dialog fragt nur ab, was zum Anlegen nötig ist:

- **Prüfungsname** (Katalog oder Freitext; bei FI/MAP werden Teilgebiete automatisch vorbefüllt)
- **Prüfungsform** als Kachel (elektrP, THE, Klausur, Studienarbeit, Portfolio, Sonstige; Voreinstellung: **elektrP**)
- **Semester**
- **Teilnehmer-Quelle**: Schalter **HISinOne** und **Manuell** (beide an = beides; Voreinstellung: HISinOne)
- **Dozenten**

Nach dem Anlegen öffnet sich der **Bewertungsaufbau** ([§6](#6-bewertungsaufbau-und-einstellungen)): Bewertungsart, Struktur und Notenberechnung. Prüfungsnummer und Moodle-Rundung stehen unter **Einstellungen**. Der Hinweis zur lokalen Datenspeicherung wird je Browser nur einmal bestätigt.

### 3.3 Sicherung von der Startseite

- **JSON importieren** (eine oder mehrere Dateien) bzw. **Semester-ZIP** – stellt Projekte in **diesem** Browser wieder her  
- **Semester sichern** – alle Prüfungen des aktuellen Semesters als ZIP  

Existiert die Prüfung bereits im Browser (gleiche Projekt-ID, oder Name + Semester + Form **und** gleiche nicht-leere Prüfungsnummer), öffnet sich ein **Konflikt-Dialog**:

1. Gegenüberstellung **Browser jetzt** vs. **Sicherung** (Änderungszeit mit Kennzeichnung „aktueller“, Zähler zu HIS, Punkten, Noten, …)  
2. **Als neue Version importieren** – zusätzliche Prüfung mit Namenszusatz `(Import …)` und Badge **Import-Kopie** auf der Karte  
3. **Bestehende ersetzen** – nur nach ausdrücklicher Bestätigung (Checkbox); die lokale Version wird überschrieben  
4. **Überspringen** bzw. bei mehreren Konflikten **Alle verbleibenden abbrechen**  
5. Esc / Dialog schließen bricht den restlichen Import ab (kein stilles Überspringen)  

Dateinamen der Sicherung typisch: Datum + Name + Schritt (z. B. `…_nach-Noten.json`), ohne Uhrzeit.

---

## 4. Prüfungsformen im Überblick

| Prüfungsform (Bewertungsart) | Kurzbeschreibung | Typische Seiten |
|-----|------------------|-----------------|
| **THE** | Take-Home, Moodle-Antritt + Punkte | Import, Zuordnung, Punkte, Noten, Szenarien, Dokumente |
| **elektrP** | wie THE (Prüfung vor Ort) | wie THE |
| **Klausur** | HISinOne + Punkte (Vorlage/Import/manuell) | Import, Punkte, Noten, Szenarien, Dokumente |
| **Studienarbeit – über Kriterien** | Gewichtete Kriterien → Note | Import, **Kriterienbewertung**, Noten, ggf. Szenarien, Dokumente |
| **Studienarbeit – manuelle Note** | Note je Person manuell | Import, Notenübersicht, Dokumente |
| **Portfolio** | Teilleistungen, optional Kriterien & Korrektoren | Import, **Teilnoten**, Noten, ggf. Szenarien, Dokumente |
| **Sonstige** | flexibel | je nach Konfiguration |

**Gruppen** (StA / Portfolio): im Bewertungsaufbau anlegen, in der Bewertungsmatrix zuordnen und filtern.

**Mehrere HISinOne-Quellen:** mehrere Studiengangs-Dateien in **einer** Prüfung; Export später **pro Datei/Studiengang**.

---

## 5. Navigation und Workflow

### 5.1 Seitenleiste (je nach Prüfungsform)

Die Seitenleiste ist in Abschnitte gegliedert; jeder Eintrag zeigt seinen Status (**✓** erledigt, **●** offen).

| Abschnitt | Einträge |
|-----------|----------|
| **Vorbereitung** | Übersicht (nächster Schritt, Fortschritt, Verteilungen) · **Bewertungsaufbau** · Import (Schritte) · Zuordnung (nur THE/elektrP) |
| **Bewertung** | Punkte (Reiter Gesamt / je Aufgabe / Auswertung) bzw. Kriterien (StA) bzw. Teilnoten (Portfolio) |
| **Noten** | Notenübersicht · Notenszenarien (nur wenn Punkte/Prozent in die Note eingehen; Reiter Festlegen / Vergleich / Auswirkung) |
| **Abschluss** | Dokumente (Notenmeldung, Veröffentlichung, Intern) · Sicherung |
| unten | Einstellungen (Reiter Allgemein, bei THE/elektrP zusätzlich Import) |

Jede Seite folgt demselben Muster: Titel mit Hauptaktion rechts, Hinweise nur bei offenen Punkten, Selten-Genutztes unter **„Weitere Optionen“** (aufklappbar).

Auf schmalen Bildschirmen ist die Sidebar ein Overlay (Menü-Symbol oben links).

### 5.2 Workflow-Schritte (Beispiele)

Erster Schritt ist immer der **Bewertungsaufbau**.

**THE / elektrP:** Bewertungsaufbau → HISinOne → Antritt → Zuordnung → Punkte/Bewertung → Noten → Sicherung nach Noten → Dokumente  

**Klausur:** Bewertungsaufbau → HISinOne → Punkte → Noten → Sicherung → Dokumente  

**StA / Portfolio:** Bewertungsaufbau → HISinOne → Bewertung → Noten → Sicherung → Dokumente  

Meilensteine u. a.:

- **Sicherung nach Import**  
- **Sicherung nach Noten** (vor geschütztem Export empfohlen/erforderlich)

### 5.3 Wann ist etwas gesperrt?

| Sperre | Typische Ursache |
|--------|------------------|
| Notenschlüssel / Szenario-Wechsel | Offene Aufgaben „Bewertung notwendig“ (Moodle-Detail) |
| Teilnoten / Noten-Workflow (Portfolio) | Unvollständige Kriterien bei **angetretenen** Personen |
| Export / PDFs | Offene Bewertungen; ungeprüfte Orphans (THE); **veraltete oder fehlende JSON-Sicherung**; Validierungsfehler (z. B. unvollständige Teilnoten, fehlende HIS-Originalvorlage) |
| HISinOne-Excel | Fehlende Original-.xlsx-Vorlage (erneut importieren) |

**No-Show / „Nicht angetreten“** (Portfolio/StA): markierte Personen brauchen **keine** Teilnoten und blockieren den Workflow nicht; im HISinOne-Export erscheint i. d. R. **keine Note**.

---

## 6. Bewertungsaufbau und Einstellungen

Seite: **Bewertungsaufbau** (Seitenleiste unter Vorbereitung, vor Import). Fünf Schritte in der Reihenfolge, in der man eine Prüfung plant. Jeder Schritt zeigt seinen Status (✓ erledigt) und eine Kurzinfo; der nächste offene Schritt ist aufgeklappt, alle lassen sich jederzeit öffnen. Schritt 4 erscheint nur bei Studienarbeit und Portfolio.

### 6.1 Prüfungsform und Bewertungsart

**Prüfungsform** (Kacheln): elektrP, THE, Klausur, Studienarbeit, Portfolio, Sonstige.
**Bewertungsart** – wie innerhalb der Prüfungsform bewertet wird:

| Prüfungsform | Bewertungsarten |
|--------------|-----------------|
| elektrP / THE | Moodle-Punkte (fest) |
| Klausur / Sonstige | Nur Gesamtpunkte · **Punkte je Aufgabe** (Standard) · Punkte je Teilaufgabe |
| Studienarbeit | **Über Kriterien** (Standard) · Manuelle Note |
| Portfolio | **Direkte Teilnote** (Standard) · Über Kriterien |

**Wechsel-Assistent:** Jeder Wechsel, der vorhandene Werte betrifft, zeigt vorher, was **erhalten bleibt**, was **übernommen bzw. umgerechnet** und was **archiviert** wird, bietet eine JSON-Sicherung an und wird erst nach ausdrücklicher Bestätigung durchgeführt. Wurden Noten bereits exportiert (HISinOne-Excel oder Excel-Notenliste), erscheint zusätzlich eine Warnung mit eigener Bestätigung – die Noten müssen danach neu gemeldet werden.

Immer erhalten: Teilnehmerliste, Antritt, Nicht angetreten, Gruppen, Dozenten, Kommentare, Bonusberechtigungen.

| Wechsel | Behandlung |
|---------|------------|
| Portfolio: Kriterien → direkte Teilnote | berechnete Teilnote wird übernommen |
| Portfolio: direkte Teilnote → Kriterien | Teilnoten archiviert, Kriterien leer |
| Studienarbeit: Kriterien → manuelle Note | berechnete Note wird übernommen |
| Studienarbeit: manuelle Note → Kriterien | Noten archiviert, Kriterien leer |
| Klausur: je Aufgabe → Gesamtpunkte | Summe wird übernommen |
| Klausur: Gesamtpunkte → je Aufgabe | Gesamtpunkte archiviert, Aufgaben anlegen |
| Klausur: je Teilaufgabe → je Aufgabe | Summe je Aufgabe wird übernommen |
| Klausur: je Aufgabe → je Teilaufgabe | jede Aufgabe wird Teilaufgabe „a“ (verlustfrei) |
| elektrP ↔ THE, Klausur ↔ Sonstige | alles bleibt |
| Studienarbeit (Kriterien) → Portfolio | die Kriterien werden eine Teilleistung „Studienarbeit“, Werte bleiben |
| Studienarbeit (manuell) → Portfolio | die Note wird Teilnote einer Teilleistung |
| Klausur / Sonstige → Portfolio | die Prüfung wird eine Teilleistung mit Punkte-Skala, Aufgaben werden Kriterien; Notenszenarien bleiben, die Note bleibt gleich |
| alle übrigen | Werte archiviert, neue Struktur mit Standardvorgaben |

**Archivierte Bewertungswerte:** Nicht übertragbare Werte werden je Bewertungsart (letzter Stand) aufbewahrt. In Schritt 1 stehen sie mit **Wiederherstellen** und **Endgültig löschen** (mit Bestätigung). Beim Rückwechsel in eine archivierte Bewertungsart bietet der Assistent das Wiederherstellen an (Standard: an).

Ein Bonus, der in der neuen Bewertungsart nicht möglich ist, wird angepasst (manuelle Note: aus; Bonuspunkte ohne Punkte: Notenbonus) – der Assistent weist darauf hin.

### 6.2 Struktur

| Bewertungsart | Struktur |
|---------------|----------|
| Moodle-Punkte | optionale Teilgebiete; Fragen kommen mit dem Moodle-Import |
| Nur Gesamtpunkte | Teilgebiete mit Maximalpunkten (Summe = Maximum) |
| Je Aufgabe / Teilaufgabe | Aufgaben (Generator + Tabelle) und Teilgebiete |
| Studienarbeit über Kriterien | **eine Skala** für alle Kriterien; Kriterientabelle |
| Portfolio | links die **Teilleistungen** (Kürzel, Name, Anteil, Kriterienzahl), daneben die gewählte Teilleistung mit **Skala** und Kriterien |

**Aufgaben (Klausur / Sonstige):** Ein Generator erzeugt die Struktur aus „Anzahl Aufgaben“, „Punkte je Aufgabe“ (und „Teilaufgaben je Aufgabe“); danach lassen sich Bezeichnungen, Maximalpunkte und Teilgebiet je Zeile anpassen. **Übernehmen** speichert. Das Maximum der Klausur ist die Summe der Aufgaben, der Notenschlüssel skaliert mit; Teilgebiets-Maxima ergeben sich aus den zugeordneten Aufgaben. Wird eine Aufgabe mit vorhandenen Punkten entfernt, fragt ExamGrade nach. Gesamt-, Aufgaben- und Teilgebietssummen werden berechnet und sind nicht editierbar.

**Kriterientabelle (Studienarbeit, Portfolio):** je Zeile Kriterium, Kürzel, Gewicht mit Anteil in %, bei Punkten das Maximum. Die Beschreibung (Tooltip in der Bewertung) klappt über den Pfeil am Zeilenanfang auf.

**Skala:** Punkte, Prozent oder Note – je Studienarbeit bzw. je Teilleistung einheitlich. Punkte/Prozent: Note über den Notenschlüssel; Note: gewichtetes Notenmittel. Beim Umschalten werden Werte nicht umgerechnet.

**Struktur übernehmen:** aus einer anderen Prüfung in diesem Browser oder als **Vorlage (.json)** exportieren und importieren (z. B. für Kollegen oder das nächste Semester). Übernommen werden Prüfungsform, Bewertungsart, Teilleistungen, Kriterien, Aufgaben, Gewichte und Notenschlüssel – ohne Personen und Werte. Vorhandene Bewertungswerte werden vorher archiviert (Wechsel-Assistent).

### 6.3 Notenberechnung

- **Portfolio:** Gewichte der Teilleistungen (relativ, mit Anteil in %) und Schalter **„Nicht bestandene Teilleistung kann ausgeglichen werden“** (Standard: an; aus: eine Teilnote 5,0 ergibt Gesamtnote 5,0, die Notenübersicht zeigt „TL ‹Kürzel› nicht bestanden“).
- **Notenschlüssel:** aktives Notenszenario mit Bestehensgrenze und Notentabelle, Link zu den Notenszenarien ([§12](#12-notenszenarien)). Entfällt, wenn keine Punkte/Prozent in die Note eingehen.
- **Bonus** (Standard: aus): siehe [§11.4](#114-bonus).

### 6.4 Prüfer und Gruppen (Studienarbeit, Portfolio)

- **Teilnoten je Dozent** (Portfolio): jeder Dozent bewertet; Teilnote = Mittel der Dozenten, auf eine Notenstufe gebracht ([§12.5](#125-notenmittel-und-rundung)). Die Dozenten werden direkt hier eingetragen.
- **Gruppen:** anlegen und umbenennen; Zuordnung und „Gruppenleistung“ (ein Wert für alle Mitglieder) in der Bewertung ([§10.3](#103-gruppen)). Kriterien pro Gruppe deaktivieren: in der Bewertung unter Gruppenoptionen.

### 6.5 Zusammenfassung

Klartext „So wird die Note berechnet“ (z. B. „D1 (50 %): Workflow 60 %, Bericht 40 % · Skala Punkte → Teilnote über den Notenschlüssel“, Gesamtnote, Ausgleich, Bonus) und ein **Rechenbeispiel**: Standard mit erfundenen Werten, wahlweise für eine echte Person mit ihrem Rechenweg.

### 6.6 Einstellungen

Seite: **Einstellungen** – Reiter **Allgemein** (Name, Prüfungsnummer, Semester, Dozenten, Teilnehmer-Quelle; Anzeige der Prüfungsform mit Link zum Bewertungsaufbau) und bei THE/elektrP **Import** (Moodle-Rundung). Frühere Links auf die Reiter Bewertung, Notenschlüssel und Gruppen führen in den passenden Schritt des Bewertungsaufbaus.

---

## 7. Importe

Seite: **Import**. Oben wählt man die **Teilnehmer-Quelle** (Schalter HISinOne / Manuell). Darunter stehen nur die passenden **Schritte** – THE/elektrP: 1 Teilnehmerliste → 2 Antritt → 3 Punkte; Klausur: 1 Teilnehmerliste → 2 Punktevorlage und Punkte; StA/Portfolio: 1 Teilnehmerliste. Der nächste offene Schritt ist aufgeklappt, erledigte zeigen eine Kurzinfo. Das Import-Protokoll liegt eingeklappt am Ende.

Die **Teilnehmerliste**einer Prüfung besteht aus den **HISinOne-Dateien** (§7.1) und/oder der **manuellen Teilnehmerliste** (§7.4). Beide Wege sind gleichrangig: Antritt, Punkte, Zuordnung, Statistik, No-Show und Export-Freigabe beziehen sich auf die gesamte Teilnehmerliste.

### 7.1 Teilnehmerliste: HISinOne-Datei

- Offizielle Excel-Vorlage(n) aus HISinOne  
- **Mehrere Dateien** möglich (verschiedene Studiengänge) – werden als getrennte Quellen geführt  
- Gleiche Prüfungsnummer, andere Datei: Nachfrage (zusätzlich behalten oder ersetzen), kein stilles Überschreiben  
- Die **Originaldatei** wird für den formatgetreuen Re-Export mitgespeichert   

### 7.2 Antritt (THE / elektrP)

- Moodle-Antrittsliste  
- Fehlende Matrikelnummern in HISinOne → **Zuordnung**  

### 7.3 Punkte

- Moodle-Punkte / Bewertungsexcel oder Klausur-Vorlage
- Klausur mit Aufgaben: Die **Punktevorlage** enthält je Aufgabe bzw. Teilaufgabe eine Spalte („A1 (max. 10)“), aber **keine Gesamtpunkte**; eine Gesamtspalte in der Datei wird beim Import ignoriert. Werte über dem Aufgabenmaximum werden begrenzt (mit Hinweis). Bei aktivem Bonus kommt eine Spalte „Bonus“ hinzu.
- **Bonusliste (optional):** eigener Import-Schritt, sobald ein Bonus aktiv ist – Matrikelnummer und Bonus (ja / Punkte) einfügen oder als Excel/CSV hochladen.  
- Offene manuelle Aufgaben später unter Punkte › je Aufgabe schließen  

### 7.4 Manuelle Teilnehmerliste (alle Prüfungsformen)

Für Prüfungen, deren Teilnehmer nicht (vollständig) in HISinOne stehen, z. B. in berufsbegleitenden Studiengängen.

**Pflichtfelder:** Matrikelnummer, Nachname, Vorname. **Optional:** Studiengang, E-Mail, Versuch (1–3), Gruppe (StA/Portfolio).

| Weg | Vorgehen |
|-----|----------|
| Einzeln erfassen | Formular „Person hinzufügen“ |
| Liste einfügen | Zeilen aus Excel/Outlook kopieren, **Prüfen** → Vorschau mit gültigen Zeilen und Problemen → **übernehmen** |
| Excel/CSV-Datei | beliebige Liste hochladen; Spalten werden über die Kopfzeile erkannt (Matrikelnummer, Nachname, Vorname bzw. „Name, Vorname“, Studiengang, E-Mail, Versuch) |

Ohne Kopfzeile gilt die Reihenfolge: Matrikelnummer, Nachname, Vorname, Studiengang, E-Mail, Versuch. Doppelte Matrikelnummern (in der Eingabe, in HISinOne oder schon erfasst) und fehlende Pflichtfelder werden mit Grund übersprungen.

**Bearbeiten/Löschen:** Tabelle unter der Eingabe. Eine geänderte Matrikelnummer nimmt Punkte und Bewertungen mit. Hat eine Person schon Bewertungen, fragt ExamGrade vor dem Löschen nach.

**Später doch HISinOne-Datei:** Steht eine manuell erfasste Matrikelnummer in einer neu importierten HISinOne-Datei, hat HISinOne Vorrang. Die Person wechselt in die HISinOne-Quelle (Name aus HISinOne), Bewertungen bleiben erhalten. Das Import-Protokoll nennt die übernommenen Personen, und an der Person steht dauerhaft der Hinweis **„von manuell → HISinOne“** (mit bisherigem Namen, falls abweichend).

**Kennzeichnung:** In Notenübersicht und Bewertungsmatrix tragen Personen der manuellen Liste das Kennzeichen **„manuell“**.

**Notenmeldung:** Für manuelle Teilnehmer gibt es keinen HISinOne-Export. Stattdessen gibt es unter Dokumente die **Excel-Notenliste** und die **manuelle Notenmeldung (PDF)**, siehe §13.

Bis v0.4.75 bei StA/Portfolio „manuell hinzugefügte Personen“ werden beim Öffnen einmalig in die manuelle Teilnehmerliste übernommen und zählen damit als angemeldet.

### 7.5 Größenlimits

| Typ | ca. Maximum |
|-----|-------------|
| Excel | 15 MB |
| JSON-Sicherung | 50 MB |

Mini-Beispiele: [`sample/`](../sample/).

---

## 8. Matrikel-Zuordnung (THE / elektrP)

Seite: **Zuordnung**.

Wenn Antritt oder Punkte eine Matrikelnummer enthalten, die **nicht** in HISinOne vorkommt (**Orphan**):

1. Vorschläge prüfen (Ähnlichkeit Name/Matrikel).  
2. **Zusammenführen** (mit Begründung) **oder ablehnen**.  
3. Ggf. Sammelablehnung.  
4. Merges und Ablehnungen sind dokumentiert und **rückgängig** machbar.

Solange Orphans ungeprüft sind, bleiben Notenliste und HISinOne-Export **gesperrt**.

---

## 9. Punkte

(Für Klausur, THE, elektrP.) Eine Seite mit Reitern:

| Reiter | Nutzen |
|--------|--------|
| **Gesamt** | Übersicht; bei Klausuren Gesamt-/Teilgebietspunkte direkt bearbeiten |
| **je Aufgabe** | Aufgabenweise Werte, „Bewertung notwendig“ abschließen, Teilgebiet-Zuordnung |
| **Auswertung** | Aufgabenstatistik, Teilgebiete, Bearbeitungsdauer (THE/elektrP) |

Bei offenen Bewertungen steht oben ein Hinweis mit „Nur offene zeigen und bearbeiten“.

**„Bewertung notwendig“:** blockiert den Notenschlüssel und den Export, bis alle betroffenen Aufgaben erledigt sind.

---

## 10. Bewertung (StA und Portfolio)

Seite: **Kriterienbewertung** bzw. **Teilnoten**.

### 10.1 Bewertungsmatrix

- Zeilen: Studenten  
- Spalten: Kriterien (StA) bzw. Kriterien je Teilleistung (Portfolio) und berechnete **Teilnote**  
- **Tab** springt zum nächsten Kriterium; Name kann zur Person verlinken (Notenübersicht → Matrix)  
- Horizontales Scrollen per Pfeile (wenn viele Spalten)  

### 10.2 Anzeige unter der Teilnote (Portfolio)

- Erfüllung in % und ggf. Rohpunkte-Summe (z. B. `19,6/24 · 82 %`)  
- Chip **Abstand zur nächsten Teilnote** (besser ↑ / schlechter ↓)  

### 10.3 Gruppen

- Zuordnung pro Person (Dropdown)  
- Filterleiste: Gruppe wählen, Sammelzuordnung, Füllstand der Gruppe  
- Personen **ohne Gruppe** sind hervorgehoben  
- Optional: Kriterien einer Gruppe deaktivieren  

### 10.4 Dozenten / Korrektoren (Portfolio)

Wenn „Teilnoten je Dozent“ aktiv: Bewerter wählen; jede Person braucht vollständige Werte **aller** Korrektoren für die Teilnote. Die Teilnote ist das Korrektorenmittel als Notenstufe (z. B. 2,7 und 3,7 → 3,2 → **3,3**); der Hinweis „bis nächste Note“ rechnet mit dem ungerundeten Mittel.

Weichen die Korrektoren einer Teilleistung um **mehr als 0,7 Notenstufen** voneinander ab, erscheint ein Hinweis in der Matrix und in der Notenübersicht.

### 10.5 Nicht angetreten (No-Show)

Für HISinOne-angemeldete Personen, die **nicht** bewertet werden (z. B. ohne Gruppe, nicht erschienen):

| Ort | Aktion |
|-----|--------|
| Matrix | Button **„Nicht angetreten“** (orange, mit Icon) |
| Notenübersicht | Note klicken → Dialog: als nicht angetreten markieren |

**Wirkung:**

- Status **No-Show**  
- Keine Teilnoten erforderlich  
- Workflow und Export-Validierung werten die Person als erledigt  
- HISinOne-Export: leere Note  

**Sichtbar**, wenn: ohne Gruppe **oder** noch keine Werte **oder** bereits No-Show (zum Aufheben).  
**Ausgeblendet**, wenn: Person hat eine Gruppe **und** bereits Noten/Punkte/% eingetragen.

**Antritt markieren** hebt die Markierung wieder auf.

Ohne importierte Antrittsliste (StA/Portfolio) zählen manuelle No-Shows trotzdem in Kennzahlen und Quote.

### 10.6 Schriftgröße

Matrix- und Tabellentexte skalieren mit der Appearance-Schriftgröße (Standard / Groß / Sehr groß).

### 10.7 Generative KI und Kriterien

KI-Werkzeuge (ChatGPT, Copilot u. Ä.) sind in der Regel zulässig, sofern Prüfungsordnung oder Aufgabenstellung nichts anderes vorgeben. Die Bewertung darf sich **nicht** auf Stil, Sprache oder Formalia allein stützen – ein Modell erzeugt diese zuverlässig.

**Standardkatalog Studienarbeit** (wird bei neuen StA-Kriterienprüfungen angelegt; im Bewertungsaufbau nachladbar):

| Kürzel | Kriterium | Gewicht | Warum prüfbar |
|--------|-----------|---------|----------------|
| ABZ | Aufgabenbezug und Fragestellung | 2 | Konkrete Aufgabenstellung getroffen? |
| FACH | Fachliche Korrektheit | 3 | Rechnung, Code oder Begriff stichproben |
| METH | Methode und Begründung | 2 | Warum dieses Vorgehen, welche Grenzen? |
| QUEL | Quellen und Belege | 2 | Drei zentrale Belege prüfen |
| SPEZ | Spezifität statt Generik | 2 | Eigene Daten/Fall/Zahlen, keine Lehrbuchphrasen |
| REPR | Reproduzierbarkeit | 2 | Workflow/Notebook **ausführen**, nicht nur lesen |

Einheitliche Skala **Punkte 0–6** mit Stufen in der Beschreibung (6 / 3 / 0). Kolloquium und Individualbeitrag nur anlegen, wenn mündlich bzw. gruppenindividuell bewertet wird.

**Quellenstichprobe:** drei zentrale Belege (DOI, Seitenzahl, Inhalt). Tote oder erfundene Quellen → niedriger Wert bei QUEL.

**Nicht als alleiniges Kriterium:** Sprache/Form; holistisches „Inhalt“ ohne Anker; Prozent ohne Stufen.

**Portfolio-Standard:** Teilleistung **Arbeitsergebnis** (ABZ, FACH, SPEZ) und **Nachvollziehbarkeit** (METH, QUEL, REPR). Bewertungsart „Über Kriterien“ im Bewertungsaufbau wählen.

Kriterien und Beschreibungen sind jederzeit anpassbar.

### 10.8 Restliste in der Matrix

Die Bewertungsmatrix zeigt **Noch n von m** für Personen in HISinOne ohne Note (No-Shows zählen als erledigt). Die Restliste listet auch Personen, die hinter Filter oder Suche verborgen sind – ein Klick setzt die Ansicht zurück und springt zur Zeile.

---

## 11. Notenübersicht

Seite: **Notenübersicht**.

### 11.1 Tabelle

Typische Spalten:

- Matrikel, Name, **Studiengang**, Status, Antritt  
- **Gruppe** (bei StA/Portfolio mit Gruppen)  
- Punkte, %, Note  
- Portfolio: **Teilnoten** je TL mit %/Punkten und Abstand zur nächsten TL-Note  
- „bis nächste Note“ (Gesamt)  
- Filterbare und sortierbare Ansicht  

Name kann zur **Bewertungsmatrix** der Person springen (Deep-Link).

### 11.2 Filter und Markierungen

| Filter | Bedeutung |
|--------|-----------|
| Suche | Name / Matrikel |
| Status | z. B. exportbereit, No-Show |
| **Studiengang** | Programmkürzel (bei mehreren HIS-Quellen); „Ohne Studiengang“ |
| Note | Mehrfachauswahl |
| Gruppe | über Gruppenleiste (StA/Portfolio) |
| Grenzfall | Abstand zur nächsten Note ≤ Schwelle (Punkte oder Notengrade, je nach Kontext) |
| Nur Durchfaller / No-Shows / Antritt ohne HIS | Checkboxen |

Zeilenfarben u. a. Grenzfall (amber), Durchfaller (rose), No-Show.

### 11.3 Note manuell überschreiben

- Note in der Tabelle anklicken  
- Override setzen, Kommentar  
- Override entfernen  
- Bei StA/Portfolio: **Nicht angetreten** im Dialog  

### 11.4 Bonus

Je Prüfung einstellbar (Bewertungsaufbau › Notenberechnung):

| Modus | Wirkung |
|-------|---------|
| Kein Bonus | Standard |
| **Notenbonus** | bestandene Note um **eine Notenstufe** besser (2,3 → 2,0; 4,0 → 3,7; 1,0 bleibt 1,0) |
| Bonuspunkte | Punkte werden vor der Notenfindung addiert, höchstens bis zum Maximum; optional Obergrenze je Person |

Regeln: Bonus nur auf **bestandene** Prüfungen (ohne Bonus ≤ 4,0); 5,0 bleibt 5,0. Der Bonus wird nach allen anderen Regeln angewendet (Notenschlüssel, RaPO-Abschneiden, Ausgleich). Manuell **überschriebene** Noten erhalten keinen Bonus (Hinweis in der Zeile).

Erfassung: Spalte **Bonus** in der Notenübersicht (Häkchen bzw. Punkte), **Bonusliste** unter Import oder Spalte „Bonus“ in der Punktevorlage. Anzeige in der Notenübersicht: „~~2,3~~ 2,0 Bonus“. HISinOne-Export, Excel-Notenliste und Notenliste-PDF verwenden die Note mit Bonus (Notenliste/Excel mit Spalte „Bonus“); der Notenspiegel nennt „inkl. Bonus bei n Personen“; der Szenarienvergleich rechnet den Bonus in jedem Szenario.

### 11.5 Aktives Notenszenario

Umschalter / Link zu den Szenarien: das **aktive** Szenario steuert die Noten bei punkte-/prozentbasierten Portfolio- und Klausur-Schlüsseln.

### 11.6 Durchfaller-Analyse

- Nav-Link **Durchfaller** bzw. Kennzahl-Kachel  
- Abschnitt mit Anzahl, Ø Punkte, Nähe zur Bestehensgrenze, Liste  
- Details ein-/ausklappbar; Anker `#durchfaller` öffnet den Bereich  

### 11.7 Punkte-Anzeige bei Portfolio mit Punkte-Kriterien

Bei **reinen Punkte-Kriterien** (z. B. 11 × max. 6 → Max. 66):

- **%** = gewichtete Erfüllung über alle Teilleistungen (TL-Gewichte berücksichtigt)  
- Spalte **Punkte** = Erfüllung × Rohpunkte-Maximum (z. B. 66,7 % × 48 = 32,0 von 48), damit Punkte und % zusammenpassen; die echten Rohsummen stehen in den TL-Spalten  
- Die Gesamtnote entsteht aus den Teilnoten ([§12.1](#121-was-steuert-das-szenario)); Anzeige und PDF-Header nutzen die echten Maxima  

---

## 12. Notenszenarien

Seite: **Notenszenarien** (nicht bei StA manuell; Portfolio wenn Punkte/Prozent-TLs).

### 12.1 Was steuert das Szenario?

| Kontext | Wirkung |
|---------|---------|
| Klausur / THE / Punkte | Punkte → Note über Schwellen des aktiven Schemas |
| StA Punkte/Prozent | Erfüllung × Schema-Max → Note über das aktive Schema |
| Portfolio Punkte/Prozent-TL | **Teilnote** je TL: Erfüllung × Schema-Max → Note über das aktive Schema |
| Portfolio reine Note-TL | Teilnote linear aus den Note-Kriterien, **unabhängig** vom Szenario |
| Portfolio **Gesamtnote** | gewichtetes Notenmittel der Teilnoten → Notenstufe ([§12.5](#125-notenmittel-und-rundung)) |
| StA reine Note-Kriterien | gewichtetes Notenmittel → Notenstufe, **unabhängig** vom Szenario |

### 12.2 Portfolio-Presets

Typisch:

- **50 % Bestehen** (Standard)  
- **40 % Bestehen**  
- **Frei** (Bestehens-% einstellbar)  
- optional **Eigene Grenzen** (Schwellen je Note)  

Anzeige der Schwellen dual in **% und Punkten** (bezogen auf das Anzeige-Max der Prüfung).

### 12.3 Direktvergleich und Impact

- Kennzahlen je Szenario (Ø Note, Median, Bestehen %, Durchfaller, Grenzfälle)  
- Auswirkung des Wechsels (besser/schlechter/neu bestanden)  
- Notenstufen und Einzelnoten (Tabelle / Chart)  
- Durchfaller über Szenarien  
- **PDF-Export** des Vergleichs  

Diagramme: vergrößern, PNG speichern.

### 12.4 Grenzfälle

- Markierung, wenn der Abstand zur nächstbesseren Note klein ist – gemessen in derselben Größe, aus der die Note entsteht  
- Punkte-Noten (Klausur, THE, StA-Punkte): Abstand in Punkten, Default ≤ 2 Punkte bei Max 100  
- Notenmittel (Portfolio, StA-Noten): Abstand in Notengraden vom abgeschnittenen Mittel bis zur besseren Stufe (Mittel 2,4 → 2,3; ab 2,1 → 2,0 ⇒ „0,3 → 2,0“), Default ≤ 0,1  
- In der Notenübersicht einstellbar  

### 12.5 Notenmittel und Rundung

Notenmittel (Portfolio-Gesamtnote, StA mit Note-Kriterien, Korrektorenmittel) werden nach **RaPO Bayern / APO der OTH Regensburg** auf eine Notenstufe gebracht:

1. Notenmittel auf **eine Dezimalstelle abschneiden** (nicht runden): 2,16 → 2,1; 4,04 → 4,0  
2. Über 4,0 → **5,0** (nicht bestanden): 4,1 → 5,0  
3. Sonst nächste Notenstufe, bei Gleichstand die bessere: 2,1 → 2,0; 2,2 → 2,3; 1,5 → 1,3  

Beispiel Portfolio (Gewichte 60/40): Teilnoten 5,0 und 3,0 → 4,2 → **5,0**.

**Umstellung ab v0.4.75:** Bis v0.4.74 galt „nächste Stufe, erst ab 4,5 nicht bestanden“, und Korrektorenmittel blieben ungerundet. Beim ersten Öffnen eines älteren Projekts zeigt ExamGrade einmalig die geänderten Noten (alt → neu), falls es welche gibt. Bereits exportierte HISinOne-Dateien und manuelle Überschreibungen bleiben unverändert.

Szenario-Presets bei anderem Maximum werden exakt skaliert (Max 75 → Bestehen ab 37,5).

**Portfolio-Note 5,0, obwohl das Teilnoten-Mittel 4,2 ist?** Richtig nach RaPO/APO: Notenmittel über 4,0 sind nicht bestanden.

**StA: „Kriterien nutzen unterschiedliche Skalen“?** Eine Studienarbeit braucht genau eine Skala. Im Bewertungsaufbau (Struktur) die Skala wählen – sie gilt dann für alle. Werte vorher prüfen, sie werden nicht umgerechnet.

---

## 13. Dokumente und Export

Seite: **Dokumente** (geschützte Exporte erfordern i. d. R. aktuelle **JSON-Sicherung**). Oben steht das Ergebnis der Export-Prüfung (Sperren mit Link zur Lösung). Die Dokumente sind nach Zweck gegliedert:

- **Notenmeldung:** HISinOne-Excel (nur mit Quelle HISinOne), Excel-Notenliste (Hauptweg bei manueller Teilnehmerliste), manuelle Notenmeldung
- **Veröffentlichung:** Notenspiegel – HTML als Hauptaktion, PDF/Excel/Quarto unter „Weitere Formate“
- **Intern:** Notenliste (PDF), Durchfaller/Zweitkorrektur, Notenänderungen

### 13.1 Notenliste PDF

- Alle Teilnehmer inkl. No-Shows  
- **Teilnoten** je Teilleistung in der Haupttabelle  
- Optional: Checkbox **„Rohwerte der Teilkriterien anhängen“** → zusätzliche Tabelle(n), bei vielen Kriterien in **Abschnitten** (kein horizontaler Überlauf)  
- Unterschriftenblock, dokumentierte Matrikel-Merges  
- Footer: Prüfung, Prüfungsnummer, Seitenzahl  

### 13.2 HISinOne-Excel

- Formatgetreu aus der **importierten Originalvorlage** (nur Notenspalte)  
- **Eine Datei pro importierter HISinOne-Datei / Studiengang** (nicht für die manuelle Teilnehmerliste)  
- Bei mehreren Quellen:  
  - deutlicher Hinweis „N separate Dateien“  
  - **eigener Button pro Studiengang** (Kürzel, Prüfungsnummer, Anmeldezahlen, Dateiname)  
  - optional „Alle N Dateien nacheinander“  

### 13.3 Weitere Exporte

| Export | Verwendung |
|--------|------------|
| **Excel-Notenliste** | alle Teilnehmer mit Matrikel, Name, Studiengang, Quelle (HISinOne/manuell), Note, Bemerkung – Notenmeldung für die manuelle Teilnehmerliste |
| Manuelle Notenmeldung PDF | Personen ohne HISinOne-Anmeldung: manuelle Teilnehmerliste und Sonderfälle |
| Durchfaller / Zweitkorrektur PDF | Zweitkorrektur dokumentieren |
| Notenänderungen PDF | Korrekturen nach Einsicht |
| **Notenspiegel HTML (interaktiv)** | Standard für die Veröffentlichung, siehe §13.4 |
| Notenspiegel PDF/Excel | gleicher Inhalt, statisch, ohne Personenliste |
| Notenspiegel Quarto-Paket | Vorlage zum Anpassen und Rendern mit Quarto, siehe §13.4 |
| Szenarienvergleich PDF | von der Szenarien-Seite |

### 13.4 Notenspiegel (HTML, PDF, Quarto) und Mein Briefkopf

**Inhalt** (alle Formate gleich, ohne personenbezogene Daten): Prüfungsdaten, Kennzahlen (Anmeldungen, Bewertet, No-Shows, Bestehensquote, Durchfaller), für Noten und Punkte jeweils **Mittelwert, Median, 25 %-/75 %-Quantil, Standardabweichung**, Notenverteilung (Einzelnoten und Notenstufen), Punkteverteilung mit Bestehensgrenze, Median und Mittelwert sowie Boxplot. Minimum und Maximum werden bewusst nicht ausgewiesen (in kleinen Gruppen ließen sich Einzelne erkennen).

**Optional:** Checkbox **„Auswertung je Aufgabe / Teilgebiet“** – je Aufgabe Max., n, Mittelwert, Median, Q25/Q75 und Lösungsquote, als Tabelle und Boxplot. Nur sichtbar, wenn Aufgaben- oder Teilgebietspunkte vorliegen.

| Format | Eigenschaften |
|--------|---------------|
| **HTML (interaktiv)** | Eine einzelne Datei, sofort nutzbar (Browser, Moodle). Tooltips, Umschalter Anzahl/Prozent und Einzelnoten/Notenstufen. Keine Quarto-Installation nötig. |
| PDF | Wie bisher aus der App, mit Kopf aus „Mein Briefkopf“ |
| **Quarto-Paket (Anpassung)** | ZIP mit `notenspiegel.qmd` (Vorlage), `daten.json`, `header.html`, `header.tex`, Logo, SCSS. `quarto render notenspiegel.qmd` → HTML mit interaktiven Diagrammen (Observable JS, kein R/Python), `--to pdf` → PDF. Die Diagramme laden ihre Bibliothek beim Öffnen aus dem Netz. |

**Mein Briefkopf** (Stempel-Symbol oben rechts): Hochschulzeile, Name, Link, Standard-Fachzeile, Hausfarbe und Logo. Er gilt für **alle PDF-Dokumente** und den Notenspiegel. Im Kopf stehen die Dozenten der Prüfung und der Prüfungsname; fehlen sie, gelten Name und Fachzeile aus dem Briefkopf. Optional lassen sich eigene Dateien hinterlegen: HTML-Kopf, LaTeX-Kopf und eine eigene Quarto-Vorlage (`.qmd`; Platzhalter wie `{{pruefung}}`, `{{tabelle_noten}}`, Daten aus `daten.json`). Der Briefkopf wird im Browser gespeichert und lässt sich **als Datei exportieren und importieren**, z. B. für Kollegen.

### 13.5 Wann Export gesperrt ist

Prüfen Sie die Hinweise auf der Dokumente-Seite:

1. **Sicherung veraltet / fehlt** → unter **Sicherung** JSON speichern  
2. Offene „Bewertung notwendig“  
3. Ungeprüfte Orphans (THE/elektrP)  
4. Validierung: z. B. Teilnoten unvollständig bei **angetretenen** Personen (No-Shows zählen nicht)  
5. Fehlende HIS-Originalvorlage → Import wiederholen  

---

## 14. Sicherung und Wiederherstellung

### 14.1 Sichern

- Seite **Sicherung** oder Workflow-Meilensteine  
- Nach Import und nach finalen Noten empfohlen  
- **Semester-ZIP** von der Startseite  

Nach Änderungen meldet die App ggf. **„Sicherung veraltet“** – dann erneut sichern, sonst bleiben PDFs/HIS-Export gesperrt.

### 14.2 Wiederherstellen

1. Startseite → JSON und/oder Semester-ZIP importieren  
2. **Neue** Prüfungen (noch nicht im Browser): werden als neues Projekt angelegt  
3. **Bereits vorhandene** Prüfungen: Konflikt-Dialog (neue Version / ersetzen / überspringen) – siehe [§3.3](#33-sicherung-von-der-startseite)  
4. Auf einem neuen PC (leerer Browser): Import legt die Projekte ohne Konflikt an  


---

## 15. Checklisten je Prüfungsform

### 15.1 THE / elektrP

- [ ] HISinOne importiert (alle Studiengänge)  
- [ ] Antritt importiert  
- [ ] Orphans erledigt  
- [ ] Punkte importiert, offene Aufgaben geschlossen  
- [ ] Noten / Szenario geprüft  
- [ ] JSON-Sicherung (nach Noten)  
- [ ] HIS-Excel **pro Studiengang** + gewünschte PDFs  

### 15.2 Klausur

- [ ] HISinOne  
- [ ] Punkte vollständig  
- [ ] Noten / Szenario  
- [ ] Sicherung  
- [ ] Export  

### 15.3 Portfolio / StA-Kriterien

- [ ] HISinOne (+ manuell Personen falls nötig)  
- [ ] Teilleistungen / Kriterien / Gruppen / Dozenten im Bewertungsaufbau  
- [ ] Matrix vollständig **oder** No-Show markiert  
- [ ] Notenübersicht und Szenario (falls Punkte/Prozent)  
- [ ] Sicherung  
- [ ] Dokumente: Notenliste, HIS-Excel je Studiengang, ggf. Notenspiegel  

### 15.4 StA manuell

- [ ] HISinOne  
- [ ] Note je Person  
- [ ] Sicherung  
- [ ] Export  

---

## 16. Häufige Fragen und Fehlerbehebung

**Workflow „Teilnoten“ bleibt offen, obwohl fast alle fertig sind.**  
Eine Person ohne Note und ohne No-Show-Markierung reicht. → Nicht angetreten markieren oder bewerten.

**Dokumente gesperrt, obwohl Noten da sind und eine No-Show markiert ist.**  
1) JSON-Sicherung aktuell? 2) Andere Personen noch unvollständig? 3) HIS-Originalvorlage vorhanden?

**PDF zeigt 50 von 100 Punkten, obwohl max. 66 Kriterienpunkte.**  
Ab Version 0.4.49: bei reinen Punkte-Kriterien Anzeige und PDF-Header in echten Punkten. Hard-Reload der App prüfen.

**Notenliste zeigt „75 Punkte“ statt Rohsumme.**  
Siehe oben – echte Rohpunkte bei Punkte-Kriterien; sonst Erfüllungsskala 0–100.

**Szenario 40 % / 50 % / 60 % ändert die Noten nicht.**  
Nur bei Punkte/Prozent-TLs im Kriterienmodus. Reine Note-TLs sind linear und szenario-unabhängig.

**HISinOne-Export: nur eine Datei erwartet, aber mehrere Buttons.**  
Pro importierter HIS-Datei ein Export – jeweils in HISinOne hochladen.

**Download in Teams klappt nicht.**  
Dateidialog / Banner; besser im normalen Browser.

**Daten nach Browserwechsel weg.**  
JSON-Sicherung importieren.

**Schrift in der Matrix/Notenliste zu klein.**  
Header → Schriftgröße „Groß“ oder „Sehr groß“.

---

## 17. Glossar

| Begriff | Bedeutung |
|---------|-----------|
| **HISinOne** | Campus-Management; Noteneintrag über Excel-Vorlage |
| **Teilnehmerliste** | Alle angemeldeten Personen: HISinOne-Dateien und manuelle Teilnehmerliste |
| **Manuelle Teilnehmerliste** | In ExamGrade erfasste Teilnehmer ohne HISinOne-Datei |
| **Orphan** | Antritt/Punkte-Matrikel ohne Treffer in HISinOne |
| **Teilleistung (TL)** | Bestandteil einer Portfolioprüfung |
| **Teilkriterium** | Einzelkriterium innerhalb einer TL oder StA |
| **Erfüllung** | Gewichteter Anteil der erreichten an den erreichbaren Kriterienwerten (0–100 %) |
| **Notenmittel** | Ungerundeter gewichteter Durchschnitt von Noten; wird nach RaPO auf eine Notenstufe gebracht |
| **Ausgleich** | Nicht bestandene Teilleistung durch andere TLs ausgleichbar (je Prüfung einstellbar) |
| **Notenszenario** | Bestehensgrenze und Schwellen für den Notenschlüssel |
| **No-Show / nicht angetreten** | Angemeldet, aber nicht bewertet; leere Note im Export |
| **Override** | Manuell gesetzte Note statt berechneter Note |
| **JSON-Sicherung** | Vollständiger lokaler Projektstand zum Download |
| **Grenzfall** | Knapp vor der nächsten Notenstufe |

---

## 18. Verantwortungsvoller Umgang

- Prüfungsdaten sind personenbezogen: Gerät sperren, Exporte wie Notenlisten behandeln.  
- Keine ungeschützten Screenshots in Messenger-Gruppen.  
- Vor dem Upload: Stichproben (Punkte, Teilnoten, No-Shows, Studiengänge).  
- Die App speichert **nicht** in einer App-Cloud; trotzdem JSON-Backups extern ablegen.

---

## Siehe auch

| Dokument | Inhalt |
|----------|--------|
| [README.md](../README.md) | Projektüberblick, Schnellstart |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Vercel, Passwort, Teams |
| [ARCHITEKTUR.md](ARCHITEKTUR.md) | Technik (für Entwickler) |
| [SECURITY.md](../SECURITY.md) | Sicherheit und Betrieb |

---

*ExamGrade · OTH Regensburg · Dokumentation Stand App v0.4.53*
