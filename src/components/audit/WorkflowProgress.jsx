
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Check, X, AlertCircle } from 'lucide-react';

export default function WorkflowProgress({ currentStep, steps, completionStatus, validationErrors, setCurrentStep, isEditMode }) {
  
  const getStatusIcon = (stepKey, index) => {
    if (completionStatus[stepKey]) {
      return <Check className="w-4 h-4 text-green-500" />;
    }
    if (validationErrors[stepKey]?.length > 0) {
      return <AlertCircle className="w-4 h-4 text-orange-500" />;
    }
    if (isEditMode && index < currentStep) {
      return <X className="w-4 h-4 text-red-500" />;
    }
    return null;
  };
  
  return (
    <Card className="shadow-lg border-0 rounded-2xl backdrop-blur-xl sticky top-6" style={{
      background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0.05))',
      border: '1px solid rgba(255, 255, 255, 0.18)'
    }}>
      <CardHeader>
        <CardTitle className="text-white">Audit Progress</CardTitle>
      </CardHeader>
      <CardContent>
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
                    ? 'border-l-4'
                    : ''
                }`}
                style={isActive ? {
                  background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.2), rgba(16, 185, 129, 0.1))',
                  borderLeftColor: 'rgba(34, 197, 94, 0.8)'
                } : {
                  background: 'rgba(255, 255, 255, 0.05)'
                }}
              >
                <div className={`mt-1 w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
                  isActive 
                    ? 'text-white' 
                    : 'text-white/60'
                }`} style={isActive ? {
                  background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.6), rgba(16, 185, 129, 0.6))'
                } : {
                  background: 'rgba(255, 255, 255, 0.1)'
                }}>
                  <step.icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className={`font-medium ${isActive ? 'text-white' : 'text-white/80'}`}>
                    {step.title}
                  </p>
                  <p className="text-xs text-white/50">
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
