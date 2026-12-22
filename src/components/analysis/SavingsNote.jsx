import React from "react";
import { Info } from "lucide-react";

const usd = (v) => `$${Math.round(v || 0).toLocaleString()}`;

/** Explains why a combined total is lower than the measures added up. `combined` comes from combineMeasures(). */
export default function SavingsNote({ combined, className = "" }) {
  if (!combined?.measures?.length) return null;
  const { addedUp, totalSavings, duplicates, baseline } = combined;
  const overlaps = addedUp - totalSavings > 1;
  if (!overlaps && !duplicates.length && baseline.metered) return null;
  return (
    <div className={`flex items-start gap-2 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3 ${className}`}>
      <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-slate-500" />
      <div className="space-y-1">
        {overlaps && (
          <p>
            The total is what the measures save together. Each row shows a measure on its own, and those add up to {usd(addedUp)},
            but some of them save the same energy.
          </p>
        )}
        {duplicates.length > 0 && (
          <p>Suggested more than once and counted once: {duplicates.join(", ")}.</p>
        )}
        {!baseline.metered && (
          <p>This audit has no utility bills yet, so savings are limited by typical use for the floor area. Add bills for reliable numbers.</p>
        )}
      </div>
    </div>
  );
}
