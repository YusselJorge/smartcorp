/**
 * Sistema visual compartido de Smart.corp.
 * Clases utilitarias para mantener consistencia entre módulos.
 * Paleta: Azul oscuro #0B192C · Verde turquesa #00A896 · fondos claros.
 */

const focus =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896] focus-visible:ring-offset-2';

export const focusRing = focus;

export const input =
    'block w-full rounded-lg border-slate-300 bg-white text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-[#00A896] focus:ring-[#00A896] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500';

export const label = 'mb-1.5 block text-sm font-medium text-slate-700';

export const hint = 'mt-1 text-xs text-slate-500';

const baseButton = `inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const button = `${baseButton} bg-[#00A896] text-[#0B192C] shadow-sm hover:bg-[#009C8B] hover:shadow-md`;

export const secondary = `${baseButton} border border-slate-300 bg-white text-slate-700 shadow-sm hover:bg-slate-50`;

export const dark = `${baseButton} bg-[#0B192C] text-white shadow-sm hover:bg-[#13294a]`;

export const danger = `${baseButton} bg-rose-600 text-white shadow-sm hover:bg-rose-700`;

export const dangerOutline = `${baseButton} border border-rose-300 bg-white text-rose-700 hover:bg-rose-50`;

export const ghost = `${baseButton} text-slate-600 hover:bg-slate-100 hover:text-slate-900`;

export const link = `rounded font-semibold text-[#007f72] underline-offset-2 hover:underline ${focus}`;

export const card = 'rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm sm:p-6';

export const cardFlush = 'overflow-hidden rounded-2xl border border-slate-300/70 bg-[#f3f7f7] shadow-sm';

export const table = 'w-full min-w-full text-left text-sm';
export const thead = 'border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500';
export const th = 'px-4 py-3';
export const td = 'px-4 py-3 align-top text-slate-700';
export const tr = 'border-b border-slate-100 last:border-0 hover:bg-slate-50/70';

export function errorMessage(error) {
    const errors = error?.response?.data?.errors;
    return errors
        ? Object.values(errors).flat().join(' ')
        : error?.response?.data?.message ||
              error?.message ||
              'No se pudo guardar. Inténtalo de nuevo.';
}

export function formatDate(value, withTime = false) {
    if (!value) return '—';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T00:00:00`)
        : new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    }).format(date);
}
