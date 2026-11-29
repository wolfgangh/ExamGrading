"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useExamContext } from "@/components/exam/exam-context";
import { PageHeader, StepCard } from "@/components/layout/page-kit";
import { buttonVariants } from "@/components/ui/button";
import { buildSetupSteps, type SetupStepId } from "@/lib/grades/setup-status";
import { FormModeStep } from "@/components/setup/form-mode-step";
import { StructureStep } from "@/components/setup/structure-step";
import { CalculationStep } from "@/components/setup/calculation-step";
import { PeopleStep } from "@/components/setup/people-step";
import { SummaryStep } from "@/components/setup/summary-step";
import { cn } from "@/lib/utils";

/**
 * Bewertungsaufbau: Prüfungsform und Bewertungsart → Struktur →
 * Notenberechnung → Prüfer und Gruppen → Zusammenfassung.
 */
export default function SetupPage() {
  const { id } = useParams<{ id: string }>();
  const { project, setProject, rows } = useExamContext();
  const steps = useMemo(() => (project ? buildSetupSteps(project) : []), [project]);
  const [open, setOpen] = useState<Set<SetupStepId> | null>(null);

  // ?step=… (Deep-Link aus anderen Seiten) beim ersten Laden
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("step") as SetupStepId | null;
    if (fromUrl) {
      setOpen(new Set([fromUrl]));
      requestAnimationFrame(() => document.getElementById(`step-${fromUrl}`)?.scrollIntoView({ block: "start" }));
    }
  }, []);

  if (!project) return null;

  const firstOpen = steps.find((s) => !s.done && s.id !== "zusammenfassung")?.id;
  const openSet = open ?? new Set<SetupStepId>([firstOpen ?? "zusammenfassung"]);
  const toggle = (sid: SetupStepId) =>
    setOpen(() => {
      const next = new Set(openSet);
      if (next.has(sid)) next.delete(sid);
      else next.add(sid);
      return next;
    });


  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <PageHeader
        title="Bewertungsaufbau"
        description="Wie diese Prüfung bewertet wird – vor dem Import und Bewerten festlegen, jederzeit änderbar."
        action={
          <Link href={`/exam/${id}/import`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Weiter zum Import
          </Link>
        }
      />
      {steps.map((s, i) => (
        <StepCard
          key={s.id}
          id={`step-${s.id}`}
          index={i + 1}
          title={s.title}
          status={s.done ? "done" : "open"}
          summary={s.summary}
          open={openSet.has(s.id)}
          onToggle={() => toggle(s.id)}
        >
          {s.id === "form" && <FormModeStep project={project} setProject={setProject} />}
          {s.id === "struktur" && <StructureStep project={project} setProject={setProject} />}
          {s.id === "berechnung" && <CalculationStep project={project} setProject={setProject} examId={id} />}
          {s.id === "personen" && <PeopleStep project={project} setProject={setProject} />}
          {s.id === "zusammenfassung" && <SummaryStep project={project} rows={rows} />}
        </StepCard>
      ))}
    </div>
  );
}
