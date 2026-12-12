export function formatCurrency(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (Number.isNaN(num)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(num);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function isPastEvent(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

export function categoryBadgeClass(category: string): string {
  const key = category.toLowerCase();
  switch (key) {
    case 'concert':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'conference':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'sports':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'theatre':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-800 border-slate-200';
  }
}
