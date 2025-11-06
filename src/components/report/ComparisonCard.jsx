import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function ComparisonCard({ title, description, children, icon: Icon }) {
  return (
    <Card className="shadow-lg bg-white/90 backdrop-blur-sm">
      <CardHeader>
        <div className="flex items-center gap-3">
          {Icon && <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
            <Icon className="w-5 h-5 text-green-600" />
          </div>}
          <div>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {children}
      </CardContent>
    </Card>
  );
}