export const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 bg-superficie px-3 py-2 text-sm text-titulo focus:border-brand-500 focus:ring-2 focus:ring-brand-500 focus:outline-none";

export function Campo({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="text-xs font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}
