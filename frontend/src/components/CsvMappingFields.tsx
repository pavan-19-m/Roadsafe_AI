import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

export interface CsvMapping {
  aliases: Record<string, string>;
  categories: Record<string, Record<string, string>>;
  scales: Record<string, number>;
  labels: Record<string, string>;
  target: string | null;
  confirmed_injury_semantics: boolean;
}
interface Column { name: string; values: string[]; distinct: number }
const aliases: Record<string, string> = {
  weather: "weather_conditions", weather_condition: "weather_conditions", vehicles: "number_of_vehicles_involved",
  vehicles_involved: "number_of_vehicles_involved", lighting: "light_conditions", speed: "speed_kmh",
};
const canonical = [...new Set(Object.values(aliases)), "surface", "road_type", "lanes", "traffic_signal", "hour"];
const normalize = (name: string) => name.trim().toLowerCase().replaceAll(/[^a-z0-9]+/g, "_");

export function readMapping(form: HTMLFormElement): CsvMapping {
  const data = new FormData(form);
  const json = (name: string) => JSON.parse(String(data.get(name) || "{}"));
  const entries = (prefix: string) => Object.fromEntries([...data.entries()]
    .filter(([key, value]) => key.startsWith(prefix) && value).map(([key, value]) => [key.slice(prefix.length), String(value)]));
  const target = String(data.get("target") || "").trim() || null;
  const mappedAliases = { ...entries("alias:"), ...json("aliases") };
  if (target) delete mappedAliases[target];
  return {
    aliases: mappedAliases, categories: json("categories"),
    scales: { ...Object.fromEntries(Object.entries(entries("scale:")).map(([key, value]) => [mappedAliases[key] || key.toLowerCase(), Number(value)])), ...json("scales") },
    labels: { ...entries("label:"), ...json("labels") }, target, confirmed_injury_semantics: data.has("injury-semantics"),
  };
}

export function CsvMappingFields({ file, modelFeatures = [] }: { file?: File | null; modelFeatures?: string[] }) {
  const [target, setTarget] = useState("");
  const [columns, setColumns] = useState<Column[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    setColumns([]); setTarget(""); setError("");
    if (!file) return;
    let current = true;
    const body = new FormData(); body.append("file", file);
    void apiRequest<{ columns: Column[] }>("/datasets/inspect-upload", { method: "POST", body }).then(({ columns }) => {
      if (!current) return;
      setColumns(columns);
      setTarget(columns.find((column) => ["accident_severity", "severity", "injury_severity", "target"].includes(normalize(column.name)))?.name ?? "");
    }).catch((failure: Error) => { if (current) setError(failure.message); });
    return () => { current = false; };
  }, [file]);

  return (
    <details className="rounded-lg border border-[#243A4E] bg-[#0D151D] p-3 text-xs text-[#F2F4F5]" open={columns.length > 0 ? true : undefined}>
      <summary className="cursor-pointer font-medium text-[#9FB0BF] hover:text-[#F2F4F5]">
        Schema &amp; Target Column Mapping
      </summary>
      <div className="mt-3 space-y-3">
        {error && <p role="alert" className="text-[#E04F45]">{error}</p>}
        <label className="block text-[#9FB0BF]">
          Injury target column{" "}
          {columns.length ? (
            <select name="target" className="rs-select ml-2" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">No explicit target</option>
              {columns.map(({ name }) => <option key={name}>{name}</option>)}
            </select>
          ) : (
            <input name="target" value={target} onChange={(e) => setTarget(e.target.value)} className="rs-input ml-2" />
          )}
        </label>
        {columns.filter(({ name }) => name !== target).map(({ name }) => (
          <div className="flex flex-wrap items-center gap-2" key={name}>
            <label className="text-[#9FB0BF]">
              {name} &rarr;{" "}
              <input
                name={`alias:${name}`}
                list="roadsafe-features"
                defaultValue={aliases[normalize(name)] || ""}
                className="rs-input ml-1"
                placeholder="Keep original name"
              />
            </label>
            <label className="text-[#9FB0BF]">
              Unit factor{" "}
              <input className="rs-input ml-1 w-24" type="number" step="any" min="0.00000001" name={`scale:${name}`} placeholder="1" />
            </label>
          </div>
        ))}
        <datalist id="roadsafe-features">
          {[...new Set([...canonical, ...modelFeatures])].map((name) => <option key={name} value={name} />)}
        </datalist>
        {target && (
          <div className="space-y-2 border-t border-[#243A4E] pt-2">
            <div className="flex flex-wrap gap-2">
              {columns.find(({ name }) => name === target)?.values.map((value) => (
                <label className="inline-flex items-center gap-1 text-[#9FB0BF]" key={`${target}:${value}`}>
                  {value} &rarr;
                  <select name={`label:${value}`} className="rs-select">
                    <option value="">Use documented label</option>
                    {["Minor", "Serious", "Fatal"].map((label) => <option key={label}>{label}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <label className="flex items-start gap-2 text-[#F2F4F5]">
              <input type="checkbox" name="injury-semantics" required className="mt-0.5" />
              <span>Confirm compatible Minor, Serious and Fatal injury definitions and review column names and units.</span>
            </label>
          </div>
        )}
        <details className="pt-1">
          <summary className="cursor-pointer text-[11px] text-[#9FB0BF]">Expert mapping overrides (JSON)</summary>
          <div className="mt-2 space-y-2">
            {([["aliases", "Column aliases"], ["categories", "Category aliases"], ["scales", "Unit multipliers"], ["labels", "Label aliases"]] as const)
              .map(([field, label]) => (
                <label className="block text-[#9FB0BF]" key={field}>
                  {label}
                  <textarea name={field} className="rs-input mt-1 w-full font-mono" placeholder="{}" />
                </label>
              ))}
          </div>
        </details>
      </div>
    </details>
  );
}
