import React, { useEffect, useMemo, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Activity,
  BarChart3,
  BookOpen,
  Camera,
  Database,
  FileSpreadsheet,
  FileText,
  History,
  Images,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { CommandPalette, PaletteRoute } from "./CommandPalette";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles?: Array<"ADMIN" | "ANALYST" | "VIEWER">;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: "Overview",
    items: [{ to: "/dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> }],
  },
  {
    heading: "Prediction & XAI",
    items: [
      { to: "/prediction", label: "Severity Prediction", icon: <Activity className="h-4 w-4" />, roles: ["ADMIN", "ANALYST"] },
      { to: "/simulator", label: "What-If Simulator", icon: <Sliders className="h-4 w-4" />, roles: ["ADMIN", "ANALYST"] },
      { to: "/batch-prediction", label: "Batch Prediction", icon: <FileSpreadsheet className="h-4 w-4" />, roles: ["ADMIN", "ANALYST"] },
      { to: "/explainability/shap", label: "SHAP Explainability", icon: <Sparkles className="h-4 w-4" /> },
    ],
  },
  {
    heading: "Computer Vision",
    items: [
      { to: "/images", label: "Accident Intelligence", icon: <Camera className="h-4 w-4" /> },
      { to: "/gallery", label: "Grad-CAM Studio", icon: <Images className="h-4 w-4" /> },
    ],
  },
  {
    heading: "Data & Models",
    items: [
      { to: "/datasets", label: "Dataset Intelligence", icon: <Database className="h-4 w-4" /> },
      { to: "/analysis", label: "EDA & Quality", icon: <BarChart3 className="h-4 w-4" /> },
      { to: "/hotspots", label: "Hotspot Analytics", icon: <MapPin className="h-4 w-4" /> },
      { to: "/models/training", label: "Model Training", icon: <Layers className="h-4 w-4" />, roles: ["ADMIN", "ANALYST"] },
      { to: "/models/registry", label: "Model Registry", icon: <Layers className="h-4 w-4" /> },
      { to: "/models", label: "Models & Ablation", icon: <Layers className="h-4 w-4" /> },
      { to: "/experiments", label: "Experiment History", icon: <History className="h-4 w-4" /> },
    ],
  },
  {
    heading: "Reporting & System",
    items: [
      { to: "/reports", label: "Report Studio", icon: <FileText className="h-4 w-4" /> },
      { to: "/research", label: "Research Hub", icon: <BookOpen className="h-4 w-4" /> },
      { to: "/settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
      { to: "/admin/users", label: "Administration", icon: <Shield className="h-4 w-4" />, roles: ["ADMIN"] },
    ],
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem("roadsafe_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });
  const location = useLocation();

  useEffect(() => {
    try {
      localStorage.setItem("roadsafe_sidebar_collapsed", String(collapsed));
    } catch {
      // ignore storage failure
    }
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const paletteRoutes = useMemo<PaletteRoute[]>(() => {
    const list: PaletteRoute[] = [];
    for (const group of NAV_GROUPS) {
      for (const item of group.items) {
        if (!item.roles || (user && item.roles.includes(user.role))) {
          list.push({ to: item.to, label: item.label, group: group.heading, icon: item.icon });
        }
      }
    }
    return list;
  }, [user]);

  const breadcrumbs = location.pathname
    .split("/")
    .filter(Boolean)
    .map((seg) => seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));

  return (
    <div className="flex min-h-screen bg-[#0D151D] text-[#F2F4F5]">
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} routes={paletteRoutes} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[#E04F45] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#243A4E] bg-[#14222E] transition-all duration-200 lg:static lg:translate-x-0 ${
          collapsed ? "w-64 lg:w-16" : "w-64"
        } ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#243A4E] px-3.5">
          <Link to="/" className={`flex items-center gap-2.5 ${collapsed ? "lg:mx-auto" : ""}`} title="RoadSafe AI Home">
            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-[#E04F45]" />
            <div className={collapsed ? "lg:hidden" : ""}>
              <div className="text-sm font-bold tracking-wider uppercase text-[#F2F4F5]">
                RoadSafe <span className="text-[#E04F45]">AI</span>
              </div>
              <div className="text-[10px] text-[#9FB0BF]">Analytics &amp; XAI Platform</div>
            </div>
          </Link>
          <button
            type="button"
            className="hidden rounded p-1 text-[#9FB0BF] hover:bg-[#1B2D3D] hover:text-white lg:inline-flex"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button
            type="button"
            className="rounded p-1 text-[#9FB0BF] hover:text-white lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter(
              (item) => !item.roles || (user && item.roles.includes(user.role))
            );
            if (visible.length === 0) return null;
            return (
              <div key={group.heading}>
                <div className={`mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-[#9FB0BF]/75 ${collapsed ? "lg:hidden" : ""}`}>
                  {group.heading}
                </div>
                <div className="space-y-0.5">
                  {visible.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/models"}
                      onClick={() => setOpen(false)}
                      title={item.label}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                          collapsed ? "lg:justify-center lg:px-2" : ""
                        } ${
                          isActive
                            ? "border border-[#E04F45]/40 bg-[#E04F45]/15 text-white"
                            : "text-[#9FB0BF] hover:bg-[#1B2D3D] hover:text-[#F2F4F5]"
                        }`
                      }
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span className={collapsed ? "lg:hidden" : ""}>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[#243A4E] p-3">
          <div className={`mb-2 rounded-lg border border-[#243A4E]/80 bg-[#0D151D] px-3 py-2 ${collapsed ? "lg:hidden" : ""}`}>
            <div className="truncate text-xs font-medium text-[#F2F4F5]">{user?.full_name}</div>
            <div className="truncate text-[11px] text-[#9FB0BF]">{user?.email}</div>
            <div className="mt-1.5 inline-block rounded border border-[#E04F45]/30 bg-[#E04F45]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#F2A09A]">
              {user?.role}
            </div>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            title="Sign Out"
            aria-label="Sign Out"
            className="rs-btn-secondary flex w-full items-center justify-center gap-2 px-3 py-1.5 text-xs"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span className={collapsed ? "lg:hidden" : ""}>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#243A4E] bg-[#14222E]/90 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-[#243A4E] p-1.5 text-[#9FB0BF] hover:text-white lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <nav aria-label="Breadcrumb" className="text-xs text-[#9FB0BF]">
              <span>RoadSafe AI</span>
              {breadcrumbs.map((b, i) => (
                <span key={i}>
                  {" "}
                  / <span className="font-medium text-[#F2F4F5]">{b}</span>
                </span>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Quick navigation (Ctrl+K)"
              className="rs-btn-secondary hidden items-center gap-2 px-2.5 py-1 text-xs text-[#9FB0BF] sm:inline-flex"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quick Jump</span>
              <kbd className="rounded border border-[#243A4E] bg-[#0D151D] px-1 text-[10px] text-[#9FB0BF]">Ctrl+K</kbd>
            </button>
            <Link to="/reports" className="hidden text-xs font-medium text-[#38BDF8] hover:underline sm:inline">
              Report Studio
            </Link>
            <Link to="/" className="text-xs text-[#9FB0BF] hover:text-[#F2F4F5]">
              Public Home
            </Link>
          </div>
        </header>

        <main key={location.pathname} id="main-content" tabIndex={-1} className="rs-page-enter mx-auto w-full max-w-7xl min-w-0 flex-1 overflow-x-hidden p-4 pb-20 focus:outline-none lg:p-6 lg:pb-6">
          {children}
        </main>

        <nav
          aria-label="Mobile primary navigation"
          className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-[#243A4E] bg-[#14222E]/95 py-1.5 backdrop-blur-sm lg:hidden"
        >
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${isActive ? "text-[#E04F45]" : "text-[#9FB0BF]"}`
            }
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            <span>Dashboard</span>
          </NavLink>
          {user && (user.role === "ADMIN" || user.role === "ANALYST") && (
            <NavLink
              to="/prediction"
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${isActive ? "text-[#E04F45]" : "text-[#9FB0BF]"}`
              }
            >
              <Activity className="h-4 w-4" aria-hidden="true" />
              <span>Predict</span>
            </NavLink>
          )}
          <NavLink
            to="/images"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${isActive ? "text-[#E04F45]" : "text-[#9FB0BF]"}`
            }
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Images</span>
          </NavLink>
          <NavLink
            to="/reports"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${isActive ? "text-[#E04F45]" : "text-[#9FB0BF]"}`
            }
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Reports</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium text-[#9FB0BF]"
            aria-label="More navigation routes"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            <span>Menu</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
