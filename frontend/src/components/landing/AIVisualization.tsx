import React, { Suspense, lazy, useEffect, useState } from "react";

const LazyPipelineScene = lazy(() =>
  import("../../scenes/ModelPipelineScene").then((m) => ({ default: m.ModelPipelineScene }))
);

const STAGES_2D = [
  "ACCIDENT DATA",
  "PREPROCESSING",
  "FEATURE REPRESENTATION",
  "HYBRID AI MODEL (HAKA)",
  "SEVERITY PREDICTION",
  "EXPLAINABILITY (SHAP / GRAD-CAM)",
];

class PipelineErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function PipelineFallback2D() {
  return (
    <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      {STAGES_2D.map((stage, i) => (
        <div key={stage} className="rs-card p-4">
          <div className="font-mono text-[10px] text-[#E04F45]">0{i + 1}</div>
          <div className="mt-1 text-xs font-semibold text-[#F2F4F5]">{stage}</div>
        </div>
      ))}
    </div>
  );
}

export function AIVisualization() {
  const [desktop3D, setDesktop3D] = useState(false);

  useEffect(() => {
    const isDesktop = window.innerWidth >= 768;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isDesktop || reduced) return;
    try {
      const c = document.createElement("canvas");
      setDesktop3D(!!(c.getContext("webgl2") || c.getContext("webgl")));
    } catch {
      setDesktop3D(false);
    }
  }, []);

  return (
    <section className="border-t border-[#253A4D]/60 bg-[#101820] py-24">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="text-xs font-semibold tracking-[0.2em] uppercase text-[#E04F45]">
          03 / Pipeline Architecture
        </div>
        <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#F2F4F5] sm:text-4xl">
          Every prediction has a process.
        </h2>
        <p className="mt-3 max-w-2xl text-sm text-[#A7B1BA]">
          From raw incident attributes to leakage-guarded preprocessing, hybrid HAKA representation learning,
          and post-hoc Shapley attribution.
        </p>

        {desktop3D ? (
          <PipelineErrorBoundary fallback={<PipelineFallback2D />}>
            <div className="mt-10 h-80 w-full overflow-hidden rounded-xl border border-[#253A4D] bg-[#101820]">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-xs text-[#A7B1BA]">
                    Loading 3D pipeline...
                  </div>
                }
              >
                <LazyPipelineScene />
              </Suspense>
            </div>
          </PipelineErrorBoundary>
        ) : (
          <PipelineFallback2D />
        )}
      </div>
    </section>
  );
}
