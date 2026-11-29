"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AssessmentCriterion, CriterionScale } from "@/lib/types";
import { cn } from "@/lib/utils";

function pctOf(w: number, total: number): string {
  if (!(total > 0) || !(w > 0)) return "–";
  return `${String(Math.round((w / total) * 1000) / 10).replace(".", ",")} %`;
}

/**
 * Kompakte Kriterientabelle: Name, Kürzel, Gewicht (mit Anteil), Max (bei
 * Punkten). Die Beschreibung (Tooltip in der Bewertung) klappt je Zeile auf.
 */
export function CriteriaTable({
  criteria,
  scale,
  onChange,
}: {
  criteria: AssessmentCriterion[];
  scale: CriterionScale;
  onChange: (next: AssessmentCriterion[]) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const total = criteria.reduce((s, c) => s + (c.weight > 0 ? c.weight : 0), 0);
  const patch = (id: string, p: Partial<AssessmentCriterion>) =>
    onChange(criteria.map((c) => (c.id === id ? { ...c, ...p } : c)));

  if (criteria.length === 0) {
    return <p className="text-sm text-amber-800 dark:text-amber-200">Noch keine Kriterien – bitte hinzufügen.</p>;
  }
  const points = scale === "points";
  const cols = points
    ? "grid-cols-[1.25rem_minmax(8rem,1fr)_5rem_4.5rem_3.5rem_4rem_2rem]"
    : "grid-cols-[1.25rem_minmax(8rem,1fr)_5rem_4.5rem_3.5rem_2rem]";

  return (
    <div className="overflow-x-auto rounded-lg border">
      <div className="min-w-[30rem]">
        <div className={cn("grid items-center gap-2 border-b bg-muted/40 px-2 py-1.5 text-xs font-medium text-muted-foreground", cols)}>
          <span />
          <span>Kriterium</span>
          <span>Kürzel</span>
          <span>Gewicht</span>
          <span className="text-right">Anteil</span>
          {points && <span>Max.</span>}
          <span />
        </div>
        {criteria.map((c) => {
          const open = openId === c.id;
          return (
            <div key={c.id} className="border-b last:border-b-0">
              <div className={cn("grid items-center gap-2 px-2 py-1", cols)}>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground"
                  aria-label={open ? "Beschreibung zuklappen" : "Beschreibung aufklappen"}
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : c.id)}
                  title={c.description ? "Beschreibung vorhanden" : "Beschreibung ergänzen"}
                >
                  {open ? <ChevronDown className="size-4" /> : <ChevronRight className={cn("size-4", c.description && "text-primary")} />}
                </button>
                <Input className="h-8" value={c.name} aria-label="Kriterium" onChange={(e) => patch(c.id, { name: e.target.value })} />
                <Input className="h-8" value={c.code} aria-label="Kürzel" onChange={(e) => patch(c.id, { code: e.target.value })} />
                <Input
                  className="h-8"
                  type="number"
                  step="0.5"
                  min={0}
                  value={c.weight}
                  aria-label="Gewicht"
                  onChange={(e) => patch(c.id, { weight: Number(e.target.value) || 0 })}
                />
                <span className="text-right text-xs tabular-nums text-muted-foreground">{pctOf(c.weight, total)}</span>
                {points && (
                  <Input
                    className="h-8"
                    type="number"
                    min={0}
                    value={c.maxPoints ?? ""}
                    aria-label="Maximalpunkte"
                    onChange={(e) => patch(c.id, { maxPoints: Number(e.target.value) || 0 })}
                  />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Kriterium ${c.name} entfernen`}
                  onClick={() => onChange(criteria.filter((x) => x.id !== c.id))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              {open && (
                <div className="px-2 pb-2 pl-9">
                  <Textarea
                    value={c.description ?? ""}
                    placeholder="Erläuterung des Kriteriums (erscheint als Tooltip in der Bewertung) …"
                    rows={2}
                    className="min-h-[3rem] resize-y text-sm"
                    onChange={(e) => patch(c.id, { description: e.target.value || undefined })}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
