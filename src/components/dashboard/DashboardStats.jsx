import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";

const colorVariants = {
  blue: {
    bg: 'from-blue-500 to-blue-600',
    light: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-600',
    icon: 'bg-gradient-to-br from-blue-500 to-blue-600'
  },
  green: {
    bg: 'from-green-500 to-green-600',
    light: 'bg-green-50',
    border: 'border-green-200',
    text: 'text-green-600',
    icon: 'bg-gradient-to-br from-green-500 to-green-600'
  },
  emerald: {
    bg: 'from-emerald-500 to-emerald-600',
    light: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-600',
    icon: 'bg-gradient-to-br from-emerald-500 to-emerald-600'
  },
  orange: {
    bg: 'from-orange-500 to-orange-600',
    light: 'bg-orange-50',
    border: 'border-orange-200',
    text: 'text-orange-600',
    icon: 'bg-gradient-to-br from-orange-500 to-orange-600'
  }
};

export default function DashboardStats({ title, value, icon: Icon, color, trend }) {
  const colors = colorVariants[color] || colorVariants.blue;
  
  return (
    <Card className="relative overflow-hidden border border-slate-200 bg-white shadow-lg hover:shadow-xl transition-all duration-300">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className={`p-3 rounded-xl shadow-lg ${colors.icon}`}>
            <Icon className="w-6 h-6 text-white" />
          </div>
          <div className="text-right">
            <p className="text-4xl font-bold text-slate-900 mb-1">{value}</p>
          </div>
        </div>
        
        <div className="space-y-2">
          <p className="font-bold text-slate-900">{title}</p>
          {trend && (
            <div className={`flex items-center text-sm ${colors.light} ${colors.border} border rounded-lg px-3 py-1.5 inline-flex`}>
              <TrendingUp className={`w-4 h-4 mr-2 ${colors.text}`} />
              <span className="font-semibold text-slate-700">{trend}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}