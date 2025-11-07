import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function ComparisonCard({ title, description, children, icon: Icon }) {
  return (
    <Card className="shadow-lg border-0 rounded-2xl backdrop-blur-xl" style={{
      background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
      border: '1px solid rgba(255, 255, 255, 0.18)'
    }}>
      <CardHeader>
        <div className="flex items-center gap-3">
          {Icon && <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{
            background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.3), rgba(16, 185, 129, 0.2))',
            backdropFilter: 'blur(5px)'
          }}>
            <Icon className="w-5 h-5 text-white" />
          </div>}
          <div>
            <CardTitle className="text-white">{title}</CardTitle>
            {description && <CardDescription className="text-white/70">{description}</CardDescription>}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {children}
      </CardContent>
    </Card>
  );
}