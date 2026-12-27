import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { apiRequest } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingSkeleton,
  NoticeAlert,
  PageHeader,
  StatusBadge,
} from "../components/UiPrimitives";

interface ModelItem {
  id: string;
  name: string;
  model_type: string;
  architecture: string;
  version: number;
  status: string;
  created_at: string;
  training_duration_sec?: number;
  training_job_id?: string;
  configuration?: { datasets?: Array<{ name: string; source_kind: string }> };
  metrics: {
    accuracy?: number;
    macro_f1?: number;
    weighted_f1?: number;
    macro_precision?: number;
    macro_recall?: number;
    confusion_matrix?: number[][];
    test_samples?: number;
    scope?: string;
  };
}

interface ActivationAuditEntry {
  id: string;
  action: string;
  resource_id: string;
  actor_email: string;
  details: {
    status?: string;
    previous_status?: string;
    version?: number;
    previous_active_version?: number | null;
    reason?: string;
  };
  created_at: string;
}

interface PendingAction {
  kind: "ACTIVATE" | "DEACTIVATE" | "ROLLBACK";
  model: ModelItem;
}

const CORE_REQUIRED_TYPES = new Set([
  "haka",
  "standalone_kan",
  "gradient_boosting",
  "logistic_regression",
  "accident_scene_cnn",
  "road_hazard_cnn",
]);

function getModelWarnings(m: ModelItem): string[] {
  const warnings: string[] = [];
  const dsNames = (m.configuration?.datasets || []).map((d) => d.name.toLowerCase()).join(" ");
  if ((m.metrics?.test_samples != null && m.metrics.test_samples < 30) || dsNames.includes("fixture")) {
    warnings.push(`Weak validation (${m.metrics?.test_samples ?? "few"} samples / fixture dataset)`);
  }
  if (m.model_type === "vehicle_damage_resnet18" || m.model_type === "road_hazard_cnn") {
    warnings.push("Unresolved external dataset licensing (quarantined from new training)");
  }
  if (m.model_type === "logistic_regression" && m.version === 3) {
    warnings.push("2-column fixture schema (speed_kmh, surface); v2 uses 16-column schema");
  }
  return warnings;
}

export function ModelsPage({ mode = "comparison" }: { mode?: "comparison" | "registry" }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [comparison, setComparison] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [historyModelId, setHistoryModelId] = useState<string | null>(null);

  const { data: models, isLoading } = useQuery({
    queryKey: ["models"],
    queryFn: () => apiRequest<ModelItem[]>("/models"),
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ["model-history", historyModelId],
    queryFn: () =>
      apiRequest<{
        model_id: string;
        versions: ModelItem[];
        activation_history?: ActivationAuditEntry[];
      }>(`/models/${historyModelId}/history`),
    enabled: Boolean(historyModelId),
  });

  const { data: ablation } = useQuery({
    queryKey: ["models-ablation"],
    queryFn: () =>
      apiRequest<{
        available: boolean;
        results: Record<
          string,
          {
            accuracy?: number;
            balanced_accuracy?: number;
            macro_f1?: number;
            weighted_f1?: number;
            parameter_count?: number;
            calibration?: { brier_score?: number; ece?: number };
          }
        >;
      }>("/models/ablation"),
  });

  const tabularModels = (models || []).filter((m) =>
    [
      "logistic_regression",
      "gradient_boosting",
      "standalone_kan",
      "haka",
      "majority",
      "random_forest",
      "haka_no_autoencoder",
      "haka_no_attention",
      "haka_no_kan",
    ].includes(m.model_type)
  );

  const activeByType = (models || []).reduce<Record<string, ModelItem[]>>((acc, m) => {
    if (m.status === "ACTIVE") {
      (acc[m.model_type] ||= []).push(m);
    }
    return acc;
  }, {});

  const comparisons = Array.from(
    new Set(tabularModels.map((model) => model.training_job_id).filter((id): id is string => Boolean(id)))
  );
  const comparisonId = comparison || comparisons[0];
  const chartData = tabularModels
    .filter((model) => comparisonId && model.training_job_id === comparisonId)
    .map((m) => ({
      name: `${m.name} v${m.version}`,
      Accuracy: m.metrics?.accuracy,
      MacroF1: m.metrics?.macro_f1,
      WeightedF1: m.metrics?.weighted_f1,
    }));

  const executePendingAction = async () => {
    if (!pending) return;
    const target = pending;
    const actionReason = reason.trim();
    setPending(null);
    setReason("");
    setErr(null);
    setNotice(null);
    setBusy(true);
    try {
      const qs = actionReason ? `reason=${encodeURIComponent(actionReason)}` : "";
      if (target.kind === "ACTIVATE") {
        await apiRequest(`/models/${target.model.id}/status?status_value=ACTIVE${qs ? `&${qs}` : ""}`, {
          method: "PATCH",
        });
        setNotice(`Activated ${target.model.name} v${target.model.version}.`);
      } else if (target.kind === "DEACTIVATE") {
        await apiRequest(`/models/${target.model.id}/status?status_value=INACTIVE${qs ? `&${qs}` : ""}`, {
          method: "PATCH",
        });
        setNotice(`Deactivated ${target.model.name} v${target.model.version}.`);
      } else {
        const rolled = await apiRequest<ModelItem>(
          `/models/${target.model.id}/rollback${qs ? `?${qs}` : ""}`,
          { method: "POST" }
        );
        setNotice(`Rolled back ${target.model.model_type} to v${rolled.version}.`);
      }
      await qc.invalidateQueries({ queryKey: ["models"] });
      await qc.invalidateQueries({ queryKey: ["prediction-versions"] });
      await qc.invalidateQueries({ queryKey: ["damage-models"] });
      if (historyModelId) {
        await qc.invalidateQueries({ queryKey: ["model-history", historyModelId] });
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Model state update failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={mode === "registry" ? "Model Registry" : "Model Comparison"}
        subtitle={
          mode === "registry"
            ? "Inspect checkpoints, schema compatibility, licensing warnings, and manage active versions safely."
            : "Compare versions evaluated on the same testing records."
        }
      />

      {err && <ErrorAlert message={err} />}
      {notice && <NoticeAlert message={notice} />}

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : !models?.length ? (
        <EmptyState title="No trained models yet" description="Start a training job to evaluate the tabular models together." />
      ) : (
        <>
          {mode === "registry" && (
            <div className="rs-card p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9FB0BF]">
                  Current Active Versions by Family
                </h2>
                <span className="text-[11px] text-[#9FB0BF]">
                  {user?.role === "ADMIN" ? "Administrator controls enabled" : "Read-only access"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {Object.entries(activeByType).map(([mtype, activeList]) => (
                  <div
                    key={mtype}
                    className="rounded-lg border border-[#243A4E] bg-[#0D151D] px-3 py-1.5 text-[#F2F4F5]"
                  >
                    <span className="text-[#9FB0BF]">{mtype}: </span>
                    <span className="font-semibold text-emerald-300">
                      {activeList.map((a) => `v${a.version}`).join(", ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === "comparison" && (
            <div className="rs-card p-4">
              <h2 className="mb-4 text-sm font-semibold text-[#F2F4F5]">Test Set Benchmark Comparison</h2>
              <label className="text-xs text-[#9FB0BF]">
                Benchmark run{" "}
                <select className="rs-select ml-2" value={comparisonId ?? ""} onChange={(e) => setComparison(e.target.value)}>
                  {comparisons.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </label>
              {!chartData.length && <p className="mt-2 text-xs text-[#9FB0BF]">Run a common-split benchmark to compare model versions here.</p>}
              <div className="mt-3 h-72 select-none">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" stroke="#A7B1BA" fontSize={11} />
                    <YAxis domain={[0, 1]} stroke="#A7B1BA" fontSize={11} />
                    <Tooltip
                      cursor={{ fill: "rgba(56, 189, 248, 0.08)" }}
                      contentStyle={{ backgroundColor: "#14222E", borderColor: "#243A4E", color: "#F2F4F5" }}
                    />
                    <Legend />
                    <Bar dataKey="Accuracy" fill="#38bdf8" isAnimationActive={false} />
                    <Bar dataKey="MacroF1" fill="#E04F45" isAnimationActive={false} />
                    <Bar dataKey="WeightedF1" fill="#f59e0b" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="rs-table-wrap">
            <table className="rs-table">
              <thead>
                <tr>
                  <th>Model &amp; Provenance</th>
                  <th>Version</th>
                  <th>Accuracy</th>
                  <th>Macro-F1</th>
                  <th>Weighted-F1</th>
                  <th>Samples</th>
                  <th>Status &amp; Controls</th>
                </tr>
              </thead>
              <tbody>
                {(mode === "registry"
                  ? models
                  : tabularModels.filter((model) => model.training_job_id === comparisonId || !comparisonId)
                ).map((m) => {
                  const warnings = getModelWarnings(m);
                  const activeCountForType = (activeByType[m.model_type] || []).length;
                  const canDeactivate =
                    !(CORE_REQUIRED_TYPES.has(m.model_type) && m.status === "ACTIVE" && activeCountForType <= 1);
                  const hasOtherVersion = models.some(
                    (other) => other.model_type === m.model_type && other.id !== m.id
                  );

                  return (
                    <tr key={m.id}>
                      <td className="font-medium text-[#F2F4F5]">
                        <div>{m.name}</div>
                        <div className="text-[11px] text-[#A7B1BA]">{m.architecture}</div>
                        {mode === "registry" && (
                          <p className="text-[11px] text-[#A7B1BA]">
                            {new Date(m.created_at).toLocaleDateString()}
                            {m.training_job_id && (
                              <>
                                {" "}
                                ·{" "}
                                <a className="underline hover:text-[#38BDF8]" href="/experiments">
                                  Experiment {m.training_job_id.slice(0, 8)}
                                </a>
                              </>
                            )}
                          </p>
                        )}
                        {m.configuration?.datasets?.length ? (
                          <div className="text-[11px] text-[#A7B1BA]">
                            {m.configuration.datasets.map((dataset) => `${dataset.name} (${dataset.source_kind})`).join(", ")}
                          </div>
                        ) : null}
                        {warnings.map((w, idx) => (
                          <div key={idx} className="mt-1 text-[11px] text-amber-300">
                            ⚠ {w}
                          </div>
                        ))}
                        {m.metrics && (
                          <details className="mt-1 text-[11px] text-[#9FB0BF]">
                            <summary className="cursor-pointer hover:text-[#F2F4F5]">Evaluation details</summary>
                            <pre className="mt-1 max-h-48 max-w-xs overflow-auto rounded bg-[#0D151D] p-2">
                              {JSON.stringify(m.metrics, null, 2)}
                            </pre>
                          </details>
                        )}
                      </td>
                      <td className="text-[#A7B1BA]">v{m.version}</td>
                      <td className="font-mono text-[#F2F4F5]">{m.metrics?.accuracy?.toFixed(4) ?? "N/A"}</td>
                      <td className="font-mono font-semibold text-[#E04F45]">{m.metrics?.macro_f1?.toFixed(4) ?? "N/A"}</td>
                      <td className="font-mono text-[#F2F4F5]">{m.metrics?.weighted_f1?.toFixed(4) ?? "N/A"}</td>
                      <td className="text-[#A7B1BA]">{m.metrics?.test_samples ?? "N/A"}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={m.status} />
                          {mode === "registry" && (
                            <button
                              type="button"
                              onClick={() => setHistoryModelId((prev) => (prev === m.id ? null : m.id))}
                              className="text-[11px] text-[#9FB0BF] underline hover:text-[#F2F4F5]"
                            >
                              History
                            </button>
                          )}
                        </div>
                        {mode === "registry" && <ArtifactCheck id={m.id} />}
                        {mode === "registry" && user?.role === "ADMIN" && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {m.status === "INACTIVE" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setReason("");
                                  setPending({ kind: "ACTIVATE", model: m });
                                }}
                                className="rs-btn-primary px-2.5 py-1 text-[11px] disabled:opacity-50"
                              >
                                Activate
                              </button>
                            )}
                            {m.status === "ACTIVE" && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy || !canDeactivate}
                                  title={
                                    canDeactivate
                                      ? "Deactivate this version"
                                      : "Cannot deactivate the only active version for a required model type"
                                  }
                                  onClick={() => {
                                    setReason("");
                                    setPending({ kind: "DEACTIVATE", model: m });
                                  }}
                                  className="rs-btn-secondary px-2.5 py-1 text-[11px] disabled:opacity-40"
                                >
                                  Deactivate
                                </button>
                                {hasOtherVersion && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setReason("");
                                      setPending({ kind: "ROLLBACK", model: m });
                                    }}
                                    className="rs-btn-secondary px-2.5 py-1 text-[11px] disabled:opacity-50"
                                  >
                                    Rollback
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {historyModelId && (
            <div className="rs-card space-y-3 p-4 text-xs" aria-label="Model Activation Audit History">
              <div className="flex items-center justify-between border-b border-[#243A4E] pb-2">
                <h2 className="font-semibold text-[#F2F4F5]">Activation &amp; Rollback Audit History</h2>
                <button
                  type="button"
                  onClick={() => setHistoryModelId(null)}
                  className="rs-btn-secondary px-2.5 py-1 text-[11px]"
                >
                  Close
                </button>
              </div>
              {historyLoading ? (
                <LoadingSkeleton rows={2} />
              ) : !historyData?.activation_history?.length ? (
                <p className="text-[#9FB0BF]">No recorded activation or rollback events yet for this model family.</p>
              ) : (
                <ul className="space-y-2">
                  {historyData.activation_history.map((h) => (
                    <li key={h.id} className="rounded-lg border border-[#243A4E] bg-[#0D151D] p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#F2F4F5]">
                          {h.action} · v{h.details?.version ?? "?"} ({h.details?.status ?? "?"})
                        </span>
                        <span className="text-[11px] text-[#9FB0BF]">
                          {h.actor_email} · {new Date(h.created_at).toLocaleString()}
                        </span>
                      </div>
                      {h.details?.reason && <p className="mt-1 text-[11px] text-[#A7B1BA]">Reason: {h.details.reason}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {ablation?.available && (
            <div className="rs-card overflow-x-auto p-4">
              <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">
                HAKA Ablation Study &amp; Majority-Class Baseline (Addis Ababa RTA, N=1,848 Test)
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#253A4D] text-[#A7B1BA]">
                  <tr>
                    <th className="py-2 pr-4">Variant / Baseline</th>
                    <th className="py-2 pr-4">Accuracy</th>
                    <th className="py-2 pr-4">Balanced Acc</th>
                    <th className="py-2 pr-4">Macro-F1</th>
                    <th className="py-2 pr-4">Weighted-F1</th>
                    <th className="py-2 pr-4">Brier</th>
                    <th className="py-2">Params</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#253A4D]/60">
                  {Object.entries(ablation.results).map(([variant, met]) => (
                    <tr key={variant}>
                      <td className="py-2 pr-4 font-mono text-[#F2F4F5]">{variant}</td>
                      <td className="py-2 pr-4 font-mono">{met.accuracy?.toFixed(4) ?? "N/A"}</td>
                      <td className="py-2 pr-4 font-mono text-[#A7B1BA]">{met.balanced_accuracy?.toFixed(4) ?? "N/A"}</td>
                      <td className="py-2 pr-4 font-mono font-semibold text-[#E04F45]">{met.macro_f1?.toFixed(4) ?? "N/A"}</td>
                      <td className="py-2 pr-4 font-mono">{met.weighted_f1?.toFixed(4) ?? "N/A"}</td>
                      <td className="py-2 pr-4 font-mono text-[#A7B1BA]">{met.calibration?.brier_score?.toFixed(4) ?? "—"}</td>
                      <td className="py-2 font-mono text-[#A7B1BA]">{met.parameter_count?.toLocaleString() ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {pending && (
        <ConfirmDialog
          open={Boolean(pending)}
          title={
            pending.kind === "ACTIVATE"
              ? `Activate ${pending.model.name} v${pending.model.version}?`
              : pending.kind === "DEACTIVATE"
              ? `Deactivate ${pending.model.name} v${pending.model.version}?`
              : `Rollback ${pending.model.model_type} from v${pending.model.version}?`
          }
          message={`${
            pending.kind === "ACTIVATE"
              ? "This will verify checkpoint compatibility and set this version as the active model for its family."
              : pending.kind === "DEACTIVATE"
              ? "This will mark this version INACTIVE."
              : "This will restore the previously active compatible version for this model family."
          }${
            getModelWarnings(pending.model).length
              ? ` Warnings: ${getModelWarnings(pending.model).join("; ")}.`
              : ""
          }`}
          confirmLabel={
            pending.kind === "ACTIVATE"
              ? "Confirm Activation"
              : pending.kind === "DEACTIVATE"
              ? "Confirm Deactivation"
              : "Confirm Rollback"
          }
          onCancel={() => setPending(null)}
          onConfirm={executePendingAction}
        />
      )}
    </div>
  );
}

function ArtifactCheck({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  const [details, setDetails] = useState<{
    compatible?: boolean;
    feature_count?: number;
    schema?: Array<{ name: string }>;
    labels?: string[];
  }>();
  return (
    <div className="mt-1">
      <button
        type="button"
        className="text-[11px] text-[#38BDF8] underline hover:text-sky-300"
        onClick={async () => {
          setMessage("Checking checkpoint…");
          try {
            const result = await apiRequest<{
              compatible: boolean;
              detail: string;
              feature_count?: number;
              schema?: Array<{ name: string }>;
              labels?: string[];
            }>(`/models/${id}/verify`);
            setMessage(
              result.compatible && result.feature_count
                ? `${result.detail} (${result.feature_count} input features)`
                : result.detail
            );
            setDetails(result.compatible ? result : undefined);
          } catch (error) {
            setMessage(error instanceof Error ? error.message : "Checkpoint check failed");
          }
        }}
      >
        Verify checkpoint
      </button>
      {message && (
        <p role="status" className="mt-0.5 text-[11px] text-[#9FB0BF]">
          {message}
        </p>
      )}
      {details && (
        <details className="mt-1 text-[11px] text-[#9FB0BF]">
          <summary className="cursor-pointer hover:text-[#F2F4F5]">Schema &amp; artifact details</summary>
          <pre className="mt-1 max-h-52 max-w-sm overflow-auto rounded bg-[#0D151D] p-2">
            {JSON.stringify(details, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}
