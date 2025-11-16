import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Award, Target } from "lucide-react";

export default function BenchmarkingCard({ audit }) {
  const benchmarking = audit.benchmarking_data;
  
  if (!benchmarking) return null;

  const siteEUI = benchmarking.site_eui || 0;
  const peerMedian = benchmarking.peer_median_eui || 0;
  const peer75th = benchmarking.peer_75th_percentile_eui || 0;
  const energyStarScore = benchmarking.energy_star_score || 0;

  const performanceVsMedian = peerMedian > 0 ? ((peerMedian - siteEUI) / peerMedian) * 100 : 0;
  const performanceVs75th = peer75th > 0 ? ((peer75th - siteEUI) / peer75th) * 100 : 0;

  return (
    <Card className="border-0 rounded-2xl backdrop-blur-xl" style={{
      background: 'rgba(255, 255, 255, 0.05)',
      border: '1px solid rgba(255, 255, 255, 0.18)'
    }}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-white">
          <Award className="w-5 h-5 text-yellow-300" />
          Energy Benchmarking
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {energyStarScore > 0 && (
          <div className="text-center p-6 rounded-xl" style={{
            background: energyStarScore >= 75 ? 'rgba(34, 197, 94, 0.2)' : energyStarScore >= 50 ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)',
            border: energyStarScore >= 75 ? '2px solid rgba(34, 197, 94, 0.3)' : energyStarScore >= 50 ? '2px solid rgba(245, 158, 11, 0.3)' : '2px solid rgba(239, 68, 68, 0.3)'
          }}>
            <p className="text-sm text-white/70 mb-2">ENERGY STAR Score</p>
            <p className="text-6xl font-black text-white mb-2">{energyStarScore}</p>
            <p className="text-sm text-white/60">
              {energyStarScore >= 75 ? 'Excellent - Eligible for certification' :
               energyStarScore >= 50 ? 'Average performance' :
               'Below average - significant improvement opportunity'}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center p-4 rounded-lg" style={{ background: 'rgba(59, 130, 246, 0.15)', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
            <p className="text-sm text-blue-200 mb-1">Site EUI</p>
            <p className="text-3xl font-bold text-white">{siteEUI.toFixed(1)}</p>
            <p className="text-xs text-white/60">kBtu/sqft/yr</p>
          </div>

          <div className="text-center p-4 rounded-lg" style={{ background: 'rgba(168, 85, 247, 0.15)', border: '1px solid rgba(168, 85, 247, 0.25)' }}>
            <p className="text-sm text-purple-200 mb-1">Peer Median</p>
            <p className="text-3xl font-bold text-white">{peerMedian.toFixed(1)}</p>
            <p className="text-xs text-white/60">kBtu/sqft/yr</p>
          </div>

          <div className="text-center p-4 rounded-lg" style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.25)' }}>
            <p className="text-sm text-green-200 mb-1">Top 25% (75th)</p>
            <p className="text-3xl font-bold text-white">{peer75th.toFixed(1)}</p>
            <p className="text-xs text-white/60">kBtu/sqft/yr</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg" style={{ background: 'rgba(255, 255, 255, 0.05)' }}>
            <span className="text-white/80">vs. Peer Median</span>
            <div className="flex items-center gap-2">
              {performanceVsMedian >= 0 ? (
                <TrendingUp className="w-5 h-5 text-green-400" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-400" />
              )}
              <span className={`font-bold ${performanceVsMedian >= 0 ? 'text-green-300' : 'text-red-300'}`}>
                {Math.abs(performanceVsMedian).toFixed(1)}% {performanceVsMedian >= 0 ? 'Better' : 'Worse'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg" style={{ background: 'rgba(255, 255, 255, 0.05)' }}>
            <span className="text-white/80">vs. Top Performers</span>
            <div className="flex items-center gap-2">
              {performanceVs75th >= 0 ? (
                <TrendingUp className="w-5 h-5 text-green-400" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-400" />
              )}
              <span className={`font-bold ${performanceVs75th >= 0 ? 'text-green-300' : 'text-red-300'}`}>
                {Math.abs(performanceVs75th).toFixed(1)}% {performanceVs75th >= 0 ? 'Better' : 'Gap'}
              </span>
            </div>
          </div>
        </div>

        {benchmarking.building_archetype && (
          <div className="text-center p-3 rounded-lg" style={{ background: 'rgba(255, 255, 255, 0.05)' }}>
            <p className="text-sm text-white/70">Building Archetype</p>
            <p className="font-semibold text-white">{benchmarking.building_archetype}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}