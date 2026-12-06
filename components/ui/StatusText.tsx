import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Wrench,
  MinusCircle,
} from 'lucide-react';

export type SemanticTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

interface StatusTextProps {
  label: string;
  tone: SemanticTone;
}

export function StatusText({ label, tone }: StatusTextProps) {
  const toneConfig: Record<
    SemanticTone,
    { textClass: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    success: { textClass: 'text-emerald-700', Icon: CheckCircle2 },
    warning: { textClass: 'text-amber-700', Icon: Clock },
    danger: { textClass: 'text-red-700', Icon: AlertCircle },
    info: { textClass: 'text-blue-800', Icon: Wrench },
    neutral: { textClass: 'text-slate-600', Icon: MinusCircle },
  };

  const { textClass, Icon } = toneConfig[tone];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${textClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
