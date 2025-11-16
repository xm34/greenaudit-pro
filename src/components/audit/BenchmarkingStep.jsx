import React from "react";
import BenchmarkingForm from "../benchmarking/BenchmarkingForm";

export default function BenchmarkingStep({ data, updateData }) {
  return (
    <BenchmarkingForm
      data={data.benchmarking_data || {}}
      updateData={(benchmarks) => updateData({ benchmarking_data: benchmarks })}
      auditData={data}
    />
  );
}