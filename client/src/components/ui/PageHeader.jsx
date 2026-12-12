import { cn } from "../../lib/utils";

/**
 * Consistent responsive page header used across Dashboard and tool views.
 */
export function PageHeader({
  icon: Icon,
  title,
  description,
  badge,
  actions,
  className,
}) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-200/80",
        className
      )}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
        {Icon && (
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600 flex-shrink-0">
            <Icon className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 tracking-tight break-words">
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <p className="text-xs sm:text-sm text-gray-600 mt-1 break-words">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 flex-shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
