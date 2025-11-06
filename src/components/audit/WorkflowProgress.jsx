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
    <Card className="shadow-lg bg-white/90 backdrop-blur-sm sticky top-6">
      <CardHeader>
        <CardTitle>Audit Progress</CardTitle>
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
                    ? 'bg-green-100 border-l-4 border-green-500'
                    : 'hover:bg-gray-100/70'
                }`}
              >
                <div className={`mt-1 w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
                  isActive ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-600'
                }`}>
                  <step.icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className={`font-medium ${isActive ? 'text-green-800' : 'text-gray-800'}`}>
                    {step.title}
                  </p>
                  <p className="text-xs text-gray-500">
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