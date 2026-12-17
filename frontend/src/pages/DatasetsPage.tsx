import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Trash2, Upload } from "lucide-react";
import { CsvMappingFields, readMapping } from "../components/CsvMappingFields";
import { apiRequest, ApiError, downloadAuthenticatedFile } from "../lib/api";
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

interface DatasetItem {
  id: string;
  name: string;
  source?: string;
  row_count: number;
  column_count: number;
  file_hash: string;
  target_column: string;
  is_synthetic: boolean;
  status: string;
  quality_summary: {
    duplicates_removed?: number;
    leakage_columns_excluded?: string[];
    class_distribution?: Record<string, number>;
    missing_per_column?: Record<string, number>;
  };
}

export function DatasetsPage() {
  const { user } = useAuth();
  const { id: routeDatasetId } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const file = files[0];
  const [dsName, setDsName] = useState("");
  const [dsSource, setDsSource] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<DatasetItem | null>(null);

  const { data: datasets, isLoading } = useQuery({
    queryKey: ["datasets"],
    queryFn: () => apiRequest<DatasetItem[]>("/datasets"),
  });

  const activeId = selectedId || routeDatasetId || datasets?.[0]?.id || null;
  const activeDataset = datasets?.find((d) => d.id === activeId);

  const { data: preview } = useQuery({
    queryKey: ["dataset-preview", activeId],
    queryFn: () =>
      apiRequest<{ columns: string[]; records: Array<Record<string, unknown>> }>(
        `/datasets/${activeId}/preview?limit=15`
      ),
    enabled: !!activeId,
  });

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setErr(null);
    setNotice(null);
    setUploading(true);
    try {
      const form = e.currentTarget as HTMLFormElement;
      const metadata = new FormData(form);
      const mapping = readMapping(form);
      let count = 0;
      try {
        for (const item of files) {
          const fd = new FormData();
          if (mapping.target) fd.append("mapping", JSON.stringify(mapping));
          fd.append("source_kind", String(metadata.get("source_kind")));
          if (metadata.get("licence")) fd.append("license_name", String(metadata.get("licence")));
          fd.append("file", item);
          fd.append("name", files.length === 1 && dsName ? dsName : item.name);
          if (dsSource) fd.append("source", dsSource);
          await apiRequest("/datasets", { method: "POST", body: fd });
          count += 1;
        }
      } catch (failure) {
        throw new ApiError(
          `${count} of ${files.length} saved. ${files[count]?.name}: ${failure instanceof Error ? failure.message : "Upload failed"}`,
          400
        );
      } finally {
        await qc.invalidateQueries({ queryKey: ["datasets"] });
        await qc.invalidateQueries({ queryKey: ["training-datasets"] });
      }
      setFiles([]);
      setDsName("");
      setDsSource("");
      setNotice(`Successfully uploaded and validated ${count} dataset(s).`);
      await qc.invalidateQueries({ queryKey: ["datasets"] });
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    setErr(null);
    try {
      await apiRequest(`/datasets/${archiveTarget.id}`, { method: "DELETE" });
      setNotice(`Archived dataset "${archiveTarget.name}".`);
      setSelectedId(null);
      setArchiveTarget(null);
      await qc.invalidateQueries({ queryKey: ["datasets"] });
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : "Failed to archive dataset");
      setArchiveTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dataset Management &amp; Data Quality"
        subtitle="Upload validated CSV datasets, inspect schema/missingness, and verify leakage exclusion."
      />

      {err && <ErrorAlert message={err} />}
      {notice && <NoticeAlert message={notice} />}

      {(user?.role === "ADMIN" || user?.role === "ANALYST") && (
        <form onSubmit={handleUpload} className="rs-card space-y-4 p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#F2F4F5]">
            Upload &amp; Register Tabular Dataset
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="ds-file" className="mb-1 block text-xs text-[#9FB0BF]">CSV File(s)</label>
              <input
                id="ds-file"
                type="file"
                multiple
                accept=".csv,.txt"
                required
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
                className="w-full text-xs text-[#9FB0BF] file:mr-3 file:rounded-md file:border file:border-[#243A4E] file:bg-[#0D151D] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#38BDF8]"
              />
            </div>
            <div>
              <label htmlFor="ds-name" className="mb-1 block text-xs text-[#9FB0BF]">Dataset Name (Optional)</label>
              <input
                id="ds-name"
                type="text"
                placeholder="e.g. Addis Ababa RTA 2024"
                value={dsName}
                onChange={(e) => setDsName(e.target.value)}
                className="rs-input w-full"
              />
            </div>
            <div>
              <label htmlFor="ds-source" className="mb-1 block text-xs text-[#9FB0BF]">Source / Publisher</label>
              <input
                id="ds-source"
                type="text"
                placeholder="Publisher or origin"
                value={dsSource}
                onChange={(e) => setDsSource(e.target.value)}
                className="rs-input w-full"
              />
            </div>
            <div>
              <label htmlFor="ds-source-kind" className="mb-1 block text-xs text-[#9FB0BF]">Provenance</label>
              <select id="ds-source-kind" name="source_kind" className="rs-select w-full">
                <option value="unknown">Source type unknown</option>
                <option value="real">Real data</option>
                <option value="synthetic">Synthetic data</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="ds-licence" className="mb-1 block text-xs text-[#9FB0BF]">Licence (Optional)</label>
              <input id="ds-licence" name="licence" placeholder="e.g. CC-BY-4.0" className="rs-input w-full" />
            </div>
            <div className="sm:col-span-2">
              <CsvMappingFields file={file} />
              {files.length > 1 && (
                <p className="mt-1 text-[11px] text-[#9FB0BF]">
                  One mapping applies to all selected files. Upload files with different headers separately.
                </p>
              )}
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={uploading || !file}
              className="rs-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Validating..." : "Upload CSV"}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : !datasets || datasets.length === 0 ? (
        <EmptyState title="No datasets available" description="Upload a CSV file above to get started." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3">
            {datasets.map((d) => (
              <div
                key={d.id}
                onClick={() => setSelectedId(d.id)}
                className={`rs-card cursor-pointer p-4 transition-colors ${
                  d.id === activeId ? "border-[#E04F45]" : "hover:border-[#38BDF8]/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-[#F2F4F5]">{d.name}</div>
                  <StatusBadge status={d.is_synthetic ? "SYNTHETIC" : d.status} />
                </div>
                <div className="mt-1 text-xs text-[#9FB0BF]">
                  {d.row_count.toLocaleString()} rows &middot; {d.column_count} cols
                </div>
                <div className="mt-2 truncate font-mono text-[10px] text-[#9FB0BF]/75">
                  SHA256: {d.file_hash}
                </div>
                <div className="mt-3 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => downloadAuthenticatedFile(`/datasets/${d.id}/download`, `${d.name}.csv`)}
                    className="rs-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                  >
                    <Download className="h-3 w-3" /> CSV
                  </button>
                  {(user?.role === "ADMIN" || user?.role === "ANALYST") && (
                    <button
                      type="button"
                      onClick={() => setArchiveTarget(d)}
                      className="inline-flex items-center gap-1 rounded border border-[#E04F45]/35 px-2.5 py-1 text-[11px] text-[#F2A09A] hover:bg-[#E04F45]/10"
                    >
                      <Trash2 className="h-3 w-3" /> Archive
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4 lg:col-span-2">
            {activeDataset && (
              <div className="rs-card p-5">
                <h2 className="text-sm font-semibold text-[#F2F4F5]">Quality &amp; Leakage Shield Report</h2>
                <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-lg border border-[#243A4E] bg-[#0D151D] p-3">
                    <div className="text-[#9FB0BF]">Target Column</div>
                    <div className="mt-1 font-semibold text-[#38BDF8]">{activeDataset.target_column}</div>
                  </div>
                  <div className="rounded-lg border border-[#243A4E] bg-[#0D151D] p-3">
                    <div className="text-[#9FB0BF]">Duplicates Removed</div>
                    <div className="mt-1 font-semibold text-[#F2F4F5]">
                      {activeDataset.quality_summary?.duplicates_removed ?? 0}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#243A4E] bg-[#0D151D] p-3">
                    <div className="text-[#9FB0BF]">Leakage Columns Excluded</div>
                    <div className="mt-1 font-semibold text-amber-300">
                      {activeDataset.quality_summary?.leakage_columns_excluded?.length ?? 0}
                    </div>
                  </div>
                </div>
                {activeDataset.quality_summary?.leakage_columns_excluded &&
                  activeDataset.quality_summary.leakage_columns_excluded.length > 0 && (
                    <div className="mt-3 text-xs text-[#9FB0BF]">
                      Excluded: {activeDataset.quality_summary.leakage_columns_excluded.join(", ")}
                    </div>
                  )}
              </div>
            )}

            <div className="rs-card p-5">
              <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">Dataset Row Preview</h2>
              {preview && preview.records.length > 0 ? (
                <div className="rs-table-wrap">
                  <table className="rs-table">
                    <thead>
                      <tr>
                        {preview.columns.slice(0, 8).map((c) => (
                          <th key={c}>{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.records.map((row, i) => (
                        <tr key={i}>
                          {preview.columns.slice(0, 8).map((c) => (
                            <td key={c} className="max-w-[140px] truncate">
                              {String(row[c] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-xs text-[#9FB0BF]">Select a dataset to preview rows.</div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!archiveTarget}
        title="Archive Dataset"
        message={`Are you sure you want to archive "${archiveTarget?.name}"? Archived datasets are hidden from new training runs.`}
        confirmLabel="Archive"
        onConfirm={confirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
}
