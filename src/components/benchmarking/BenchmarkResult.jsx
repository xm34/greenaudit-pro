import React from "react";
import { benchmark } from "@/lib/benchmarks";

/** The building's energy use per square foot next to the published figure for its property type. */
export default function BenchmarkResult({ audit }) {
  const b = benchmark(audit);
  if (!b) {
    return <p className="text-sm text-slate-600">Add the floor area and a year of utility bills to see how this building compares.</p>;
  }
  const own = parseFloat(audit?.benchmarking_data?.peer_median_eui) || 0;
  const peer = b.peer?.site || own;
  const percent = peer ? Math.round((b.eui.site / peer - 1) * 100) : null;
  const max = Math.max(b.eui.site, peer) || 1;
  const bars = [
    { label: "This building", value: b.eui.site, color: "bg-emerald-600" },
    peer && { label: b.peer ? `U.S. ${b.reference.measure}, ${b.peer.name.toLowerCase()}` : "Your comparison figure", value: peer, color: "bg-slate-400" },
  ].filter(Boolean);
  return (
    <div className="space-y-4">
      {percent !== null && (
        <p className="text-slate-900">
          {percent === 0
            ? "This building uses about the same energy per square foot as"
            : <>This building uses <strong>{Math.abs(percent)}% {percent > 0 ? "more" : "less"}</strong> energy per square foot than</>}{" "}
          {b.peer ? `the U.S. ${b.reference.measure} for its type.` : "your comparison figure."}
        </p>
      )}
      <div className="space-y-3">
        {bars.map((bar) => (
          <div key={bar.label}>
            <div className="flex justify-between text-sm text-slate-700 mb-1">
              <span>{bar.label}</span>
              <span className="font-semibold">{bar.value.toFixed(1)} kBtu/ft² a year</span>
            </div>
            <div className="h-3 bg-slate-100 rounded">
              <div className={`h-3 rounded ${bar.color}`} style={{ width: `${(bar.value / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        Site energy from the audit's bills. Source energy, which includes losses at the power plant: {b.eui.source.toFixed(1)} kBtu/ft² a year
        {b.peer?.source ? ` (U.S. median ${b.peer.source.toFixed(1)})` : ""}.
        {b.reference && <> Comparison from <a className="underline" href={b.reference.url} target="_blank" rel="noreferrer">{b.reference.name}</a>. National figure, not adjusted for climate or hours.</>}
      </p>
    </div>
  );
}
