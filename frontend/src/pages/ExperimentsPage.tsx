import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../lib/api";
import { useAuth } from "../lib/auth";
import { AiActivityOrb } from "../components/AiActivityOrb";
import { ErrorAlert, LoadingSkeleton, NoticeAlert, PageHeader, StatusBadge } from "../components/UiPrimitives";

interface TrainingJob {
  id: string;
  model_type: string;
  status: string;
  progress: number;
  created_at: string;
  completed_at?: string | null;
  configuration: Record<string, unknown>;
  error_message?: string;
  logs: string[];
}

interface BatchExp {
  id: string;
  name: string;
  dataset_source: string;
  total_processed: number;
  total_selected: number;
  metrics: { accuracy?: number; macro_f1?: number };
  created_at: string;
}

interface TabularModelOption {
  id: string;
  name: string;
  model_type: string;
  version: number;
  status: string;
}

interface MappingDiagnostics {
  job_id: string;
  status: string;
  error_message?: string | null;
  model_id: string;
  model_name: string;
  model_version: number;
  required_features: Array<{ name: string; type: string; required: boolean }>;
  csv_columns: string[];
  current_mapping: {
    aliases: Record<string, string>;
    categories: Record<string, Record<string, string>>;
    scales: Record<string, number>;
    target?: string | null;
    labels: Record<string, string>;
    confirmed_injury_semantics: boolean;
  };
  matched_features: string[];
  unmatched_features: string[];
  coverage_ratio: number;
  coverage_ok: boolean;
  suggested_aliases: Record<string, string>;
}

export function ExperimentsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [notice, setNotice] = useState("");
  const [err, setErr] = useState("");
  const [recoverJobId, setRecoverJobId] = useState<string | null>(null);
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const [aliases, setAliases] = useState<Record<string, string>>({});
  const [resuming, setResuming] = useState(false);

  const { data: jobs, isLoading: jobsLoading } = useQuery({
    queryKey: ["exp-training-jobs"],
    queryFn: () => apiRequest<TrainingJob[]>("/training"),
    refetchInterval: 3000,
  });

  const { data: batches, isLoading: batchLoading } = useQuery({
    queryKey: ["exp-image-batches"],
    queryFn: () => apiRequest<BatchExp[]>("/images/experiments"),
  });

  const { data: models } = useQuery({
    queryKey: ["exp-tabular-models"],
    queryFn: () => apiRequest<TabularModelOption[]>("/models"),
    enabled: Boolean(recoverJobId),
  });

  const { data: diag, isLoading: diagLoading, error: diagError } = useQuery({
    queryKey: ["batch-mapping-diag", recoverJobId, selectedModelId],
    queryFn: async () => {
      const qs = selectedModelId ? `?model_id=${encodeURIComponent(selectedModelId)}` : "";
      const res = await apiRequest<MappingDiagnostics>(`/predictions/batch-jobs/${recoverJobId}/mapping-diagnostics${qs}`);
      setAliases(res.current_mapping?.aliases || {});
      return res;
    },
    enabled: Boolean(recoverJobId),
  });

  const tabularModels = (models || []).filter((m) =>
    ["haka", "standalone_kan", "gradient_boosting", "logistic_regression"].includes(m.model_type)
  );

  const activeJob = (jobs || []).find((j) => ["QUEUED", "RUNNING"].includes(j.status));

  const computedMatched = diag
    ? diag.required_features
        .map((f) => f.name)
        .filter((feat) => diag.csv_columns.includes(feat) || Object.values(aliases).includes(feat))
    : [];
  const computedUnmatched = diag
    ? diag.required_features.map((f) => f.name).filter((feat) => !computedMatched.includes(feat))
    : [];
  const computedTotal = diag ? diag.required_features.length : 0;
  const computedRatio = computedTotal > 0 ? computedMatched.length / computedTotal : 1;
  const canResumeNow = computedTotal === 0 || computedRatio >= 0.5;

  const openRecovery = (jobId: string) => {
    setErr("");
    setNotice("");
    setSelectedModelId("");
    setAliases({});
    setRecoverJobId((prev) => (prev === jobId ? null : jobId));
  };

  const applySuggested = () => {
    if (!diag) return;
    setAliases((prev) => ({ ...prev, ...diag.suggested_aliases }));
  };

  const handleResume = async () => {
    if (!recoverJobId || !diag) return;
    setErr("");
    setNotice("");
    setResuming(true);
    try {
      await apiRequest(`/predictions/batch-jobs/${recoverJobId}/resume`, {
        method: "POST",
        body: JSON.stringify({
          model_id: selectedModelId || diag.model_id,
          mapping: {
            ...diag.current_mapping,
            aliases,
          },
        }),
      });
      setNotice(`Batch SHAP job ${recoverJobId.slice(0, 8)} resumed with updated feature mapping.`);
      setRecoverJobId(null);
      await qc.invalidateQueries({ queryKey: ["exp-training-jobs"] });
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Resume failed");
    } finally {
      setResuming(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Experiment History"
        subtitle="Training runs, unseen CSV jobs and image Grad-CAM experiments."
      />

      {err && <ErrorAlert message={err} />}
      {notice && <NoticeAlert message={notice} />}
      {activeJob && (
        <AiActivityOrb
          state="working"
          detail={`Running ${activeJob.model_type} (${Math.round((activeJob.progress || 0) * 100)}%)`}
        />
      )}

      {recoverJobId && (
        <section className="rs-card space-y-4 border-[#38BDF8]/40 p-5" aria-label="Batch SHAP Mapping Recovery">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#243A4E] pb-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                Batch SHAP Recovery &amp; Feature Mapping
              </div>
              <h2 className="text-sm font-semibold text-[#F2F4F5]">
                Inspect &amp; Map CSV Columns Before Resuming
              </h2>
            </div>
            <button type="button" onClick={() => setRecoverJobId(null)} className="rs-btn-secondary px-3 py-1 text-xs">
              Close
            </button>
          </div>

          {diagLoading ? (
            <LoadingSkeleton rows={3} />
          ) : diagError ? (
            <ErrorAlert message={(diagError as Error).message} />
          ) : diag ? (
            <div className="space-y-4 text-xs">
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label htmlFor="recover-model-select" className="mb-1 block text-[#9FB0BF]">
                    Target Model
                  </label>
                  <select
                    id="recover-model-select"
                    value={selectedModelId || diag.model_id}
                    onChange={(e) => setSelectedModelId(e.target.value)}
                    className="rs-select w-full"
                  >
                    {tabularModels.length === 0 ? (
                      <option value={diag.model_id}>
                        {diag.model_name} v{diag.model_version}
                      </option>
                    ) : (
                      tabularModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} v{m.version} ({m.status})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="rounded-lg border border-[#243A4E] bg-[#0D151D] p-3">
                  <div className="text-[#9FB0BF]">Feature Coverage (minimum 50% required)</div>
                  <div className={`mt-1 font-mono text-sm font-semibold ${canResumeNow ? "text-emerald-300" : "text-amber-300"}`}>
                    {computedMatched.length} / {computedTotal} matched ({Math.round(computedRatio * 100)}%)
                  </div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-[#243A4E] bg-[#0D151D]/70 p-3">
                  <div className="font-semibold text-[#F2F4F5]">Detected CSV Columns ({diag.csv_columns.length})</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {diag.csv_columns.map((c) => (
                      <span key={c} className="rounded border border-[#243A4E] bg-[#14222E] px-2 py-0.5 font-mono text-[11px] text-[#9FB0BF]">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-[#243A4E] bg-[#0D151D]/70 p-3 space-y-1.5">
                  <div className="font-semibold text-[#F2F4F5]">Matched vs Unmatched Model Features</div>
                  <div className="text-[11px] text-emerald-300">
                    Matched: {computedMatched.length ? computedMatched.join(", ") : "None"}
                  </div>
                  <div className="text-[11px] text-amber-300">
                    Unmatched: {computedUnmatched.length ? computedUnmatched.join(", ") : "None"}
                  </div>
                </div>
              </div>

              {Object.keys(diag.suggested_aliases).length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
                  <div className="text-[11px] text-sky-200">
                    Schema-justified alias suggestions available:{" "}
                    <span className="font-mono">
                      {Object.entries(diag.suggested_aliases)
                        .map(([src, dst]) => `${src} → ${dst}`)
                        .join(", ")}
                    </span>
                  </div>
                  <button type="button" onClick={applySuggested} className="rs-btn-secondary px-3 py-1 text-xs">
                    Apply Suggested Aliases
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <div className="font-semibold text-[#F2F4F5]">Map Model Input Features to CSV Columns</div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {diag.required_features.map((feat) => {
                    const directMatch = diag.csv_columns.includes(feat.name);
                    const mappedCsvCol = Object.entries(aliases).find(([, target]) => target === feat.name)?.[0] || "";
                    return (
                      <div key={feat.name} className="rounded-lg border border-[#243A4E] bg-[#0D151D]/60 p-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-medium text-[#F2F4F5]">{feat.name}</span>
                          {directMatch ? (
                            <span className="text-emerald-300">Direct match</span>
                          ) : mappedCsvCol ? (
                            <span className="text-sky-300">Mapped</span>
                          ) : (
                            <span className="text-amber-300">Missing</span>
                          )}
                        </div>
                        {!directMatch && (
                          <select
                            aria-label={`Map CSV column to ${feat.name}`}
                            value={mappedCsvCol}
                            onChange={(e) => {
                              const csvCol = e.target.value;
                              setAliases((prev) => {
                                const next = { ...prev };
                                for (const [k, v] of Object.entries(next)) {
                                  if (v === feat.name) delete next[k];
                                }
                                if (csvCol) next[csvCol] = feat.name;
                                return next;
                              });
                            }}
                            className="rs-select mt-1.5 w-full text-[11px]"
                          >
                            <option value="">-- Unmapped --</option>
                            {diag.csv_columns.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {!canResumeNow && (
                <ErrorAlert
                  message={`Cannot resume yet: at least 50% of model inputs must be mapped (${computedMatched.length}/${computedTotal}). Map more CSV columns above or choose a compatible model.`}
                />
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={!canResumeNow || resuming}
                  onClick={handleResume}
                  className="rs-btn-primary px-4 py-2 text-xs disabled:opacity-50"
                >
                  {resuming ? "Resuming..." : "Validate & Resume Batch SHAP"}
                </button>
              </div>
            </div>
          ) : null}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rs-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">Training and CSV Jobs</h2>
          {jobsLoading ? (
            <LoadingSkeleton rows={3} />
          ) : (
            <div className="space-y-2 text-xs">
              {(jobs || []).map((j) => {
                const canRecover =
                  j.model_type === "batch_shap" &&
                  ["INTERRUPTED", "CANCELLED", "FAILED"].includes(j.status) &&
                  user?.role !== "VIEWER";
                return (
                  <div key={j.id} className="flex items-start justify-between gap-3 rounded-lg border border-[#253A4D] bg-[#101820] p-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-medium text-[#F2F4F5]">
                        {j.model_type === "batch_shap" ? "Batch SHAP Prediction" : j.model_type}
                      </div>
                      <div className="text-[11px] text-[#A7B1BA]">
                        {new Date(j.created_at).toLocaleString()} ·{" "}
                        {j.status === "COMPLETED" ? "100%" : `${Math.round((j.progress || 0) * 100)}%`}
                      </div>
                      {j.error_message && <p className="text-red-300">{j.error_message}</p>}
                      {canRecover && (
                        <button
                          type="button"
                          onClick={() => openRecovery(j.id)}
                          className="mt-1 inline-block text-xs font-medium text-[#38BDF8] underline hover:text-sky-300"
                        >
                          Configure Mapping &amp; Resume
                        </button>
                      )}
                      <details className="mt-1">
                        <summary className="cursor-pointer text-[#9FB0BF] hover:text-[#F2F4F5]">Configuration and logs</summary>
                        <pre className="mt-1 max-h-64 max-w-full overflow-auto whitespace-pre-wrap text-[11px] text-[#9FB0BF]">
                          {JSON.stringify(j.configuration, null, 2)}
                        </pre>
                        <ul className="mt-1 space-y-0.5 text-[11px] text-[#9FB0BF]">
                          {j.logs.map((log, index) => <li key={index}>{log}</li>)}
                        </ul>
                      </details>
                    </div>
                    <StatusBadge status={j.status} />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rs-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">Image Batch Experiments</h2>
          {batchLoading ? (
            <LoadingSkeleton rows={3} />
          ) : (
            <div className="space-y-2 text-xs">
              {(batches || []).map((b) => (
                <div key={b.id} className="rounded-lg border border-[#253A4D] bg-[#101820] p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#F2F4F5]">{b.name}</span>
                    <span className="font-mono text-[#E04F45]">
                      {b.total_processed}/{b.total_selected} images
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#A7B1BA]">
                    {b.dataset_source} &middot; Acc:{" "}
                    {b.metrics.accuracy != null ? `${(b.metrics.accuracy * 100).toFixed(1)}%` : "N/A"} &middot; Macro-F1:{" "}
                    {b.metrics.macro_f1 != null ? b.metrics.macro_f1.toFixed(4) : "N/A"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
