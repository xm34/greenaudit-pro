import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";

const colorVariants = {
  blue: {
    gradient: 'linear-gradient(135deg, rgba(59, 130, 246, 0.85), rgba(37, 99, 235, 0.7))',
    light: 'rgba(59, 130, 246, 0.25)',
    glow: 'rgba(59, 130, 246, 0.6)',
    border: 'rgba(96, 165, 250, 0.4)'
  },
  green: {
    gradient: 'linear-gradient(135deg, rgba(34, 197, 94, 0.85), rgba(16, 185, 129, 0.7))',
    light: 'rgba(34, 197, 94, 0.25)',
    glow: 'rgba(34, 197, 94, 0.6)',
    border: 'rgba(74, 222, 128, 0.4)'
  },
  emerald: {
    gradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.85), rgba(5, 150, 105, 0.7))',
    light: 'rgba(16, 185, 129, 0.25)',
    glow: 'rgba(16, 185, 129, 0.6)',
    border: 'rgba(52, 211, 153, 0.4)'
  },
  orange: {
    gradient: 'linear-gradient(135deg, rgba(249, 115, 22, 0.85), rgba(234, 88, 12, 0.7))',
    light: 'rgba(249, 115, 22, 0.25)',
    glow: 'rgba(249, 115, 22, 0.6)',
    border: 'rgba(251, 146, 60, 0.4)'
  }
};

export default function DashboardStats({ title, value, icon: Icon, color, trend }) {
  const colors = colorVariants[color] || colorVariants.blue;
  
  return (
    <Card className="relative overflow-hidden border-0 rounded-2xl backdrop-blur-xl transition-all duration-300 hover:scale-105 hover:shadow-2xl group" style={{
      background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.85), rgba(51, 65, 85, 0.75))',
      border: '2px solid rgba(255, 255, 255, 0.25)',
      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.3)'
    }}>
      {/* Animated background element */}
      <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-30 transform translate-x-16 -translate-y-16 group-hover:scale-150 transition-transform duration-500" style={{
        background: colors.gradient,
        boxShadow: `0 0 40px ${colors.glow}`
      }} />
      
      <CardContent className="p-6 relative">
        {/* Icon and Value */}
        <div className="flex items-start justify-between mb-4">
          <div className="p-3 rounded-2xl shadow-xl backdrop-blur-sm" style={{
            background: colors.gradient,
            border: `2px solid ${colors.border}`,
            boxShadow: `0 8px 24px ${colors.glow}`
          }}>
            <Icon className="w-6 h-6 text-white drop-shadow-lg" />
          </div>
          <div className="text-right">
            <p className="text-4xl font-bold text-white mb-1" style={{textShadow: '0 4px 12px rgba(0,0,0,0.5)'}}>{value}</p>
          </div>
        </div>
        
        {/* Title and Trend */}
        <div className="space-y-2">
          <p className="font-bold text-white" style={{textShadow: '0 2px 4px rgba(0,0,0,0.3)'}}>{title}</p>
          {trend && (
            <div className="flex items-center text-sm backdrop-blur-sm rounded-lg px-3 py-1.5 inline-flex" style={{
              background: 'rgba(255, 255, 255, 0.15)',
              border: '2px solid rgba(255, 255, 255, 0.25)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)'
            }}>
              <TrendingUp className="w-4 h-4 mr-2 text-green-300 drop-shadow" />
              <span className="font-semibold text-white" style={{textShadow: '0 1px 2px rgba(0,0,0,0.2)'}}>{trend}</span>
            </div>
          )}
        </div>
        
        {/* Bottom accent line with gradient */}
        <div className="absolute bottom-0 left-0 right-0 h-1.5 opacity-90" style={{
          background: colors.gradient,
          boxShadow: `0 0 12px ${colors.glow}`
        }} />
      </CardContent>
    </Card>
  );
}