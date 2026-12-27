import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeAll } from "vitest";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { AuthProvider } from "../lib/auth";
import { Layout } from "../components/Layout";
import { LoginPage } from "../pages/LoginPage";
import { AiActivityOrb } from "../components/AiActivityOrb";
import { AnalysisPage } from "../pages/AnalysisPage";
import { ExperimentsPage } from "../pages/ExperimentsPage";
import { ModelsPage } from "../pages/ModelsPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ShapReasoningReport, ShapReasoningData } from "../components/ShapReasoningReport";

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe("RoadSafe AI 3D Landing Page", () => {
  it("renders hero, Grad-CAM showcase, and model section without WebGL", async () => {
    render(<App />);
    expect(await screen.findByText(/Predicting Severity\./i)).toBeInTheDocument();
    expect(screen.getByText(/Beyond the prediction\. Understand the incident\./i)).toBeInTheDocument();
    expect(screen.getByText("PREDICT")).toBeInTheDocument();
    expect(screen.getByText("VISUALISE")).toBeInTheDocument();
    expect(screen.getByText("EXPLAIN")).toBeInTheDocument();
    expect(screen.getByText("CONNECT")).toBeInTheDocument();
    expect(screen.queryByText(/MoRTH/i)).not.toBeInTheDocument();
    expect(screen.getByText(/See what the model sees\./i)).toBeInTheDocument();
    expect(screen.getByText(/Four models\. One comparative study\./i)).toBeInTheDocument();
  });
});

describe("LoginPage & Authentication UI", () => {
  it("renders login form and toggles registration mode", () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByText("RoadSafe AI")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sign In/i })).toBeInTheDocument();
    const registerBtn = screen.getByRole("button", { name: /Register Account/i });
    fireEvent.click(registerBtn);
    expect(screen.getByText(/Full Name/i)).toBeInTheDocument();
  });
  it("syncs registration mode from /register URL and has empty initial credentials", () => {
    render(
      <MemoryRouter initialEntries={["/register"]}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
    expect((screen.getByLabelText(/Email/i) as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText(/^Password$/i) as HTMLInputElement).value).toBe("");
  });

  it("uses pl-10 icon spacing and toggles password visibility cleanly", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );
    const emailInput = screen.getByLabelText(/Email/i);
    const pwdInput = screen.getByLabelText(/^Password$/i) as HTMLInputElement;
    expect(emailInput.className).toContain("pl-10");
    expect(pwdInput.className).toContain("pl-10");
    expect(pwdInput.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: /Show password/i }));
    expect(pwdInput.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: /Hide password/i }));
    expect(pwdInput.type).toBe("password");
  });
});

describe("Application Shell & Grouped Navigation", () => {
  it("renders grouped navigation sections, skip link, Report Studio, collapsible sidebar, and mobile nav", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AuthProvider>
          <Layout>
            <div>Dashboard Content</div>
          </Layout>
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Skip to main content/i)).toBeInTheDocument();
    expect(screen.getByText(/Prediction & XAI/i)).toBeInTheDocument();
    expect(screen.getByText(/Computer Vision/i)).toBeInTheDocument();
    expect(screen.getByText(/Data & Models/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Report Studio/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Research Paper Studio/i)).not.toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /Mobile primary navigation/i })).toBeInTheDocument();
    const collapseBtn = screen.getByRole("button", { name: /Collapse sidebar/i });
    fireEvent.click(collapseBtn);
    expect(screen.getByRole("button", { name: /Expand sidebar/i })).toBeInTheDocument();
  });
});

describe("AiActivityOrb Component", () => {
  it("renders accessible status labels for active, completed, and failed states", () => {
    const { rerender } = render(<AiActivityOrb state="analysing" detail="Computing SHAP values" />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Analysing: Computing SHAP values");
    rerender(<AiActivityOrb state="completed" detail="Finished" />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Completed: Finished");
    rerender(<AiActivityOrb state="failed" detail="Network error" />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Failed: Network error");
  });
});

describe("Direct URL Protection", () => {
  it("redirects unauthenticated direct navigation to /dashboard onto /login", async () => {
    window.history.pushState({}, "", "/dashboard");
    render(<App />);
    expect(await screen.findByRole("button", { name: /Sign In/i })).toBeInTheDocument();
  });
});

describe("ShapReasoningReport Component", () => {
  it("renders all 8 human-readable reasoning sections (A-H)", () => {
    const sampleReport: ShapReasoningData = {
      A_predicted_severity: {
        predicted_class: "Serious",
        probabilities: { Minor: 0.22, Serious: 0.65, Fatal: 0.13 },
        model_name: "Proposed HAKA",
        model_type: "haka",
        scope: "Local Prediction",
      },
      B_main_factors_influencing_prediction: {
        concise_rationale: "Proposed HAKA assigned Serious (65.0%).",
        factors: [
          {
            feature: "light conditions Darkness - lights lit",
            summary: "Feature 'light conditions' increases Serious likelihood (+0.1420).",
            direction: "increases",
            raw_value: 0.142,
          },
        ],
      },
      C_driver_related_factors: ["Not available in the input data."],
      D_road_related_factors: ["Road surface: Dry."],
      E_environmental_factors: ["Lighting: Darkness - lights lit."],
      F_vehicle_and_safety_factors: {
        vehicle_factors: ["Vehicles involved: 2."],
        safety_equipment_factors: ["Helmet and seatbelt usage: Not available in the input data."],
      },
      G_what_the_model_cannot_determine: [
        "SHAP explains model behavior, not actual accident causation.",
      ],
      H_technical_explanation: {
        explainer: "KernelExplainer",
        raw_shap_values: [{ feature: "light_conditions", shap_value: 0.142 }],
      },
    };

    render(<ShapReasoningReport report={sampleReport} />);
    expect(screen.getAllByText(/Proposed HAKA/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/B\. Main Factors Influencing the Prediction/i)).toBeInTheDocument();
    expect(screen.getByText(/C\. Driver-Related Factors/i)).toBeInTheDocument();
    expect(screen.getByText(/D\. Road-Related Factors/i)).toBeInTheDocument();
    expect(screen.getByText(/E\. Environmental Factors/i)).toBeInTheDocument();
    expect(screen.getByText(/F\. Vehicle and Safety Factors/i)).toBeInTheDocument();
    expect(screen.getByText(/G\. What the Model Cannot Determine/i)).toBeInTheDocument();
    expect(screen.getByText(/H\. Technical Explanation/i)).toBeInTheDocument();
  });
});

describe("AnalysisPage Empty Cross-Tabulation Handling", () => {
  it("renders an honest empty state instead of a blank chart when cross_tabulations is empty", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/datasets/") && url.includes("/analysis")) {
        return new Response(
          JSON.stringify({
            dataset_id: "ds-1",
            dataset_name: "Minimal Dataset",
            total_records: 4,
            severity_distribution: [
              { severity: "Minor", count: 0, percentage: 0 },
              { severity: "Serious", count: 0, percentage: 0 },
              { severity: "Fatal", count: 4, percentage: 100 },
            ],
            missing_values: [],
            cross_tabulations: {},
            disclaimer: "Exploratory statistics only.",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/datasets")) {
        return new Response(JSON.stringify([{ id: "ds-1", name: "Minimal Dataset" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ detail: "Not found" }), { status: 404 });
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AnalysisPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText(/No cross-tabulation features available/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Severity Distribution/i })).toBeInTheDocument();
    fetchSpy.mockRestore();
  });
});

describe("ExperimentsPage Readable Job History & Recovery", () => {
  it("renders readable job summaries, status filters, expandable technical details, and recovery panel", async () => {
    localStorage.setItem("roadsafe_token", "test-token");
    localStorage.setItem(
      "roadsafe_user",
      JSON.stringify({ id: "u1", email: "admin@roadsafe.ai", full_name: "Admin", role: "ADMIN" })
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/auth/me")) {
        return new Response(
          JSON.stringify({ id: "u1", email: "admin@roadsafe.ai", full_name: "Admin", role: "ADMIN" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/mapping-diagnostics")) {
        return new Response(
          JSON.stringify({
            job_id: "job-fail-1",
            status: "FAILED",
            error_message: "CSV maps to fewer than half of the model inputs.",
            model_id: "m1",
            model_name: "Proposed HAKA",
            model_version: 4,
            required_features: [
              { name: "speed_kmh", type: "number", required: true },
              { name: "surface", type: "category", required: true },
            ],
            csv_columns: ["Speed_Limit_kmph", "Road_Surface"],
            current_mapping: { aliases: {}, categories: {}, scales: {}, target: null, labels: {}, confirmed_injury_semantics: false },
            matched_features: [],
            unmatched_features: ["speed_kmh", "surface"],
            coverage_ratio: 0,
            coverage_ok: false,
            suggested_aliases: { Speed_Limit_kmph: "speed_kmh", Road_Surface: "surface" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/models")) {
        return new Response(
          JSON.stringify([{ id: "m1", name: "Proposed HAKA", model_type: "haka", version: 4, status: "INACTIVE" }]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/training")) {
        return new Response(
          JSON.stringify([
            {
              id: "job-fail-1",
              model_type: "batch_shap",
              status: "FAILED",
              progress: 0,
              created_at: "2026-12-26T12:00:00Z",
              completed_at: "2026-12-26T12:00:02Z",
              configuration: { model_version: 4, rows: 1000, source_key: "datasets/secret.csv" },
              error_message: "CSV maps to fewer than half of the model inputs.",
              logs: ["Batch prediction queued.", "Worker failed: coverage < 50%"],
            },
            {
              id: "job-ok-1",
              model_type: "report_generation",
              status: "COMPLETED",
              progress: 1,
              created_at: "2026-12-26T11:00:00Z",
              completed_at: "2026-12-26T11:00:05Z",
              configuration: { title: "Complete System Report", report_type: "complete_system" },
              logs: ["Report generated."],
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/images/experiments")) {
        return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AuthProvider>
            <ExperimentsPage />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText("Batch SHAP Prediction")).toBeInTheDocument();
    expect(screen.getByText(/Report Generation — Complete System Report/i)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Failed \(1\)/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Completed \(1\)/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Completed \(1\)/i }));
    expect(screen.queryByText("Batch SHAP Prediction")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /Failed \(1\)/i }));
    expect(screen.getByText("Batch SHAP Prediction")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Configure Mapping & Resume/i }));
    expect(await screen.findByText(/Inspect & Map CSV Columns Before Resuming/i)).toBeInTheDocument();
    expect(screen.getByText(/Unmatched: speed_kmh, surface/i)).toBeInTheDocument();
    fetchSpy.mockRestore();
    localStorage.removeItem("roadsafe_token");
    localStorage.removeItem("roadsafe_user");
  });
});

describe("ModelsPage Registry Controls, Warnings & Confirmation", () => {
  it("shows active summary, licensing/weak-validation warnings, confirmation dialog for ADMIN, and read-only for VIEWER", async () => {
    localStorage.setItem("roadsafe_token", "test-token");
    localStorage.setItem(
      "roadsafe_user",
      JSON.stringify({ id: "u1", email: "admin@roadsafe.ai", full_name: "Admin", role: "ADMIN" })
    );
    const sampleModels = [
      {
        id: "lr-v3",
        name: "Logistic Regression",
        model_type: "logistic_regression",
        architecture: "LogisticRegression",
        version: 3,
        status: "ACTIVE",
        created_at: "2026-12-17T18:00:00Z",
        metrics: { accuracy: 0.2444, macro_f1: 0.2384, weighted_f1: 0.2384, test_samples: 90 },
      },
      {
        id: "lr-v2",
        name: "Logistic Regression",
        model_type: "logistic_regression",
        architecture: "LogisticRegression",
        version: 2,
        status: "INACTIVE",
        created_at: "2026-12-09T06:00:00Z",
        metrics: { accuracy: 0.3067, macro_f1: 0.2891, weighted_f1: 0.3268, test_samples: 3000 },
      },
      {
        id: "dmg-v2",
        name: "Vehicle Damage Severity",
        model_type: "vehicle_damage_resnet18",
        architecture: "ResNet18",
        version: 2,
        status: "ACTIVE",
        created_at: "2026-12-17T18:06:00Z",
        metrics: { accuracy: 0.3333, macro_f1: 0.1667, test_samples: 6 },
      },
    ];

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/auth/me")) {
        return new Response(localStorage.getItem("roadsafe_user"), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/models/ablation")) {
        return new Response(JSON.stringify({ available: false, results: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/models")) {
        return new Response(JSON.stringify(sampleModels), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AuthProvider>
            <ModelsPage mode="registry" />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText(/Current Active Versions by Family/i)).toBeInTheDocument();
    expect(screen.getByText(/2-column fixture schema/i)).toBeInTheDocument();
    expect(screen.getByText(/Unresolved external dataset licensing/i)).toBeInTheDocument();
    expect(screen.getByText(/Weak validation \(6 samples/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Activate$/i }));
    expect(await screen.findByText(/Activate Logistic Regression v2\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    unmount();

    // Verify VIEWER gets read-only access (no Activate/Deactivate/Rollback buttons)
    localStorage.setItem(
      "roadsafe_user",
      JSON.stringify({ id: "u2", email: "viewer@roadsafe.ai", full_name: "Viewer", role: "VIEWER" })
    );
    const qcViewer = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qcViewer}>
        <MemoryRouter>
          <AuthProvider>
            <ModelsPage mode="registry" />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(await screen.findByText(/Read-only access/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Activate$/i })).not.toBeInTheDocument();

    fetchSpy.mockRestore();
    localStorage.removeItem("roadsafe_token");
    localStorage.removeItem("roadsafe_user");
  });
});
