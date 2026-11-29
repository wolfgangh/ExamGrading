# ExamGrade – Notenbildung

Begriffe, mit denen ExamGrade aus Bewertungen eine Prüfungsnote bildet (Klausur, THE/elektrP, Studienarbeit, Portfolio), nach RaPO Bayern und APO der OTH Regensburg.

## Language

### Teilnehmer

**Teilnehmerliste**:
Alle zu einer Prüfung angemeldeten Personen, gebildet aus den HISinOne-Dateien und der manuellen Teilnehmerliste.
_Avoid_: Masterliste, HIS-Liste, Teilnehmende

**HISinOne-Datei**:
Aus HISinOne exportierte Noteneintrags-Vorlage eines Studiengangs; Quelle und Ziel des formatgetreuen Notenexports.
_Avoid_: HIS-Quelle, QIS-Liste

**Manuelle Teilnehmerliste**:
In ExamGrade erfasste Teilnehmer ohne HISinOne-Datei; Notenmeldung über die Excel-Notenliste.
_Avoid_: Extras, manuelle Personen

### Bewertung

**Prüfungsform**:
Art der Prüfung laut Modulbeschreibung: elektrP, THE, Klausur, Studienarbeit (StA), Portfolio oder Sonstige.
_Avoid_: Typ, Prüfungstyp

**Bewertungsart**:
Wie innerhalb einer Prüfungsform bewertet wird, z. B. Portfolio mit direkter Teilnote oder über Kriterien, Klausur nach Gesamtpunkten, je Aufgabe oder je Teilaufgabe, StA über Kriterien oder mit manueller Note.
_Avoid_: Bewertungsmodus, Erfassungsart

**Skala**:
Einheit, in der ein Kriterium oder eine Teilleistung bewertet wird: Punkte, Prozent oder Note.
_Avoid_: Bewertungsart (für Punkte/Prozent/Note)

**Bewertungsaufbau**:
Festlegung von Prüfungsform, Bewertungsart, Struktur und Notenberechnung einer Prüfung, vor dem Bewerten.
_Avoid_: Bewertungseinstellungen

**Archivierte Bewertungswerte**:
Bei einem Wechsel der Bewertungsart oder Prüfungsform nicht übertragbare Werte, die aufbewahrt und wiederherstellbar bleiben.
_Avoid_: Papierkorb, Backup

**Aufgabe**:
Bewertete Einheit einer Klausur (A1, A2, …) mit Maximalpunkten; ihre Punkte ergeben sich direkt oder aus ihren Teilaufgaben.
_Avoid_: Frage, Item

**Teilaufgabe**:
Unterteilung einer Aufgabe (1a, 1b, …) mit eigenen Maximalpunkten.
_Avoid_: Unterfrage

**Teilgebiet**:
Optionale Gruppierung von Aufgaben einer Klausur (z. B. Finanzierung / Investition) mit berechneter Punktesumme.
_Avoid_: Teilleistung (die gibt es nur im Portfolio)

**Notenbonus**:
Verbesserung einer bestandenen Note um genau eine Notenstufe aufgrund semesterbegleitender Leistungen.
_Avoid_: Notenaufwertung

**Bonuspunkte**:
Zusätzliche Punkte, die vor der Notenfindung zu den Prüfungspunkten addiert werden, nur bei bestandener Prüfung.
_Avoid_: Zusatzpunkte

**Teilleistung (TL)**:
Gewichteter Bestandteil einer Portfolioprüfung mit eigener Teilnote.
_Avoid_: Komponente, Teilprüfung

**Kriterium**:
Einzeln bewerteter Aspekt einer Studienarbeit oder Teilleistung mit Gewicht und genau einer Skala (Punkte, Prozent oder Note).
_Avoid_: Teilkriterium, Merkmal

**Erfüllung**:
Gewichteter Anteil der erreichten an den erreichbaren Kriterienwerten, 0–100 %.
_Avoid_: Unit, Fulfillment, Erfüllungsgrad

### Dokumente

**Briefkopf**:
Austauschbarer Kopf aller Dokumente (Hochschulzeile, Name, Fachzeile, Farbe, Logo), je Browser gespeichert und als Datei weitergebbar.
_Avoid_: Header, Letterhead, Kopfzeile

**Notenspiegel**:
Veröffentlichbare, personenfreie Auswertung einer Prüfung mit Notenverteilung und Lagemaßen; als HTML, PDF, Excel oder Quarto-Paket.
_Avoid_: Notenstatistik, Klausurspiegel

### Noten

**Notenstufe**:
Zulässiger Notenwert 1,0 · 1,3 · 1,7 · 2,0 · 2,3 · 2,7 · 3,0 · 3,3 · 3,7 · 4,0 · 5,0.
_Avoid_: Notengrad, Note (für Zwischenwerte)

**Teilnote**:
Notenstufe einer Teilleistung; bei mehreren Korrektoren deren Notenmittel, auf eine Notenstufe gebracht.
_Avoid_: TL-Note, Komponentennote

**Notenmittel**:
Ungerundeter gewichteter Durchschnitt mehrerer Noten (Teilnoten, Note-Kriterien oder Korrektorennoten). Es wird auf eine Notenstufe gebracht, indem nach der ersten Dezimalstelle abgeschnitten wird; über 4,0 ergibt 5,0, sonst die nächste Notenstufe (bei Gleichstand die bessere).
_Avoid_: Rohmittel, Rohnote, Durchschnittsnote

**Gesamtnote (Portfolio)**:
Das gewichtete Notenmittel der Teilnoten, auf eine Notenstufe gebracht.
_Avoid_: Endnote, Portfolionote

**Ausgleich**:
Eine nicht bestandene Teilnote (5,0) kann durch andere Teilleistungen ausgeglichen werden; je Prüfung einstellbar.
_Avoid_: Kompensation

**Notenszenario**:
Bestehensgrenze mit daraus abgeleitetem Notenschlüssel, der Punkte oder Erfüllung auf Notenstufen abbildet.
_Avoid_: Schema, Szenario-Schlüssel

**Grenzfall**:
Bewertung, die knapp unter der nächstbesseren Notenstufe liegt, gemessen in derselben Größe, aus der die Note entsteht.
_Avoid_: Borderline, Wackelkandidat
