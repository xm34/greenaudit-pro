import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle, Circle, AlertCircle } from "lucide-react";

export default function WorkflowProgress({ currentStep, steps, completionStatus, validationErrors, setCurrentStep, isEditMode }) {
  const getStatusIcon = (stepKey, index) => {
    const isCompleted = completionStatus[stepKey];
    const hasErrors = validationErrors[stepKey]?.length > 0;
    
    if (isCompleted && !hasErrors) {
      return <CheckCircle className="w-5 h-5 text-green-600" />;
    } else if (hasErrors) {
      return <AlertCircle className="w-5 h-5 text-orange-500" />;
    } else {
      return <Circle className="w-5 h-5 text-slate-300" />;
    }
  };
  
  return (
    <Card className="shadow-lg border border-slate-200 bg-white sticky top-6">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="text-slate-900">Audit Progress</CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <nav className="space-y-2">
          {steps.map((step, index) => {
            const isActive = index === currentStep;
            const isCompleted = completionStatus[step.key];
            const hasErrors = validationErrors[step.key]?.length > 0;

            return (
              <button
                key={step.key}
                onClick={() => setCurrentStep(index)}
                className={`w-full text-left p-4 rounded-lg transition-all duration-200 flex items-start gap-4 ${
                  isActive
                    ? 'bg-green-50 border-2 border-green-500'
                    : 'bg-slate-50 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className={`mt-1 w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
                  isActive 
                    ? 'bg-gradient-to-br from-green-500 to-emerald-600 text-white' 
                    : 'bg-slate-200 text-slate-600'
                }`}>
                  <step.icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className={`font-medium ${isActive ? 'text-slate-900' : 'text-slate-700'}`}>
                    {step.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {step.description}
                  </p>
                </div>
                <div className="mt-1">
                  {getStatusIcon(step.key, index)}
                </div>
              </button>
            );
          })}
        </nav>
      </CardContent>
    </Card>
  );
}