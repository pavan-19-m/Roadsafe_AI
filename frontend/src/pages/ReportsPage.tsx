import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
import { apiRequest, ApiError, downloadAuthenticatedFile, fetchAuthenticatedBlob } from "../lib/api";
import { useAuth } from "../lib/auth";
import { MarkdownViewer } from "../components/MarkdownViewer";
import { EmptyState, ErrorAlert, LoadingSkeleton, PageHeader } from "../components/UiPrimitives";
import { AiActivityOrb } from "../components/AiActivityOrb";

interface ReportCategory {
  id: string;
  name: string;
  description: string;
  default_title: string;
  primary_sources: string[];
}

interface AvailableSources {
  datasets_count: number;
  datasets_synthetic_count: number;
  datasets_real_count: number;
  active_models_count: number;
  total_models_count: number;
  predictions_count: number;
  shap_predictions_count: number;
  image_analyses_count: number;
  road_hazard_count: number;
  vehicle_damage_count: number;
  training_jobs_count: number;
  batch_shap_jobs_count: number;
  batch_image_experiments_count: number;
  has_ablation_results: boolean;
  datasets: { id: string; name: string; row_count: number; is_synthetic: boolean; source_kind: string }[];
}

interface CategoriesResponse {
  categories: ReportCategory[];
  available_sources: AvailableSources;
}

interface ReportItem {
  id: string;
  title: string;
  report_type: string;
  format: string;
  summary_data?: {
    category_name?: string;
    chart_keys?: Record<string, string>;
    source_counts?: Record<string, number>;
  };
  created_at: string;
}

interface ReportDetail extends ReportItem {
  content: string;
  report_ir?: {
    metadata: {
      report_id: string;
      title: string;
      category_id: string;
      category_name: string;
      generated_at: string;
      provenance_summary: string;
    };
    sections: { heading: string; paragraphs: string[]; tables: { title?: string; headers: string[]; rows: string[][] }[]; chart_keys: string[] }[];
    chart_keys: Record<string, string>;
  };
}

export function ReportsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canGenerate = user?.role === "ADMIN" || user?.role === "ANALYST";

  const [selectedCategory, setSelectedCategory] = useState<string>("complete_system");
  const [customTitle, setCustomTitle] = useState<string>("");
  const [selectedDatasetId, setSelectedDatasetId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");

  const [generating, setGenerating] = useState<boolean>(false);
  const [jobProgress, setJobProgress] = useState<number>(0);
  const [jobStatus, setJobStatus] = useState<string | null>(null);

  const [selectedReport, setSelectedReport] = useState<ReportDetail | null>(null);
  const [chartUrls, setChartUrls] = useState<Record<string, string>>({});
  const [downloadingFmt, setDownloadingFmt] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const { data: catalogData } = useQuery({
    queryKey: ["report-categories"],
    queryFn: () => apiRequest<CategoriesResponse>("/reports/categories"),
  });

  const { data: reports, isLoading } = useQuery({
    queryKey: ["reports", filterType, searchQuery],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filterType) params.set("report_type", filterType);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      const qs = params.toString();
      return apiRequest<ReportItem[]>(`/reports${qs ? `?${qs}` : ""}`);
    },
  });

  useEffect(() => {
    return () => {
      Object.values(chartUrls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [chartUrls]);

  const loadReport = async (id: string) => {
    setErr(null);
    try {
      const detail = await apiRequest<ReportDetail>(`/reports/${id}`);
      setSelectedReport(detail);
      Object.values(chartUrls).forEach((u) => URL.revokeObjectURL(u));
      const nextUrls: Record<string, string> = {};
      const keys = detail.summary_data?.chart_keys || detail.report_ir?.chart_keys || {};
      for (const slug of Object.keys(keys)) {
        try {
          const blob = await fetchAuthenticatedBlob(`/reports/${id}/charts/${slug}`);
          nextUrls[slug] = URL.createObjectURL(blob);
        } catch {
          // skip unavailable chart
        }
      }
      setChartUrls(nextUrls);
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : "Failed to load report details");
    }
  };

  const triggerGeneration = async (categoryId: string, titleOverride?: string) => {
    setErr(null);
    setGenerating(true);
    setJobProgress(0.1);
    setJobStatus("QUEUED");
    try {
      const res = await apiRequest<{ job_id: string; status: string; progress: number }>("/reports/generate-async", {
        method: "POST",
        body: JSON.stringify({
          report_type: categoryId,
          title: (titleOverride ?? customTitle).trim() || undefined,
          dataset_id: selectedDatasetId || undefined,
        }),
      });

      let done = false;
      while (!done) {
        await new Promise((r) => setTimeout(r, 450));
        const job = await apiRequest<{ status: string; progress: number; error_message?: string; report_id?: string }>(
          `/reports/jobs/${res.job_id}`
        );
        setJobProgress(job.progress || 0.4);
        setJobStatus(job.status);
        if (job.status === "COMPLETED" && job.report_id) {
          done = true;
          await qc.invalidateQueries({ queryKey: ["reports"] });
          await loadReport(job.report_id);
        } else if (job.status === "FAILED") {
          throw new Error(job.error_message || "Report generation failed");
        }
      }
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Failed to generate report");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (reportId: string, fmt: "pdf" | "docx" | "md" | "csv") => {
    setErr(null);
    setDownloadingFmt(`${reportId}:${fmt}`);
    try {
      await downloadAuthenticatedFile(`/reports/${reportId}/download?format=${fmt}`, `roadsafe_report_${reportId.slice(0, 8)}.${fmt}`);
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : `Failed to download .${fmt}`);
    } finally {
      setDownloadingFmt(null);
    }
  };

  const categories = catalogData?.categories || [];
  const sources = catalogData?.available_sources;
  const activeCat = categories.find((c) => c.id === selectedCategory);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automatic Report Generation Studio"
        subtitle="Automatically collect saved datasets, model benchmarks, SHAP attributions, and Grad-CAM evidence into PDF, DOCX, Markdown, and CSV reports."
        actions={
          canGenerate && (
            <button
              type="button"
              disabled={generating}
              onClick={() => triggerGeneration("complete_system", "Complete RoadSafe AI System Report")}
              className="rs-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              One-Click Complete System Report
            </button>
          )
        }
      />

      {err && <ErrorAlert message={err} />}

      {/* Live Source Data Inventory */}
      {sources && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Datasets", value: `${sources.datasets_count} (${sources.datasets_synthetic_count} synth)` },
            { label: "Models", value: `${sources.active_models_count} active / ${sources.total_models_count}` },
            { label: "Predictions", value: `${sources.predictions_count} (${sources.shap_predictions_count} SHAP)` },
            { label: "Vision / Grad-CAM", value: `${sources.image_analyses_count}` },
            { label: "Training Jobs", value: `${sources.training_jobs_count}` },
            { label: "Ablation Results", value: sources.has_ablation_results ? "Available" : "None" },
          ].map((stat) => (
            <div key={stat.label} className="rs-card p-3">
              <div className="text-[11px] uppercase tracking-wider text-[#A7B1BA]">{stat.label}</div>
              <div className="mt-1 text-sm font-semibold text-[#F2F4F5]">{stat.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Automatic Generation Panel */}
      {canGenerate && (
        <div className="rs-card space-y-4 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F2F4F5]">
            <Layers className="h-4 w-4 text-[#E04F45]" /> 1. Select Category & Configure Automatic Generation
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label htmlFor="report-category" className="mb-1 block text-xs text-[#A7B1BA]">Report Category</label>
              <select
                id="report-category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="rs-select w-full"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-dataset-scope" className="mb-1 block text-xs text-[#A7B1BA]">Scope Dataset (Optional)</label>
              <select
                id="report-dataset-scope"
                value={selectedDatasetId}
                onChange={(e) => setSelectedDatasetId(e.target.value)}
                className="rs-select w-full"
              >
                <option value="">All Registered Datasets</option>
                {(sources?.datasets || []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.is_synthetic ? "SYNTHETIC" : "REAL"} · {d.row_count} rows)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-custom-title" className="mb-1 block text-xs text-[#A7B1BA]">Custom Title (Optional)</label>
              <input
                id="report-custom-title"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={activeCat?.default_title || "Auto-generated from category"}
                className="rs-input w-full"
              />
            </div>
          </div>

          {activeCat && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#253A4D]/70 bg-[#101820]/70 px-3 py-2.5 text-xs text-[#A7B1BA]">
              <span>{activeCat.description}</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#38BDF8]">
                <Database className="h-3.5 w-3.5" /> Sources: {activeCat.primary_sources.join(", ")}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={generating}
              onClick={() => triggerGeneration(selectedCategory)}
              className="rs-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-60"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
              Generate Automatically
            </button>

            {generating && (
              <div className="flex flex-1 flex-col gap-2">
                <AiActivityOrb
                  compact
                  state="generating"
                  detail={`${jobStatus || "Generating"} — ${Math.round(jobProgress * 100)}%`}
                />
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101820]">
                  <div
                    className="h-full bg-[#E04F45] transition-all"
                    style={{ width: `${Math.max(10, Math.round(jobProgress * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* History + Live Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <div className="rs-card flex flex-wrap items-center gap-2 p-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9FB0BF]" aria-hidden="true" />
              <input
                type="text"
                aria-label="Search report history"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search report history..."
                className="rs-input w-full py-1.5 pl-9 pr-3"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="rounded-lg border border-[#253A4D] bg-[#101820] px-2.5 py-1.5 text-xs text-[#F2F4F5]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {isLoading ? (
            <LoadingSkeleton rows={4} />
          ) : !reports || reports.length === 0 ? (
            <EmptyState
              title="No reports generated yet"
              description="Select a category above and click Generate Automatically."
            />
          ) : (
            <div className="space-y-2">
              {reports.map((r) => {
                const isSelected = selectedReport?.id === r.id;
                return (
                  <div
                    key={r.id}
                    onClick={() => loadReport(r.id)}
                    className={`rs-card cursor-pointer space-y-2.5 p-4 transition ${
                      isSelected ? "border-[#E04F45]" : "hover:border-[#E04F45]/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium text-[#F2F4F5]">{r.title}</div>
                        <div className="text-[11px] text-[#A7B1BA]">
                          {r.summary_data?.category_name || r.report_type} &middot;{" "}
                          {new Date(r.created_at).toLocaleString()}
                        </div>
                      </div>
                      {isSelected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {(["pdf", "docx", "md", "csv"] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          disabled={downloadingFmt === `${r.id}:${fmt}`}
                          onClick={() => handleDownload(r.id, fmt)}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                            fmt === "pdf" || fmt === "docx"
                              ? "border-[#E04F45]/50 bg-[#E04F45]/15 text-[#F2F4F5] hover:bg-[#E04F45]/25"
                              : "border-[#253A4D] text-[#F2F4F5] hover:border-[#E04F45]"
                          }`}
                        >
                          {fmt === "csv" ? <FileSpreadsheet className="h-3 w-3" /> : <Download className="h-3 w-3" />}
                          .{fmt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rs-card space-y-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253A4D] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#F2F4F5]">
                {selectedReport ? selectedReport.title : "Report Studio Preview"}
              </h2>
              {selectedReport?.report_ir?.metadata && (
                <p className="text-[11px] text-[#A7B1BA]">
                  ID: {selectedReport.id.slice(0, 8)} &middot;{" "}
                  {selectedReport.report_ir.metadata.provenance_summary}
                </p>
              )}
            </div>
            {selectedReport && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDownload(selectedReport.id, "pdf")}
                  className="rs-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(selectedReport.id, "docx")}
                  className="rounded-lg border border-[#253A4D] px-3 py-1.5 text-xs text-[#F2F4F5] hover:border-[#E04F45]"
                >
                  DOCX
                </button>
              </div>
            )}
          </div>

          {Object.keys(chartUrls).length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(chartUrls).map(([slug, url]) => (
                <div key={slug} className="rounded-lg border border-[#253A4D] bg-[#101820] p-2">
                  <div className="mb-1 text-[11px] uppercase tracking-wider text-[#A7B1BA]">{slug.replace(/_/g, " ")}</div>
                  <img src={url} alt={slug} className="max-h-52 w-full rounded object-contain" />
                </div>
              ))}
            </div>
          )}

          <div className="max-h-[540px] overflow-auto rounded-lg border border-[#253A4D] bg-[#101820] p-4">
            {selectedReport ? (
              <MarkdownViewer content={selectedReport.content} />
            ) : (
              <p className="text-xs text-[#A7B1BA]">
                Select a generated report from the history list or generate a new report automatically to preview its contents and embedded figures.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
