import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest, ApiError } from "../lib/api";
import { ErrorAlert, LoadingSkeleton, NoticeAlert, PageHeader, StatusBadge } from "../components/UiPrimitives";

interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
}

interface AuditItem {
  id: string;
  action: string;
  resource_type: string;
  user_id?: string;
  created_at: string;
}

type AdminTab = "users" | "audit" | "system";

function tabFromPath(pathname: string): AdminTab {
  if (pathname.endsWith("/audit")) return "audit";
  if (pathname.endsWith("/system")) return "system";
  return "users";
}

export function AdminPage() {
  const qc = useQueryClient();
  const location = useLocation();
  const [tab, setTab] = useState<AdminTab>(() => tabFromPath(location.pathname));
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("ANALYST");
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setTab(tabFromPath(location.pathname));
  }, [location.pathname]);

  const { data: users, isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => apiRequest<AdminUser[]>("/users"),
  });

  const { data: auditLogs } = useQuery({
    queryKey: ["admin-audit"],
    queryFn: () => apiRequest<AuditItem[]>("/admin/audit-logs?limit=25"),
  });

  const { data: sysInfo } = useQuery({
    queryKey: ["admin-system"],
    queryFn: () => apiRequest<Record<string, unknown>>("/admin/system"),
  });

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setNotice(null);
    try {
      await apiRequest("/users", {
        method: "POST",
        body: JSON.stringify({ email, full_name: fullName, password, role }),
      });
      setEmail("");
      setFullName("");
      setPassword("");
      setNotice("User account created successfully.");
      await qc.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : "Failed to create user");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Administration"
        subtitle="Manage RBAC user accounts, audit logs, and runtime configuration."
        actions={
          <div className="flex gap-1.5" role="tablist" aria-label="Administration sections">
            {([
              { id: "users", label: "Users" },
              { id: "audit", label: "Audit Logs" },
              { id: "system", label: "System Info" },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={tab === t.id ? "rs-btn-primary px-3 py-1.5 text-xs" : "rs-btn-secondary px-3 py-1.5 text-xs"}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      {err && <ErrorAlert message={err} />}
      {notice && <NoticeAlert message={notice} />}

      {tab === "users" && (
        <div className="space-y-6">
          <form onSubmit={handleCreateUser} className="rs-card grid gap-3 p-4 sm:grid-cols-5">
            <input type="email" required aria-label="User email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="rs-input" />
            <input type="text" required aria-label="Full name" placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="rs-input" />
            <input type="password" required minLength={8} aria-label="Password" placeholder="Password (min 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="rs-input" />
            <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="rs-select">
              <option value="ADMIN">ADMIN</option>
              <option value="ANALYST">ANALYST</option>
              <option value="VIEWER">VIEWER</option>
            </select>
            <button type="submit" className="rs-btn-primary px-3 py-2 text-xs">
              Create User
            </button>
          </form>

          <div className="rs-card p-4">
            <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">Registered Users</h2>
            {isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : (
              <div className="rs-table-wrap">
                <table className="rs-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users?.map((u) => (
                      <tr key={u.id}>
                        <td className="font-medium">{u.full_name}</td>
                        <td className="text-[#A7B1BA]">{u.email}</td>
                        <td><StatusBadge status={u.role} /></td>
                        <td><StatusBadge status={u.is_active ? "ACTIVE" : "INACTIVE"} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="rs-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">Recent Audit Events</h2>
          <div className="rs-table-wrap">
            <table className="rs-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Resource</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs?.map((a) => (
                  <tr key={a.id}>
                    <td className="font-mono text-[#38BDF8]">{a.action}</td>
                    <td>{a.resource_type}</td>
                    <td className="text-[#A7B1BA]">{new Date(a.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "system" && sysInfo && (
        <div className="rs-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-[#F2F4F5]">Runtime Configuration</h2>
          <pre className="overflow-x-auto rounded-lg bg-[#101820] p-4 text-xs text-[#A7B1BA]">
            {JSON.stringify(sysInfo, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
