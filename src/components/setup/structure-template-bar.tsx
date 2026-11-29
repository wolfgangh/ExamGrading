"use client";

import { useRef, useState } from "react";
import { Copy, Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExamProject } from "@/lib/types";
import { listExams } from "@/lib/storage";
import { downloadJson } from "@/lib/download";
import {
  type StructureTemplate,
  applyStructureTemplate,
  extractStructureTemplate,
  parseStructureTemplate,
  planStructureTemplate,
  structureTemplateFilename,
  templateSummary,
} from "@/lib/grades/structure-template";
import { AssessmentChangeDialog } from "@/components/setup/assessment-change-dialog";

/** Struktur aus anderer Prüfung übernehmen, Vorlage als .json exportieren / importieren */
export function StructureTemplateBar({
  project,
  setProject,
}: {
  project: ExamProject;
  setProject: (updater: ExamProject | ((prev: ExamProject) => ExamProject)) => void;
}) {
  const [others, setOthers] = useState<ExamProject[] | null>(null);
  const [pickId, setPickId] = useState("");
  const [pending, setPending] = useState<StructureTemplate | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const offer = (t: StructureTemplate) => {
    setErr(null);
    const plan = planStructureTemplate(project, t);
    if (!plan.needsConfirmation) {
      setProject((prev) => applyStructureTemplate(prev, t));
      setMsg(`Struktur „${t.name}“ übernommen.`);
      setOthers(null);
      return;
    }
    setPending(t);
  };

  const openOthers = async () => {
    setMsg(null);
    setErr(null);
    const all = await listExams();
    setOthers(all.filter((p) => p.id !== project.id));
    setPickId("");
  };

  const exportTemplate = async () => {
    setErr(null);
    const t = extractStructureTemplate(project);
    const res = await downloadJson(structureTemplateFilename(t), JSON.stringify(t, null, 2));
    if (res.method === "failed") setErr(res.error || "Download fehlgeschlagen.");
    else setMsg("Vorlage heruntergeladen.");
  };

  const importFile = async (file: File) => {
    setMsg(null);
    try {
      offer(parseStructureTemplate(await file.text()));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Vorlage konnte nicht gelesen werden.");
    }
  };

  const picked = others?.find((p) => p.id === pickId);

  return (
    <div className="space-y-2 rounded-lg border border-dashed p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm font-medium">Struktur übernehmen</span>
        <Button type="button" size="sm" variant="outline" onClick={openOthers}>
          <Copy className="size-4" />
          Aus anderer Prüfung
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
          <Upload className="size-4" />
          Vorlage importieren
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={exportTemplate}>
          <Download className="size-4" />
          Als Vorlage exportieren
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void importFile(f);
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Übernimmt Prüfungsform, Bewertungsart, Teilleistungen, Kriterien, Aufgaben, Gewichte und
        Notenschlüssel – ohne Personen und Werte. Die Vorlage (.json) können auch Kollegen nutzen.
      </p>

      {others && (
        <div className="flex flex-wrap items-end gap-2 rounded-md bg-muted/30 p-2">
          {others.length === 0 ? (
            <p className="text-sm text-muted-foreground">Keine weitere Prüfung in diesem Browser.</p>
          ) : (
            <>
              <label className="grid min-w-[16rem] flex-1 gap-1 text-xs">
                Prüfung
                <select
                  className="h-8 rounded-md border bg-background px-2 text-sm"
                  value={pickId}
                  onChange={(e) => setPickId(e.target.value)}
                >
                  <option value="">Bitte wählen …</option>
                  {others.map((p) => (
                    <option key={p.id} value={p.id}>
                      {[p.name, p.semester].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="button" size="sm" disabled={!picked} onClick={() => picked && offer(extractStructureTemplate(picked))}>
                Übernehmen
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOthers(null)}>
                Schließen
              </Button>
              {picked && (
                <p className="w-full text-xs text-muted-foreground">{templateSummary(extractStructureTemplate(picked))}</p>
              )}
            </>
          )}
        </div>
      )}
      {msg && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-300">{msg}</p>}
      {err && <p role="alert" className="text-xs text-destructive">{err}</p>}

      <AssessmentChangeDialog
        open={pending != null}
        title="Struktur übernehmen"
        confirmLabel="Struktur übernehmen"
        plan={pending ? planStructureTemplate(project, pending) : null}
        project={project}
        setProject={setProject}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return;
          const t = pending;
          setProject((prev) => applyStructureTemplate(prev, t));
          setMsg(`Struktur „${t.name}“ übernommen.`);
          setPending(null);
          setOthers(null);
        }}
      />
    </div>
  );
}
