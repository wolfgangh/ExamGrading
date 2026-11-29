"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useExamContext } from "@/components/exam/exam-context";
import type { MoodlePointsRoundStep } from "@/lib/types";
import { isOnlineStyleExam } from "@/lib/types";
import {
  getMoodlePointsRoundStep,
  MOODLE_ROUND_STEP_OPTIONS,
} from "@/lib/grades/round-half-points";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader, PageTabs, useTabParam } from "@/components/layout/page-kit";
import { ParticipantSourceToggle } from "@/components/exam/participant-source-toggle";
import {
  getParticipantSources,
  toggleParticipantSource,
} from "@/lib/participant-sources";
import { semesterSelectOptions } from "@/lib/semester";
import { ComboboxField } from "@/components/ui/combobox-field";
import { LecturerPicker } from "@/components/exam/lecturer-picker";
import { currentTarget, targetLabel } from "@/lib/grades/assessment-model";
import { cn } from "@/lib/utils";

/** Frühere Reiter → Schritte im Bewertungsaufbau */
const LEGACY_TAB_TO_STEP: Record<string, string> = {
  bewertung: "struktur",
  notenschluessel: "berechnung",
  gruppen: "personen",
};

export default function SettingsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { project, setProject } = useExamContext();

  // Alte Links (?tab=bewertung …) in den Bewertungsaufbau umleiten
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    const step = tab ? LEGACY_TAB_TO_STEP[tab] : undefined;
    if (step) router.replace(`/exam/${id}/setup?step=${step}`);
  }, [id, router]);

  const settingsTabs = useMemo(() => {
    if (!project) return [{ id: "allgemein", label: "Allgemein" }];
    return [
      { id: "allgemein", label: "Allgemein" },
      ...(isOnlineStyleExam(project.examType) ? [{ id: "import", label: "Import" }] : []),
    ];
  }, [project]);
  const [tab, setTab] = useTabParam(settingsTabs);
  if (!project) return null;

  const step = getMoodlePointsRoundStep(project);
  const stepOption = MOODLE_ROUND_STEP_OPTIONS.find((o) => String(o.value) === String(step));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Einstellungen" description="Stammdaten, Teilnehmer-Quelle und Import-Optionen dieser Prüfung." />
      {settingsTabs.length > 1 && <PageTabs tabs={settingsTabs} value={tab} onChange={setTab} />}

      {tab === "allgemein" && (
        <>
          <Card className="surface-panel">
            <CardHeader>
              <CardTitle className="text-base">Prüfungsmetadaten</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="exam-name">Name</Label>
                <Input
                  id="exam-name"
                  value={project.name}
                  onChange={(e) => setProject((prev) => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="exam-number">Prüfungsnummer</Label>
                  <Input
                    id="exam-number"
                    value={project.examNumber}
                    onChange={(e) => setProject((prev) => ({ ...prev, examNumber: e.target.value }))}
                  />
                </div>
                <ComboboxField
                  label="Semester"
                  value={project.semester}
                  onChange={(v) => setProject((prev) => ({ ...prev, semester: v }))}
                  options={semesterSelectOptions()}
                  placeholder={semesterSelectOptions()[0]}
                  clearable
                />
              </div>
              <LecturerPicker
                value={project.lecturers ?? []}
                onChange={(lecturers) => setProject((prev) => ({ ...prev, lecturers }))}
                id="settings-lecturers"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
                <span className="text-sm">
                  <span className="text-muted-foreground">Prüfungsform und Bewertungsart: </span>
                  <span className="font-medium">{targetLabel(currentTarget(project))}</span>
                </span>
                <Link href={`/exam/${id}/setup?step=form`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                  Im Bewertungsaufbau ändern
                </Link>
              </div>
            </CardContent>
          </Card>
          <Card className="surface-panel">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Teilnehmer-Quelle</CardTitle>
              <CardDescription>
                Steuert die Import-Schritte und die Notenmeldung (HISinOne-Excel bzw. Excel-Notenliste).
                Beide aktiv = beides.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ParticipantSourceToggle
                value={getParticipantSources(project)}
                onToggle={(key) => setProject((prev) => toggleParticipantSource(prev, key))}
              />
            </CardContent>
          </Card>
        </>
      )}

      {tab === "import" && isOnlineStyleExam(project.examType) && (
        <Card className="surface-panel">
          <CardHeader>
            <CardTitle className="text-base">Moodle- / THE-Import</CardTitle>
            <CardDescription>
              Optionen für den Punkteimport aus Moodle (THE / elektronische Prüfung). Betrifft künftige
              Importe; manuelle Matrix-Eingaben bleiben unberührt.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-1.5">
              <Label htmlFor="moodle-round-step">Punkterundung beim Import</Label>
              <Select
                value={String(step)}
                onValueChange={(v) => {
                  if (!v) return;
                  const next: MoodlePointsRoundStep = v === "none" ? "none" : v === "0.25" ? 0.25 : 0.5;
                  setProject((prev) => ({
                    ...prev,
                    moodlePointsRoundStep: next,
                    // Legacy-Flag synchron halten
                    roundMoodlePointsToHalf: next !== "none",
                  }));
                }}
              >
                <SelectTrigger id="moodle-round-step" className="w-full max-w-md">
                  <SelectValue>{stepOption?.label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {MOODLE_ROUND_STEP_OPTIONS.map((o) => (
                    <SelectItem key={String(o.value)} value={String(o.value)}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Beispiel: </span>
                {stepOption?.example}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
