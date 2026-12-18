import type { ReactNode } from 'react';

export type KpiTone =
  | 'indigo'
  | 'cyan'
  | 'sky'
  | 'emerald'
  | 'amber'
  | 'orange'
  | 'yellow'
  | 'rose'
  | 'violet'
  | 'slate';

export interface KpiCardProps {
  /** Color semántico unificado (controla borde, barra superior, fondo e ícono en modo oscuro y claro) */
  tone?: KpiTone;
  /** 'row': texto a la izquierda + ícono a la derecha; 'stack': cabecera superior + valor + pie; 'compact': centrado para matrices QA/QC */
  layout?: 'row' | 'stack' | 'compact';
  /** Etiqueta principal del KPI */
  label: ReactNode;
  /** Si se indica junto con `icon` en `stack`, dibuja una píldora sólida superior */
  badgeLabel?: ReactNode;
  /** Elemento alineado a la derecha del encabezado (ej. unidad, estado, conteo) */
  headerRight?: ReactNode;
  /** Valor numérico o principal */
  value: ReactNode;
  /** Unidad breve junto al valor */
  unit?: ReactNode;
  /** Texto o nodo secundario debajo del valor */
  subtitle?: ReactNode;
  /** Ícono lucide */
  icon?: ReactNode;
  /** Colorea el valor principal usando la tinta semántica de `tone` */
  accentValue?: boolean;
  /** Resalta la tarjeta como filtro o selección activa */
  active?: boolean;
  /** Convierte la tarjeta en botón interactivo accesible */
  onClick?: () => void;
  title?: string;
  ariaLabel?: string;
  className?: string;
  valueClassName?: string;
  /** Barra de progreso, RangeLocatorBar o chips inferiores */
  footer?: ReactNode;
  /** Contenido libre adicional dentro de la tarjeta */
  children?: ReactNode;
}

/**
 * Tarjeta KPI unificada del ecosistema GEMA.
 * Garantiza contraste alto, contorno definido y jerarquía visual consistente tanto en modo oscuro como en modo claro.
 */
export function KpiCard({
  tone = 'cyan',
  layout = 'row',
  label,
  badgeLabel,
  headerRight,
  value,
  unit,
  subtitle,
  icon,
  accentValue = false,
  active = false,
  onClick,
  title,
  ariaLabel,
  className = '',
  valueClassName = '',
  footer,
  children,
}: KpiCardProps) {
  const interactive = Boolean(onClick);
  const Tag = interactive ? 'button' : 'article';

  const baseClasses =
    layout === 'compact'
      ? `gema-kpi-card p-3.5 text-center flex flex-col justify-between gap-2 min-w-0 ${className}`
      : layout === 'stack'
        ? `gema-kpi-card p-4 text-left flex flex-col justify-between gap-2 min-w-0 ${className}`
        : `gema-kpi-card gema-kpi-card-row p-3.5 sm:p-4 text-left flex flex-col justify-between gap-2.5 min-w-0 ${className}`;

  const interactiveProps = interactive
    ? {
        type: 'button' as const,
        onClick,
        'aria-label': ariaLabel,
        'aria-pressed': active || undefined,
      }
    : {};

  return (
    <Tag
      {...interactiveProps}
      data-tone={tone}
      data-interactive={interactive ? 'true' : undefined}
      data-active={active ? 'true' : undefined}
      title={title}
      className={baseClasses}
    >
      {layout === 'row' && (
        <>
          <div className="gema-kpi-row-inner flex items-center justify-between gap-2.5 sm:gap-3 w-full min-w-0">
            <div className="min-w-0 flex-1 overflow-hidden space-y-1">
              <span className="gema-kpi-label text-[10px] font-black uppercase tracking-wider sm:tracking-widest block leading-tight break-words">
                {label}
              </span>
              <div
                data-accent={accentValue ? 'true' : undefined}
                data-compact-text={valueClassName.includes('text-sm') || valueClassName.includes('text-base') ? 'true' : undefined}
                className={`gema-kpi-value text-xl sm:text-2xl font-black font-mono tabular-nums leading-tight tracking-tight flex items-baseline gap-1 sm:gap-1.5 flex-wrap min-w-0 max-w-full ${valueClassName}`}
              >
                <span className="min-w-0 max-w-full break-words">{value}</span>
                {unit !== undefined && unit !== null && (
                  <span className="gema-kpi-sub text-xs font-bold shrink-0">{unit}</span>
                )}
              </div>
              {subtitle && (
                <div className="gema-kpi-accent text-[11px] font-bold leading-snug break-words">
                  {subtitle}
                </div>
              )}
            </div>
            {icon && (
              <div
                aria-hidden="true"
                className="gema-kpi-icon w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
              >
                {icon}
              </div>
            )}
          </div>
          {children}
          {footer}
        </>
      )}

      {layout === 'stack' && (
        <>
          <div className="flex items-center justify-between gap-2 w-full">
            {badgeLabel !== undefined ? (
              <span className="gema-kpi-pill inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-extrabold tracking-wide">
                {icon}
                <span>{badgeLabel}</span>
              </span>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                {icon && (
                  <span className="gema-kpi-icon w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                    {icon}
                  </span>
                )}
                <span className="gema-kpi-label text-[11px] font-black uppercase tracking-wider truncate">
                  {label}
                </span>
              </div>
            )}
            {headerRight !== undefined && (
              <span className="gema-kpi-sub font-mono text-[11px] font-bold shrink-0">
                {headerRight}
              </span>
            )}
          </div>

          <div className="w-full min-w-0">
            <div
              data-accent={accentValue ? 'true' : undefined}
              className={`gema-kpi-value font-mono text-2xl font-black tabular-nums leading-tight flex items-baseline gap-1.5 ${valueClassName}`}
            >
              <span className="truncate">{value}</span>
              {unit !== undefined && unit !== null && (
                <span className="gema-kpi-sub text-xs font-bold">{unit}</span>
              )}
            </div>
            {subtitle && (
              <div className="gema-kpi-sub text-[11px] font-semibold mt-0.5 leading-snug">
                {subtitle}
              </div>
            )}
            {children}
          </div>

          {footer && <div className="w-full mt-auto pt-1">{footer}</div>}
        </>
      )}

      {layout === 'compact' && (
        <>
          <div className="flex items-center justify-center gap-1.5 w-full">
            {icon && <span className="gema-kpi-accent shrink-0">{icon}</span>}
            <span className="gema-kpi-label text-[11px] font-black uppercase tracking-wider truncate">
              {label}
            </span>
          </div>

          <div
            data-accent={accentValue ? 'true' : undefined}
            className={`gema-kpi-value text-2xl font-black font-mono tabular-nums leading-tight ${valueClassName}`}
          >
            {value}
            {unit !== undefined && unit !== null && (
              <span className="gema-kpi-sub text-xs font-bold ml-1">{unit}</span>
            )}
          </div>

          {headerRight !== undefined && (
            <span className="gema-kpi-chip text-xs font-extrabold px-2 py-0.5 rounded-md font-mono w-full block">
              {headerRight}
            </span>
          )}
          {subtitle && (
            <div className="gema-kpi-sub text-[11px] font-semibold">{subtitle}</div>
          )}
          {children}
          {footer}
        </>
      )}
    </Tag>
  );
}

export interface KpiHeroCardProps {
  tone?: KpiTone;
  icon: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  value: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  titleAttr?: string;
  className?: string;
}

/**
 * Tarjeta hero panorámica para resumen de población / ensayos totales.
 */
export function KpiHeroCard({
  tone = 'cyan',
  icon,
  title,
  subtitle,
  value,
  trailing,
  onClick,
  titleAttr,
  className = '',
}: KpiHeroCardProps) {
  const interactive = Boolean(onClick);
  const Tag = interactive ? 'button' : 'div';
  return (
    <Tag
      {...(interactive ? { type: 'button' as const, onClick } : {})}
      data-tone={tone}
      data-interactive={interactive ? 'true' : undefined}
      title={titleAttr}
      className={`gema-kpi-card group flex w-full flex-wrap items-center justify-between gap-4 px-5 py-4 text-left ${className}`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="gema-kpi-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="gema-kpi-value text-sm font-black uppercase tracking-wider">{title}</div>
          {subtitle && (
            <div className="gema-kpi-sub text-xs font-medium mt-0.5">{subtitle}</div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 ml-auto">
        <span className="gema-kpi-value font-mono text-2xl sm:text-3xl font-black tabular-nums">
          {value}
        </span>
        {trailing}
      </div>
    </Tag>
  );
}

export default KpiCard;
