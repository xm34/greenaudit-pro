import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown } from "lucide-react";

const colorVariants = {
  blue: {
    bg: "from-blue-500 to-blue-600",
    light: "bg-blue-50",
    text: "text-blue-600",
    border: "border-blue-200"
  },
  green: {
    bg: "from-green-500 to-green-600",
    light: "bg-green-50", 
    text: "text-green-600",
    border: "border-green-200"
  },
  emerald: {
    bg: "from-emerald-500 to-emerald-600",
    light: "bg-emerald-50",
    text: "text-emerald-600",
    border: "border-emerald-200"
  },
  orange: {
    bg: "from-orange-500 to-orange-600",
    light: "bg-orange-50",
    text: "text-orange-600",
    border: "border-orange-200"
  }
};

export default function DashboardStats({ title, value, icon: Icon, color, trend }) {
  const colors = colorVariants[color] || colorVariants.blue;
  
  return (
    <Card className={`relative overflow-hidden bg-white border-0 card-shadow-lg hover:shadow-xl transition-all duration-300 ${colors.border}`}>
      {/* Gradient Background Element */}
      <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${colors.bg} rounded-full opacity-5 transform translate-x-16 -translate-y-16`} />
      
      <CardContent className="p-6 relative">
        {/* Icon and Value */}
        <div className="flex items-start justify-between mb-4">
          <div className={`p-3 rounded-2xl ${colors.light} ${colors.border} border`}>
            <Icon className={`w-6 h-6 ${colors.text}`} />
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-gray-900 mb-1">{value}</p>
          </div>
        </div>
        
        {/* Title and Trend */}
        <div className="space-y-2">
          <p className="font-semibold text-gray-700">{title}</p>
          {trend && (
            <div className="flex items-center text-sm text-gray-500">
              <TrendingUp className="w-4 h-4 mr-2 text-green-500" />
              <span className="font-medium">{trend}</span>
            </div>
          )}
        </div>
        
        {/* Bottom accent line */}
        <div className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${colors.bg}`} />
      </CardContent>
    </Card>
  );
}