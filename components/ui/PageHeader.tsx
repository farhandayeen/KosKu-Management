import React from 'react';

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
      <div className="space-y-1 min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
          {title}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
      </div>
      {actions && (
        <div className="flex items-center gap-3 shrink-0 flex-wrap">{actions}</div>
      )}
    </div>
  );
}
