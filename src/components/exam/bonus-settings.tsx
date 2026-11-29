"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { BonusConfig, ExamProject } from "@/lib/types";
import {
  BONUS_MODE_LABELS,
  getBonusConfig,
  supportsBonusPoints,
} from "@/lib/grades/bonus";
import { cn } from "@/lib/utils";

const HINTS: Record<BonusConfig["mode"], string> = {
  off: "Keine Bonusregelung in diesem Modul.",
  grade: "Bestandene Note wird um eine Notenstufe verbessert (z. B. 2,3 → 2,0).",
  points: "Bonuspunkte werden vor der Notenfindung addiert (bis zum Maximum).",
};

/** Bonus-Einstellung je Prüfung (Standard: aus) */
export function BonusSettings({
  project,
  setProject,
  embedded = false,
}: {
  project: ExamProject;
  setProject: (updater: (prev: ExamProject) => ExamProject) => void;
  /** Im Bewertungsaufbau ohne eigene Karte */
  embedded?: boolean;
}) {
  const cfg = getBonusConfig(project);
  const pointsOk = supportsBonusPoints(project);
  const setCfg = (next: BonusConfig) =>
    setProject((prev) => ({ ...prev, bonus: next }));
  const body = <BonusBody cfg={cfg} pointsOk={pointsOk} setCfg={setCfg} />;
  if (embedded) {
    return (
      <div className="space-y-3">
        <div>
          <p className="text-sm font-medium">Bonus</p>
          <p className="text-xs text-muted-foreground">
            Gilt nur für bestandene Prüfungen; 5,0 bleibt 5,0. Wer Bonus bekommt, wird in der
            Notenübersicht, per Bonusliste (Import) oder in der Punktevorlage erfasst.
          </p>
        </div>
        {body}
      </div>
    );
  }

  return (
    <Card className="surface-panel">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Bonus</CardTitle>
        <CardDescription>
          Gilt nur für bestandene Prüfungen; 5,0 bleibt 5,0. Manuell
          überschriebene Noten erhalten keinen Bonus. Wer Bonus bekommt, wird in
          der Notenübersicht, per Bonusliste (Import) oder in der Punktevorlage
          erfasst.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {body}
      </CardContent>
    </Card>
  );
}

function BonusBody({
  cfg,
  pointsOk,
  setCfg,
}: {
  cfg: BonusConfig;
  pointsOk: boolean;
  setCfg: (next: BonusConfig) => void;
}) {
  return (
      <>
        <div role="radiogroup" aria-label="Bonus" className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(BONUS_MODE_LABELS) as BonusConfig["mode"][]).map((m) => {
            const disabled = m === "points" && !pointsOk;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={cfg.mode === m}
                disabled={disabled}
                title={disabled ? "Bonuspunkte nur bei Prüfungen mit Punkten" : undefined}
                onClick={() => setCfg({ ...cfg, mode: m })}
                className={cn(
                  "rounded-lg border-2 px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50",
                  cfg.mode === m ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                )}
              >
                <span className="block text-sm font-medium">{BONUS_MODE_LABELS[m]}</span>
                <span className="block text-xs text-muted-foreground">{HINTS[m]}</span>
              </button>
            );
          })}
        </div>
        {cfg.mode === "points" && (
          <div className="grid max-w-xs gap-1">
            <Label htmlFor="bonus-max" className="text-xs">
              Höchstens Bonuspunkte je Person (leer = ohne Grenze)
            </Label>
            <Input
              id="bonus-max"
              inputMode="decimal"
              defaultValue={cfg.maxPoints != null ? String(cfg.maxPoints).replace(".", ",") : ""}
              key={`bonus-max-${cfg.maxPoints ?? "x"}`}
              onBlur={(e) => {
                const raw = e.target.value.trim().replace(",", ".");
                const n = raw === "" ? undefined : Number(raw);
                setCfg({ ...cfg, maxPoints: n != null && Number.isFinite(n) && n > 0 ? n : undefined });
              }}
            />
          </div>
        )}
      </>
  );
}
