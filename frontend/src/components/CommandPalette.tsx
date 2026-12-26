import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";

export interface PaletteRoute {
  to: string;
  label: string;
  group: string;
  icon: React.ReactNode;
}

export function CommandPalette({
  open,
  onClose,
  routes,
}: {
  open: boolean;
  onClose: () => void;
  routes: PaletteRoute[];
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.group.toLowerCase().includes(q) ||
        r.to.toLowerCase().includes(q)
    );
  }, [query, routes]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        navigate(filtered[activeIndex].to);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIndex, navigate, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-4 pt-20 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation command palette"
      onClick={onClose}
    >
      <div
        className="rs-card rs-page-enter w-full max-w-lg overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-[#243A4E] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[#9FB0BF]" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, route, or tool..."
            aria-label="Search navigation routes"
            className="w-full bg-transparent text-sm text-[#F2F4F5] placeholder:text-[#6E8294] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick navigation"
            className="rounded p-1 text-[#9FB0BF] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-72 overflow-y-auto p-2" role="listbox" aria-label="Navigation destinations">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-[#9FB0BF]">
              No matching routes found.
            </li>
          ) : (
            filtered.map((item, idx) => (
              <li key={item.to}>
                <button
                  type="button"
                  role="option"
                  aria-selected={idx === activeIndex}
                  onClick={() => {
                    navigate(item.to);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    idx === activeIndex
                      ? "bg-[#E04F45]/15 text-[#F2F4F5]"
                      : "text-[#9FB0BF] hover:bg-[#1B2D3D]/60 hover:text-[#F2F4F5]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span className="font-medium">{item.label}</span>
                  </span>
                  <span className="text-[11px] text-[#6E8294]">{item.group}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
