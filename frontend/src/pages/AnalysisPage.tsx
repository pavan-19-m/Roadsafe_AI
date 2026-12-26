import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, Cell } from "recharts";
import { apiRequest } from "../lib/api";
import { EmptyState, ErrorAlert, LoadingSkeleton, PageHeader } from "../components/UiPrimitives";

interface DatasetSummary {
  id: string;
  name: string;
}

interface EdaResponse {
  dataset_id: string;
  dataset_name: string;
  total_records: number;
  severity_distribution: Array<{ severity: string; count: number; percentage: number }>;
  missing_values: Array<{ column: string; missing_count: number; missing_pct: number }>;
  cross_tabulations: Record<string, Array<{ category: string; Minor: number; Serious: number; Fatal: number; total: number }>>;
  disclaimer: string;
}

const SEVERITY_COLORS: Record<string, string> = {
  Minor: "#10b981",
  Serious: "#f59e0b",
  Fatal: "#f43f5e",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#14222E",
  borderColor: "#243A4E",
  color: "#F2F4F5",
  borderRadius: "0.5rem",
  fontSize: "12px",
};

export function AnalysisPage() {
  const { data: datasets } = useQuery({
    queryKey: ["datasets"],
    queryFn: () => apiRequest<DatasetSummary[]>("/datasets"),
  });
  const [selectedDs, setSelectedDs] = useState<string>("");
  const dsId = selectedDs || datasets?.[0]?.id || "";
  const [dim, setDim] = useState<string>("weather_conditions");

  const { data: eda, isLoading, error } = useQuery({
    queryKey: ["eda", dsId],
    queryFn: () => apiRequest<EdaResponse>(`/datasets/${dsId}/analysis`),
    enabled: !!dsId,
  });

  if (!datasets || datasets.length === 0) {
    return (
      <div>
        <PageHeader title="Exploratory Data Analysis" />
        <EmptyState title="No datasets available" description="Upload a dataset first to inspect exploratory distributions." />
      </div>
    );
  }

  const availableDims = eda ? Object.keys(eda.cross_tabulations || {}) : [];
  const activeDim = availableDims.includes(dim) ? dim : availableDims[0] || "";
  const ctData = activeDim && eda ? eda.cross_tabulations[activeDim] || [] : [];
  const sevData = eda?.severity_distribution || [];

  return (
    <div>
      <PageHeader
        title="Exploratory Data Analysis"
        subtitle="Real distributions, missing-value profiles, and severity cross-tabulations."
        actions={
          <select
            aria-label="Select dataset for exploratory analysis"
            value={dsId}
            onChange={(e) => setSelectedDs(e.target.value)}
            className="rs-select text-xs"
          >
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        }
      />

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorAlert message={(error as Error).message} />
      ) : eda ? (
        <div className="space-y-6">
          <div className="rs-card p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F2F4F5]">
                Severity Cross-Tabulation by Feature ({eda.total_records.toLocaleString()} records)
              </h2>
              {availableDims.length > 0 && (
                <select
                  aria-label="Select cross-tabulation feature"
                  value={activeDim}
                  onChange={(e) => setDim(e.target.value)}
                  className="rs-select text-xs"
                >
                  {availableDims.map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              )}
            </div>

            {ctData.length === 0 ? (
              <EmptyState
                title="No cross-tabulation features available"
                description="This dataset does not have multi-category structural features for cross-tabulation. Select another dataset above or inspect the severity distribution below."
              />
            ) : (
              <div className="h-72 select-none">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ctData}>
                    <XAxis dataKey="category" stroke="#A7B1BA" fontSize={11} />
                    <YAxis stroke="#A7B1BA" fontSize={11} />
                    <Tooltip
                      cursor={{ fill: "rgba(56, 189, 248, 0.08)" }}
                      contentStyle={TOOLTIP_STYLE}
                    />
                    <Legend />
                    <Bar dataKey="Minor" stackId="a" fill="#10b981" isAnimationActive={false} />
                    <Bar dataKey="Serious" stackId="a" fill="#f59e0b" isAnimationActive={false} />
                    <Bar dataKey="Fatal" stackId="a" fill="#f43f5e" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <p className="mt-3 text-[11px] text-[#9FB0BF]">{eda.disclaimer}</p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rs-card p-4">
              <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">
                Severity Distribution ({eda.total_records.toLocaleString()} records)
              </h2>
              {sevData.length === 0 ? (
                <EmptyState title="No severity counts" description="No severity labels were found for this dataset." />
              ) : (
                <div className="h-60 select-none">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sevData}>
                      <XAxis dataKey="severity" stroke="#9FB0BF" fontSize={11} />
                      <YAxis stroke="#9FB0BF" fontSize={11} />
                      <Tooltip
                        cursor={{ fill: "rgba(56, 189, 248, 0.08)" }}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                        {sevData.map((entry) => (
                          <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity] || "#38bdf8"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rs-card p-4">
              <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">Missing Values Profile</h2>
              {eda.missing_values.length === 0 ? (
                <div className="py-16 text-center text-xs text-[#9FB0BF]">
                  No missing values detected in this dataset.
                </div>
              ) : (
                <div className="h-60 select-none">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={eda.missing_values}>
                      <XAxis dataKey="column" stroke="#9FB0BF" fontSize={10} />
                      <YAxis stroke="#9FB0BF" fontSize={11} />
                      <Tooltip
                        cursor={{ fill: "rgba(56, 189, 248, 0.08)" }}
                        contentStyle={TOOLTIP_STYLE}
                      />
                      <Bar dataKey="missing_count" fill="#38bdf8" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
