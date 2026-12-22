import React, { useMemo } from "react";
import { useAuth } from "@/lib/AuthContext";
import ReportPreview from "@/components/ReportPreview";
import { mvReport } from "@/lib/report";

export default function MVReportGenerator({ plan, audit }) {
  const { user } = useAuth();
  const html = useMemo(() => mvReport({
    plan,
    audit,
    profile: user || {},
    preparedBy: user?.full_name === "Energy Auditor" ? "" : user?.full_name,
    reportDate: new Date().toISOString(),
  }), [plan, audit, user]);
  return <ReportPreview html={html} name={`Savings Verification Report - ${plan.ecm_title || "Plan"}`} />;
}
