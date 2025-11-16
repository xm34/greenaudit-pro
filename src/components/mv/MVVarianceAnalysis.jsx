import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, TrendingUp, TrendingDown, Save, Plus, Trash2 } from "lucide-react";

export default function MVVarianceAnalysis({ plan, onUpdate }) {
  const [reasons, setReasons] = useState(plan.variance_analysis?.variance_reasons || []);
  const [actions, setActions] = useState(plan.variance_analysis?.corrective_actions || []);
  const [newReason, setNewReason] = useState("");
  const [newAction, setNewAction] = useState("");

  const predicted = plan.predicted_savings?.annual_cost_savings || 0;
  const actual = plan.actual_savings?.total_cost_savings || 0;
  const variance = predicted > 0 ? ((actual - predicted) / predicted) * 100 : 0;

  const addReason = () => {
    if (newReason.trim()) {
      setReasons([...reasons, newReason]);
      setNewReason("");
    }
  };

  const addAction = () => {
    if (newAction.trim()) {
      setActions([...actions, newAction]);
      setNewAction("");
    }
  };

  const removeReason = (index) => {
    const updated = [...reasons];
    updated.splice(index, 1);
    setReasons(updated);
  };

  const removeAction = (index) => {
    const updated = [...actions];
    updated.splice(index, 1);
    setActions(updated);
  };

  const handleSave = () => {
    onUpdate({
      variance_analysis: {
        variance_percent: variance,
        variance_reasons: reasons,
        corrective_actions: actions
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Variance Summary */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Variance Summary</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-700 font-medium mb-1">Predicted Savings</p>
              <p className="text-3xl font-bold text-blue-900">${predicted.toLocaleString()}</p>
              <p className="text-xs text-blue-600 mt-1">per year</p>
            </div>
            
            <div className="text-center p-4 bg-green-50 rounded-lg border border-green-200">
              <p className="text-sm text-green-700 font-medium mb-1">Actual Savings</p>
              <p className="text-3xl font-bold text-green-900">${actual.toLocaleString()}</p>
              <p className="text-xs text-green-600 mt-1">per year</p>
            </div>
            
            <div className={`text-center p-4 rounded-lg border ${
              variance >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
            }`}>
              <p className={`text-sm font-medium mb-1 ${variance >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                Variance
              </p>
              <div className="flex items-center justify-center gap-2">
                {variance >= 0 ? (
                  <TrendingUp className="w-6 h-6 text-green-600" />
                ) : (
                  <TrendingDown className="w-6 h-6 text-red-600" />
                )}
                <p className={`text-3xl font-bold ${variance >= 0 ? 'text-green-900' : 'text-red-900'}`}>
                  {Math.abs(variance).toFixed(1)}%
                </p>
              </div>
              <p className={`text-xs mt-1 ${variance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {variance >= 0 ? 'Above target' : 'Below target'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Variance Reasons */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="flex items-center gap-2 text-slate-900">
            <AlertTriangle className="w-5 h-5 text-orange-600" />
            Variance Reasons
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="flex gap-2">
            <Input 
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              placeholder="Describe a reason for the variance..."
              onKeyPress={(e) => e.key === 'Enter' && addReason()}
              className="bg-white border-slate-300 text-slate-900"
            />
            <Button onClick={addReason} className="bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          
          <div className="space-y-2">
            {reasons.map((reason, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                <p className="text-slate-900">{reason}</p>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => removeReason(index)}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            {reasons.length === 0 && (
              <p className="text-slate-500 text-center py-4">No variance reasons documented yet</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Corrective Actions */}
      <Card className="bg-white border border-slate-200 shadow-lg">
        <CardHeader className="border-b border-slate-100">
          <CardTitle className="text-slate-900">Corrective Actions</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="flex gap-2">
            <Input 
              value={newAction}
              onChange={(e) => setNewAction(e.target.value)}
              placeholder="Describe a corrective action..."
              onKeyPress={(e) => e.key === 'Enter' && addAction()}
              className="bg-white border-slate-300 text-slate-900"
            />
            <Button onClick={addAction} className="bg-green-600 hover:bg-green-700 text-white">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          
          <div className="space-y-2">
            {actions.map((action, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                <p className="text-slate-900">{action}</p>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => removeAction(index)}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
            {actions.length === 0 && (
              <p className="text-slate-500 text-center py-4">No corrective actions defined yet</p>
            )}
          </div>

          <Button 
            onClick={handleSave}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white"
          >
            <Save className="w-4 h-4 mr-2" />
            Save Variance Analysis
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}