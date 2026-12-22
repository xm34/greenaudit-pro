import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Award } from "lucide-react";
import BenchmarkResult from "./BenchmarkResult";

export default function BenchmarkingCard({ audit }) {
  const score = audit.benchmarking_data?.energy_star_score || 0;
  return (
    <Card className="bg-white border border-slate-200 shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-900">
          <Award className="w-5 h-5 text-amber-500" />
          Energy Benchmarking
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {score > 0 && (
          <p className="text-slate-900">
            ENERGY STAR score from Portfolio Manager: <strong>{score}</strong>
            {score >= 75 ? ", high enough to apply for certification" : ""}
          </p>
        )}
        <BenchmarkResult audit={audit} />
      </CardContent>
    </Card>
  );
}
