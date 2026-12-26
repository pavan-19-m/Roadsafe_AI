import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ConfirmDialog, ErrorAlert, StatusBadge } from "./UiPrimitives";

interface DamageVersion {
  id: string;
  name?: string;
  version: number;
  status: string;
  created_at?: string;
  training_job_id?: string | null;
  dataset_filename?: string | null;
  checkpoint_exists?: boolean;
  provenance_note?: string;
  metrics: { macro_f1?: number; accuracy?: number; test_samples?: number; scope?: string };
}

interface TrainingJobItem {
  id: string;
  model_type: string;
  status: string;
  progress: number;
  created_at?: string;
  completed_at?: string | null;
  error_message?: string | null;
  configuration?: {
    filename?: string;
    epochs?: number;
    origin?: string;
    counts?: Record<string, Record<string, number>>;
  };
}

interface DamageItem {
  filename: string;
  status: string;
  warning?: string;
  scene?: string;
  predicted_class?: string;
  probabilities?: Record<string, number>;
  overlay_png_base64?: string;
  original_png_base64?: string;
  heatmap_png_base64?: string;
  explanation?: string;
  model_version: number;
  objects?: { detections?: Array<{ label: string }> };
}

function formatStamp(iso?: string | null) {
  if (!iso) return "N/A";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function DamageSeverity() {
  const { user } = useAuth();
  const client = useQueryClient();
  const [archives, setArchives] = useState<File[]>([]);
  const [batchSize, setBatchSize] = useState("16");
  const [rate, setRate] = useState("0.0001");
  const [patience, setPatience] = useState("5");
  const [fineTune, setFineTune] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [upload, setUpload] = useState<{ job_id: string; counts: Record<string, Record<string, number>> }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [epochs, setEpochs] = useState("");
  const [pendingActivate, setPendingActivate] = useState<DamageVersion | null>(null);
  const [result, setResult] = useState<{ total: number; estimated: number; items: DamageItem[] }>();

  const { data: versions } = useQuery({
    queryKey: ["damage-models"],
    queryFn: () => apiRequest<DamageVersion[]>("/images/severity/models"),
    refetchInterval: 5000,
  });
  const { data: jobs } = useQuery({
    queryKey: ["damage-jobs"],
    queryFn: () => apiRequest<TrainingJobItem[]>("/training"),
    enabled: user?.role === "ADMIN",
    refetchInterval: 3000,
  });
  const active = versions?.find((item) => item.status === "ACTIVE");
  const damageJobs = jobs?.filter((job) => job.model_type === "vehicle_damage_resnet18") || [];

  async function perform(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await client.invalidateQueries({ queryKey: ["damage-models"] });
      await client.invalidateQueries({ queryKey: ["damage-jobs"] });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rs-card space-y-5 p-5" aria-label="Vehicle Damage Analysis and Model Lifecycle">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#243A4E] pb-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
            Workflow C · Vehicle-Damage Analysis
          </div>
          <h2 className="mt-0.5 text-lg font-semibold text-[#F2F4F5]">Vehicle Damage Severity (ResNet18)</h2>
          <p className="mt-1 text-xs text-[#9FB0BF]">
            Classifies visible vehicle damage as Minor, Moderate, or Severe with Grad-CAM attribution. A photograph cannot establish injury severity.
          </p>
        </div>
        <div role="status" className="rounded-lg border border-[#243A4E] bg-[#0D151D] px-3 py-1.5 text-xs">
          {active ? (
            <span className="text-emerald-300">Active: v{active.version}</span>
          ) : versions?.length ? (
            <span className="text-amber-300">No active version (select evaluated model below)</span>
          ) : (
            <span className="text-[#9FB0BF]">Severity model not trained</span>
          )}
        </div>
      </div>

      {error && <ErrorAlert message={error} />}

      {user?.role !== "VIEWER" && (
        <form
          className="flex flex-wrap items-center gap-3 rounded-lg border border-[#243A4E]/80 bg-[#0D151D]/60 p-3.5"
          onSubmit={(event) => {
            event.preventDefault();
            void perform(async () => {
              const body = new FormData();
              files.forEach((file) => body.append("files", file));
              setResult(await apiRequest("/images/severity/predict", { method: "POST", body }));
            });
          }}
        >
          <label className="text-xs text-[#A7B1BA]">
            Unseen vehicle images (1–10)
            <input
              type="file"
              disabled={!active}
              multiple
              accept=".jpeg,.jpg,.png,.webp"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className="ml-2 text-xs text-[#F2F4F5] file:mr-2 file:rounded file:border-0 file:bg-[#1B2D3D] file:px-2.5 file:py-1 file:text-xs file:text-[#F2F4F5] disabled:opacity-50"
            />
          </label>
          <button
            className="rs-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50"
            disabled={!active || busy || !files.length || files.length > 10}
          >
            Estimate Damage
          </button>
          {!active && (
            <span className="text-[11px] text-amber-300">
              Activate an evaluated vehicle-damage model version below before running inference.
            </span>
          )}
        </form>
      )}

      {result && (
        <div className="space-y-3 rounded-lg border border-[#243A4E] bg-[#0D151D]/40 p-3">
          <p className="text-xs font-medium text-[#F2F4F5]">
            {result.estimated} estimates from {result.total} images
          </p>
          {result.items.map((item, index) => (
            <details key={index} className="rounded-lg border border-[#243A4E] bg-[#14222E] p-3 text-xs">
              <summary className="cursor-pointer font-medium text-[#F2F4F5]">
                {item.filename} · {item.predicted_class || item.status} · v{item.model_version}
              </summary>
              <div className="mt-2 space-y-2 text-[#A7B1BA]">
                {item.scene && <p>Scene classifier: {item.scene}</p>}
                {item.objects?.detections?.length ? (
                  <p>Objects: {item.objects.detections.map(({ label }) => label).join(", ")}</p>
                ) : null}
                {item.warning && <p className="text-amber-300">{item.warning}</p>}
                {item.probabilities && (
                  <p className="font-mono text-[#F2F4F5]">
                    {Object.entries(item.probabilities)
                      .map(([label, value]) => `${label} ${(value * 100).toFixed(1)}%`)
                      .join(" · ")}
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-3">
                  {item.original_png_base64 && <img className="max-h-64 rounded border border-[#243A4E]" alt="Submitted image" src={`data:image/png;base64,${item.original_png_base64}`} />}
                  {item.heatmap_png_base64 && <img className="max-h-64 rounded border border-[#243A4E]" alt="Vehicle damage Grad-CAM heatmap" src={`data:image/png;base64,${item.heatmap_png_base64}`} />}
                  {item.overlay_png_base64 && <img className="max-h-64 rounded border border-[#243A4E]" alt="Vehicle damage Grad-CAM overlay" src={`data:image/png;base64,${item.overlay_png_base64}`} />}
                </div>
                {item.explanation && <p>{item.explanation}</p>}
              </div>
            </details>
          ))}
        </div>
      )}

      {user?.role === "ADMIN" && (
        <div className="space-y-4 border-t border-[#243A4E] pt-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
              Workflow D · Image Dataset Validation &amp; Training
            </div>
            <p className="mt-0.5 text-xs text-[#9FB0BF]">
              Validate a labelled ZIP archive (Minor/Moderate/Severe) and review persisted training jobs before activating any checkpoint.
            </p>
          </div>

          <form
            className="flex flex-wrap items-center gap-3 rounded-lg border border-[#243A4E]/70 bg-[#0D151D]/50 p-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (archives.length) {
                void perform(async () => {
                  const body = new FormData();
                  archives.forEach((archive) => body.append("files", archive));
                  setUpload(await apiRequest("/images/severity/upload", { method: "POST", body }));
                });
              }
            }}
          >
            <label className="text-xs text-[#A7B1BA]">
              Labelled ZIP
              <input
                type="file"
                accept=".zip"
                multiple
                onChange={(e) => setArchives(Array.from(e.target.files || []))}
                className="ml-2 text-xs text-[#F2F4F5] file:mr-2 file:rounded file:border-0 file:bg-[#1B2D3D] file:px-2.5 file:py-1 file:text-xs file:text-[#F2F4F5]"
              />
            </label>
            <button className="rs-btn-secondary px-3 py-1.5 text-xs disabled:opacity-50" disabled={!archives.length || busy}>
              Validate ZIP
            </button>
          </form>

          {upload && (
            <p className="text-xs text-emerald-300">
              Validated ·{" "}
              {Object.entries(upload.counts)
                .map(([split, counts]) =>
                  `${split} (${Object.entries(counts)
                    .map(([label, count]) => `${label} ${count}`)
                    .join(", ")})`
                )
                .join(" · ")}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#9FB0BF]">
            <label>
              Epochs
              <input className="rs-input ml-1.5 w-16" type="number" min={1} max={30} value={epochs} placeholder="Default" onChange={(e) => setEpochs(e.target.value)} />
            </label>
            <label>
              Batch size
              <input className="rs-input ml-1.5 w-16" type="number" min={1} max={32} value={batchSize} onChange={(e) => setBatchSize(e.target.value)} />
            </label>
            <label>
              Learning rate
              <input className="rs-input ml-1.5 w-24" type="number" min={0.000001} max={0.01} step="any" value={rate} onChange={(e) => setRate(e.target.value)} />
            </label>
            <label>
              Patience
              <input className="rs-input ml-1.5 w-16" type="number" min={1} max={15} value={patience} onChange={(e) => setPatience(e.target.value)} />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={fineTune} onChange={(e) => setFineTune(e.target.checked)} />
              Fine-tune final backbone block
            </label>
          </div>

          {damageJobs.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#F2F4F5]">Vehicle Damage Training Jobs</div>
              <div className="space-y-2">
                {damageJobs.map((job) => {
                  const linkedModel = versions?.find((v) => v.training_job_id === job.id);
                  const pct = job.status === "COMPLETED" && job.progress >= 1 ? 100 : Math.min(99, Math.round((job.progress || 0) * 100));
                  return (
                    <div key={job.id} className="rounded-lg border border-[#243A4E] bg-[#0D151D]/70 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-[#F2F4F5]">
                          {linkedModel ? `${linkedModel.name || "Vehicle Damage Severity"} v${linkedModel.version}` : "Vehicle Damage ResNet18 Training"}
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={job.status} />
                          <span className="font-mono text-[11px] text-[#9FB0BF]">
                            {job.status === "COMPLETED" ? `${pct}%` : `${pct}%`}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#9FB0BF]">
                        <span>Dataset: <strong className="text-[#F2F4F5]">{job.configuration?.filename || "Unavailable"}</strong></span>
                        <span>Started: {formatStamp(job.created_at)}</span>
                        {job.completed_at && <span>Completed: {formatStamp(job.completed_at)}</span>}
                        {linkedModel?.metrics?.macro_f1 != null && (
                          <span>
                            Val Macro-F1: <strong className="font-mono text-[#F2F4F5]">{linkedModel.metrics.macro_f1.toFixed(4)}</strong>
                            {linkedModel.metrics.test_samples != null ? ` (${linkedModel.metrics.test_samples} samples)` : ""}
                          </span>
                        )}
                      </div>
                      {job.error_message && <p className="mt-1 text-[11px] text-red-300">{job.error_message}</p>}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <details className="text-[11px] text-[#6E8294]">
                          <summary className="cursor-pointer hover:text-[#9FB0BF]">Job technical details</summary>
                          <div className="mt-1 font-mono">
                            Job ID: {job.id} · Epochs: {job.configuration?.epochs ?? "N/A"} · Origin: {job.configuration?.origin ?? "N/A"}
                          </div>
                        </details>
                        {["DRAFT", "FAILED", "CANCELLED"].includes(job.status) && (
                          <button
                            className="rs-btn-primary px-2.5 py-1 text-xs"
                            disabled={busy}
                            onClick={() =>
                              void perform(async () => {
                                const params = new URLSearchParams({
                                  batch_size: batchSize,
                                  learning_rate: rate,
                                  patience,
                                  fine_tune: String(fineTune),
                                });
                                if (epochs) params.set("epochs", epochs);
                                await apiRequest(`/images/severity/train/${job.id}?${params}`, { method: "POST" });
                              })
                            }
                          >
                            Train Severity Model
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {versions && versions.length > 0 && (
        <div className="space-y-2 border-t border-[#243A4E] pt-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
            Workflow E · Model Evaluation &amp; Activation
          </div>
          <div className="space-y-2">
            {versions.map((version) => {
              const lowSample = (version.metrics.test_samples ?? 0) < 30;
              return (
                <div key={version.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#243A4E] bg-[#0D151D]/60 p-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#F2F4F5]">
                        {version.name || "Vehicle Damage Severity"} v{version.version}
                      </span>
                      <StatusBadge status={version.status} />
                      {version.checkpoint_exists === false && <StatusBadge status="MISSING CHECKPOINT" />}
                    </div>
                    <div className="text-[11px] text-[#9FB0BF]">
                      Dataset: <span className="text-[#F2F4F5]">{version.dataset_filename || "Unknown"}</span>
                      {" · "}Val Accuracy: <span className="font-mono text-[#F2F4F5]">{version.metrics.accuracy != null ? `${(version.metrics.accuracy * 100).toFixed(2)}%` : "N/A"}</span>
                      {" · "}Val Macro-F1: <span className="font-mono text-[#F2F4F5]">{version.metrics.macro_f1 != null ? version.metrics.macro_f1.toFixed(4) : "Unavailable"}</span>
                      {version.metrics.test_samples != null && ` (${version.metrics.test_samples} samples)`}
                    </div>
                    {version.provenance_note && (
                      <div className={`text-[11px] ${lowSample ? "text-amber-300" : "text-[#6E8294]"}`}>
                        {version.provenance_note}
                      </div>
                    )}
                  </div>
                  {user?.role === "ADMIN" && version.status !== "ACTIVE" && (
                    <button
                      type="button"
                      className="rs-btn-secondary px-3 py-1.5 text-xs"
                      disabled={busy || version.checkpoint_exists === false}
                      onClick={() => setPendingActivate(version)}
                    >
                      Activate v{version.version}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingActivate)}
        title={`Activate Vehicle Damage Severity v${pendingActivate?.version ?? ""}?`}
        message={
          pendingActivate
            ? `Dataset: ${pendingActivate.dataset_filename || "Unknown"}. Validation Macro-F1: ${pendingActivate.metrics.macro_f1 ?? "Unavailable"} (${pendingActivate.metrics.test_samples ?? "?"} samples). ${
                (pendingActivate.metrics.test_samples ?? 0) < 30
                  ? "WARNING: This version was trained/evaluated on a tiny fixture dataset and will produce unreliable predictions."
                  : "Activating this version will make it the active vehicle-damage inference model."
              }`
            : ""
        }
        confirmLabel="Confirm Activation"
        onCancel={() => setPendingActivate(null)}
        onConfirm={() => {
          const target = pendingActivate;
          setPendingActivate(null);
          if (!target) return;
          void perform(async () => {
            await apiRequest(`/models/${target.id}/status?status_value=ACTIVE`, { method: "PATCH" });
          });
        }}
      />
    </section>
  );
}
