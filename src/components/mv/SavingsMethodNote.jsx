import React from "react";
import { CloudSun } from "lucide-react";
import { isRealWeather } from "@/lib/weather";

/** Says how the actual savings were worked out and how far to trust them. */
export default function SavingsMethodNote({ savings }) {
  if (!savings?.method) {
    return savings?.total_cost_savings ? (
      <Note>These savings were calculated before weather correction was added. Use Recalculate savings on the Data Entry tab to update them.</Note>
    ) : null;
  }
  if (savings.method === "simple") {
    return <Note>Savings compare each period with an average slice of the baseline year. They are not corrected for weather.</Note>;
  }
  const fits = [
    savings.fit_kwh != null && `${savings.fit_kwh}% for electricity`,
    savings.fit_therms != null && `${savings.fit_therms}% for gas`,
  ].filter(Boolean);
  return (
    <Note>
      {isRealWeather(savings.weather_source)
        ? "Savings are corrected for weather."
        : "Recorded weather could not be downloaded, so savings are corrected for the season only. Recalculate when you're online."} Baseline: {savings.baseline_from}, {savings.baseline_start} to {savings.baseline_end}. Weather: {savings.weather_label}.
      {fits.length > 0 && ` Weather explains ${fits.join(" and ")} of how the baseline bills vary from month to month.`}
      {savings.days_measured < 335 && ` Only ${savings.days_measured} days are measured so far, so the yearly figure is a projection.`}
      {savings.weather_partial && " Weather for the most recent days isn't published yet. Recalculate in about a week."}
    </Note>
  );
}

function Note({ children }) {
  return (
    <div className="flex items-start gap-2 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3 mb-4">
      <CloudSun className="w-4 h-4 mt-0.5 flex-shrink-0 text-slate-500" />
      <p>{children}</p>
    </div>
  );
}
