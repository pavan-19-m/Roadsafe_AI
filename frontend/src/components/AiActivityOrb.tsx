import { AlertCircle, CheckCircle2 } from "lucide-react";

export type AiActivityState =
  | "working"
  | "searching"
  | "analysing"
  | "solving"
  | "connecting"
  | "generating"
  | "completed"
  | "failed";

const STATE_META: Record<
  AiActivityState,
  { label: string; ring: string; dot: string; bg: string }
> = {
  working: {
    label: "Working",
    ring: "border-[#38BDF8]/60",
    dot: "bg-[#38BDF8]",
    bg: "bg-[#38BDF8]/10",
  },
  searching: {
    label: "Searching",
    ring: "border-sky-400/70",
    dot: "bg-sky-400",
    bg: "bg-sky-400/10",
  },
  analysing: {
    label: "Analysing",
    ring: "border-[#E04F45]/75",
    dot: "bg-[#E04F45]",
    bg: "bg-[#E04F45]/10",
  },
  solving: {
    label: "Solving",
    ring: "border-amber-400/70",
    dot: "bg-amber-400",
    bg: "bg-amber-400/10",
  },
  connecting: {
    label: "Connecting",
    ring: "border-cyan-400/70",
    dot: "bg-cyan-400",
    bg: "bg-cyan-400/10",
  },
  generating: {
    label: "Generating",
    ring: "border-[#E04F45]/80",
    dot: "bg-[#E04F45]",
    bg: "bg-[#E04F45]/10",
  },
  completed: {
    label: "Completed",
    ring: "border-emerald-400/70",
    dot: "bg-emerald-400",
    bg: "bg-emerald-500/10",
  },
  failed: {
    label: "Failed",
    ring: "border-red-400/80",
    dot: "bg-red-400",
    bg: "bg-red-500/10",
  },
};

export function AiActivityOrb({
  state,
  detail,
  compact = false,
}: {
  state: AiActivityState;
  detail?: string;
  compact?: boolean;
}) {
  const meta = STATE_META[state];
  const isTerminal = state === "completed" || state === "failed";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${meta.label}${detail ? `: ${detail}` : ""}`}
      className={`flex items-center gap-3 rounded-xl border border-[#243A4E] ${meta.bg} ${
        compact ? "px-3 py-2" : "px-4 py-3"
      }`}
    >
      <div className={`relative flex shrink-0 items-center justify-center ${compact ? "h-8 w-8" : "h-10 w-10"}`} aria-hidden="true">
        {state === "completed" ? (
          <CheckCircle2 className="h-6 w-6 text-emerald-400" />
        ) : state === "failed" ? (
          <AlertCircle className="h-6 w-6 text-red-400" />
        ) : (
          <>
            <span className={`rs-orb-spin absolute inset-0 rounded-full border-2 border-dotted ${meta.ring}`} />
            <span className={`rs-orb-spin-reverse absolute inset-1.5 rounded-full border border-dashed ${meta.ring}`} />
            <span className={`rs-orb-pulse h-2.5 w-2.5 rounded-full ${meta.dot} shadow-sm`} />
          </>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#F2F4F5]">
            {meta.label}
          </span>
          {!isTerminal && (
            <span className="text-[10px] font-medium text-[#9FB0BF]">Live</span>
          )}
        </div>
        {detail && <p className="truncate text-xs text-[#A7B1BA]">{detail}</p>}
      </div>
    </div>
  );
}
