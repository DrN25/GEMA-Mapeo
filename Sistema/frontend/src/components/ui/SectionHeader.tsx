import React from 'react';

interface SectionHeaderProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  accent?: 'violet' | 'cyan';
  className?: string;
}

/**
 * Cabecera estándar unificada basada en GEMA Logueo.
 * Mantiene tipografía (>=12px), bordes y distribución consistentes en modo oscuro y claro.
 */
export default function SectionHeader({
  icon,
  title,
  subtitle,
  badge,
  actions,
  children,
  accent = 'violet',
  className = '',
}: SectionHeaderProps) {
  const iconBadgeCls =
    accent === 'cyan'
      ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
      : 'bg-violet-500/10 text-violet-400 border border-violet-500/30';

  return (
    <div
      className={`glass-panel p-3.5 sm:p-4 rounded-xl border border-navy-800/80 bg-navy-900/40 shadow-md backdrop-blur-md space-y-3 ${className}`}
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`p-2.5 rounded-lg shrink-0 flex items-center justify-center ${iconBadgeCls}`}>
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-100 tracking-tight truncate">
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs text-slate-400 mt-0.5 leading-snug">{subtitle}</p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>

      {children && (
        <div className="pt-3 border-t border-navy-800/70">{children}</div>
      )}
    </div>
  );
}
