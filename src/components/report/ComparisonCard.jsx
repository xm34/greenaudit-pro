import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function ComparisonCard({ title, description, children, icon: Icon }) {
  return (
    <Card className="shadow-lg border border-slate-200 bg-white">
      <CardHeader className="border-b border-slate-100">
        <div className="flex items-center gap-3">
          {Icon && <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-600 shadow-lg">
            <Icon className="w-5 h-5 text-white" />
          </div>}
          <div>
            <CardTitle className="text-slate-900">{title}</CardTitle>
            {description && <CardDescription className="text-slate-600">{description}</CardDescription>}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6">
        {children}
      </CardContent>
    </Card>
  );
}