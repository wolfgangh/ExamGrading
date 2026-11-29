"use client";

import type { CriterionScale } from "@/lib/types";
import { CRITERION_SCALE_LABELS } from "@/lib/grades/sta-criteria";
import { cn } from "@/lib/utils";

const SCALE_HINTS: Record<CriterionScale, string> = {
  points: "z. B. 0–6 je Kriterium; Note über den Notenschlüssel",
  percent: "0–100 % je Kriterium; Note über den Notenschlüssel",
  grade: "1,0–5,0 je Kriterium; gewichtetes Notenmittel",
};

/** Skala (Punkte / Prozent / Note) als Segment-Auswahl */
export function ScalePicker({
  value,
  onChange,
  hint,
  label = "Skala",
}: {
  value: CriterionScale;
  onChange: (s: CriterionScale) => void;
  hint?: string;
  label?: string;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {(Object.keys(CRITERION_SCALE_LABELS) as CriterionScale[]).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={value === s}
            title={SCALE_HINTS[s]}
            onClick={() => value !== s && onChange(s)}
            className={cn(
              "rounded-md border px-2.5 py-1 text-sm",
              value === s ? "border-primary bg-primary/10 font-medium" : "hover:bg-muted"
            )}
          >
            {CRITERION_SCALE_LABELS[s]}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">{hint ?? SCALE_HINTS[value]}</p>
    </div>
  );
}
