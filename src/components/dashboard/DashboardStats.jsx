import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";

const colorVariants = {
  blue: {
    gradient: 'linear-gradient(135deg, rgba(59, 130, 246, 0.6), rgba(37, 99, 235, 0.4))',
    light: 'rgba(59, 130, 246, 0.15)',
    glow: 'rgba(59, 130, 246, 0.5)'
  },
  green: {
    gradient: 'linear-gradient(135deg, rgba(34, 197, 94, 0.6), rgba(16, 185, 129, 0.4))',
    light: 'rgba(34, 197, 94, 0.15)',
    glow: 'rgba(34, 197, 94, 0.5)'
  },
  emerald: {
    gradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.6), rgba(5, 150, 105, 0.4))',
    light: 'rgba(16, 185, 129, 0.15)',
    glow: 'rgba(16, 185, 129, 0.5)'
  },
  orange: {
    gradient: 'linear-gradient(135deg, rgba(249, 115, 22, 0.6), rgba(234, 88, 12, 0.4))',
    light: 'rgba(249, 115, 22, 0.15)',
    glow: 'rgba(249, 115, 22, 0.5)'
  }
};

export default function DashboardStats({ title, value, icon: Icon, color, trend }) {
  const colors = colorVariants[color] || colorVariants.blue;
  
  return (
    <Card className="relative overflow-hidden border-0 rounded-2xl shadow-xl backdrop-blur-xl transition-all duration-300 hover:scale-105 hover:shadow-2xl group" style={{
      background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
      border: '1px solid rgba(255, 255, 255, 0.18)'
    }}>
      {/* Animated background element */}
      <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-20 transform translate-x-16 -translate-y-16 group-hover:scale-150 transition-transform duration-500" style={{
        background: colors.gradient
      }} />
      
      <CardContent className="p-6 relative">
        {/* Icon and Value */}
        <div className="flex items-start justify-between mb-4">
          <div className="p-3 rounded-2xl shadow-lg backdrop-blur-sm" style={{
            background: colors.light,
            border: '1px solid rgba(255, 255, 255, 0.25)',
            boxShadow: `0 0 20px ${colors.glow}`
          }}>
            <Icon className="w-6 h-6 text-white drop-shadow-lg" />
          </div>
          <div className="text-right">
            <p className="text-4xl font-bold text-white mb-1 drop-shadow-lg">{value}</p>
          </div>
        </div>
        
        {/* Title and Trend */}
        <div className="space-y-2">
          <p className="font-semibold text-white/90">{title}</p>
          {trend && (
            <div className="flex items-center text-sm backdrop-blur-sm rounded-lg px-2 py-1 inline-flex" style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.15)'
            }}>
              <TrendingUp className="w-4 h-4 mr-2 text-green-300" />
              <span className="font-medium text-white/80">{trend}</span>
            </div>
          )}
        </div>
        
        {/* Bottom accent line with gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-1 opacity-75" style={{
          background: colors.gradient
        }} />
      </CardContent>
    </Card>
  );
}