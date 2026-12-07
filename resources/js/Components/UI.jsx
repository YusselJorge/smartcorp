import { Fragment, cloneElement, isValidElement, useEffect, useId } from 'react';
import { Dialog as HeadlessDialog, DialogPanel, DialogTitle, Transition, TransitionChild } from '@headlessui/react';
import { card, cardFlush, focusRing, hint, label as labelClass } from '@/Support/ui';

/* -------------------------------------------------------------------------- */
/* Iconos (trazos SVG de 24px, sin dependencias externas)                     */
/* -------------------------------------------------------------------------- */

const ICONS = {
    dashboard: 'M4 5a1 1 0 011-1h5a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 16a1 1 0 011-1h5a1 1 0 011 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3zm10-4a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1v-7z',
    folder: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z',
    users: 'M17 20h5v-2a3 3 0 00-5.36-1.86M17 20H7m10 0v-2c0-.66-.13-1.28-.36-1.86M7 20H2v-2a3 3 0 015.36-1.86M7 20v-2c0-.66.13-1.28.36-1.86m0 0a5 5 0 019.28 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z',
    building: 'M4 21V5a2 2 0 012-2h8a2 2 0 012 2v16m-12 0h12m-12 0H2m14 0h6m-6 0V9h4a2 2 0 012 2v10M8 7h2m-2 4h2m-2 4h2',
    document: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.59a1 1 0 01.7.29l5.42 5.42a1 1 0 01.29.7V19a2 2 0 01-2 2z',
    chart: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
    box: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
    node: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-6a3 3 0 100-6 3 3 0 000 6z',
    clipboard: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
    inbox: 'M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.59a1 1 0 00-.7.29l-2.42 2.42a1 1 0 01-.7.29h-3.18a1 1 0 01-.7-.29l-2.42-2.42a1 1 0 00-.7-.29H4',
    flag: 'M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z',
    search: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
    shield: 'M9 12l2 2 4-4m5.62-4.02A11.96 11.96 0 0112 2.94a11.96 11.96 0 01-8.62 3.04A12.02 12.02 0 003 9c0 5.59 3.82 10.29 9 11.62 5.18-1.33 9-6.03 9-11.62 0-1.04-.13-2.05-.38-3.02z',
    check: 'M5 13l4 4L19 7',
    checkCircle: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
    x: 'M6 18L18 6M6 6l12 12',
    xCircle: 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z',
    alert: 'M12 9v2m0 4h.01m-6.94 4h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z',
    info: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    clock: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
    menu: 'M4 6h16M4 12h16M4 18h16',
    plus: 'M12 4v16m8-8H4',
    download: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4',
    upload: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12',
    camera: 'M3 9a2 2 0 012-2h.93a2 2 0 001.66-.89l.82-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.66.89l.82 1.22a2 2 0 001.66.89H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9zm12 4a3 3 0 11-6 0 3 3 0 016 0z',
    link: 'M13.83 10.17a4 4 0 00-5.66 0l-4 4a4 4 0 105.66 5.66l1.1-1.1m-.76-4.9a4 4 0 005.66 0l4-4a4 4 0 00-5.66-5.66l-1.1 1.1',
    calendar: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    trash: 'M19 7l-.87 12.14A2 2 0 0116.13 21H7.87a2 2 0 01-2-1.86L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16',
    settings: 'M10.33 4.32c.42-1.76 2.92-1.76 3.34 0a1.72 1.72 0 002.58 1.07c1.54-.94 3.3.83 2.37 2.37a1.72 1.72 0 001.06 2.57c1.76.43 1.76 2.93 0 3.35a1.72 1.72 0 00-1.07 2.58c.94 1.54-.83 3.3-2.37 2.37a1.72 1.72 0 00-2.57 1.06c-.43 1.76-2.93 1.76-3.35 0a1.72 1.72 0 00-2.58-1.07c-1.54.94-3.3-.83-2.37-2.37a1.72 1.72 0 00-1.06-2.57c-1.76-.43-1.76-2.93 0-3.35a1.72 1.72 0 001.07-2.58c-.94-1.54.83-3.3 2.37-2.37 1 .6 2.3.07 2.57-1.06zM15 12a3 3 0 11-6 0 3 3 0 016 0z',
    logout: 'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
    eye: 'M15 12a3 3 0 11-6 0 3 3 0 016 0zm-12.54 0C3.73 7.94 7.52 5 12 5s8.27 2.94 9.54 7c-1.27 4.06-5.06 7-9.54 7s-8.27-2.94-9.54-7z',
    chevronRight: 'M9 5l7 7-7 7',
    arrowLeft: 'M10 19l-7-7m0 0l7-7m-7 7h18',
    refresh: 'M4 4v5h.58m15.36 2A8 8 0 004.58 9m0 0H9m11 11v-5h-.58m0 0a8 8 0 01-15.36-2m15.36 2H15',
    currency: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    receipt: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z',
};

export function Icon({ name, className = 'h-5 w-5', strokeWidth = 1.8 }) {
    const d = ICONS[name];
    if (!d) return null;
    return (
        <svg className={`shrink-0 ${className}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d={d} />
        </svg>
    );
}

/* -------------------------------------------------------------------------- */
/* Encabezados y contenedores                                                 */
/* -------------------------------------------------------------------------- */

export function PageHeader({ title, description, actions, eyebrow }) {
    return (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
                {eyebrow && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#007f72]">{eyebrow}</p>
                )}
                {title && <h2 className="text-2xl font-bold tracking-tight text-[#0B192C]">{title}</h2>}
                {description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}

export function Section({ title, description, actions, children, flush = false, className = '', as: Tag = 'section', id }) {
    const headingId = useId();
    return (
        <Tag aria-labelledby={title ? headingId : undefined} id={id} className={`${flush ? cardFlush : card} ${className}`}>
            {(title || actions) && (
                <div className={`flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between ${flush ? 'border-b border-slate-200 px-5 py-4' : 'mb-4'}`}>
                    <div className="min-w-0">
                        {title && <h3 id={headingId} className="text-xl font-bold text-[#0B192C]">{title}</h3>}
                        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
                    </div>
                    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
                </div>
            )}
            {children}
        </Tag>
    );
}

export function StatCard({ label, value, icon, tone = 'teal', helper }) {
    const tones = {
        teal: 'bg-teal-100 text-[#007f72]',
        navy: 'bg-sky-100 text-sky-800',
        amber: 'bg-amber-100 text-amber-800',
        rose: 'bg-rose-100 text-rose-700',
        violet: 'bg-violet-100 text-violet-700',
    };
    return (
        <div className={`${card} flex min-h-[150px] items-start justify-between gap-4 transition-shadow hover:shadow-md`}>
            <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                <p className="my-4 text-5xl font-bold tabular-nums text-[#0B192C]">{value ?? '—'}</p>
                {helper && <p className="text-sm text-slate-500">{helper}</p>}
            </div>
            {icon && (
                <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${tones[tone] || tones.teal}`}>
                    <Icon name={icon} />
                </span>
            )}
        </div>
    );
}

/* -------------------------------------------------------------------------- */
/* Estados                                                                    */
/* -------------------------------------------------------------------------- */

const STATUS = {
    'no aplica': ['No Aplica', 'slate', 'info'],
    'por autorizar': ['Por autorizar', 'amber', 'clock'],
    incompleto: ['Incompleto', 'orange', 'alert'],
    'por agendar': ['Por agendar', 'amber', 'calendar'],
    programado: ['Programado', 'sky', 'calendar'],
    'en curso': ['En curso', 'teal', 'refresh'],
    'en curso (no instalaciones)': ['En curso (no instalaciones)', 'teal', 'refresh'],
    'pausado / cliente': ['Pausado / cliente', 'amber', 'clock'],
    'pausado / smart': ['Pausado / Smart', 'amber', 'clock'],
    'revisión': ['Revisión', 'sky', 'clock'],
    'listo para entregar': ['Listo para entregar', 'green', 'checkCircle'],
    'mt lista': ['MT lista', 'green', 'checkCircle'],
    terminado: ['Terminado', 'green', 'checkCircle'],
    'en curso (regreso)': ['En curso (regreso)', 'teal', 'refresh'],
    'proyecto creado': ['Proyecto creado', 'sky', 'info'],
    'pendiente de alta en sap': ['Pendiente de alta en SAP', 'amber', 'clock'],
    pendiente: ['Pendiente', 'amber', 'clock'],
    solicitado: ['Solicitado', 'sky', 'clock'],
    autorizado: ['Autorizado', 'green', 'checkCircle'],
    ajustes_solicitados: ['Ajustes solicitados', 'orange', 'alert'],
    pendiente_pase: ['Pendiente de pase', 'violet', 'clock'],
    autorizado_facturacion: ['Pase emitido', 'green', 'checkCircle'],
    enviado: ['Enviado · por auditar', 'sky', 'clock'],
    en_revision: ['En revisión', 'sky', 'clock'],
    aprobado: ['Aprobado', 'green', 'checkCircle'],
    aprobada: ['Aprobada', 'green', 'checkCircle'],
    verificado: ['Verificado', 'green', 'checkCircle'],
    surtido: ['Surtido', 'green', 'checkCircle'],
    entregado: ['Entregado', 'green', 'checkCircle'],
    completado: ['Completado', 'green', 'checkCircle'],
    con_observaciones: ['Con observaciones', 'orange', 'alert'],
    rechazado: ['Rechazado', 'rose', 'xCircle'],
    rechazada: ['Rechazada', 'rose', 'xCircle'],
    vencido: ['Vencido', 'rose', 'alert'],
    por_hacer: ['Por hacer', 'slate', 'clock'],
    en_progreso: ['En progreso', 'sky', 'refresh'],
    activo: ['Activo', 'green', 'checkCircle'],
    inactivo: ['Inactivo', 'slate', 'xCircle'],
};

const TONES = {
    amber: 'border-amber-200 bg-amber-50 text-amber-800',
    sky: 'border-sky-200 bg-sky-50 text-sky-800',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    orange: 'border-orange-200 bg-orange-50 text-orange-800',
    rose: 'border-rose-200 bg-rose-50 text-rose-800',
    slate: 'border-slate-200 bg-slate-100 text-slate-700',
    teal: 'border-teal-200 bg-teal-50 text-[#006b60]',
    navy: 'border-slate-300 bg-[#0B192C] text-white',
    violet: 'border-violet-200 bg-violet-50 text-violet-800',
};

/** Insignia con texto + icono + color (nunca depende sólo del color). */
export function Badge({ children, tone = 'slate', icon, className = '' }) {
    return (
        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone] || TONES.slate} ${className}`}>
            {icon && <Icon name={icon} className="h-3.5 w-3.5" strokeWidth={2.2} />}
            {children}
        </span>
    );
}

export function StatusBadge({ status, label }) {
    const key = String(status || '').toLowerCase();
    const [text, tone, icon] = STATUS[key] || [label || (status ? String(status).replace(/_/g, ' ') : 'Sin estado'), 'slate', 'info'];
    return <Badge tone={tone} icon={icon}>{label || text}</Badge>;
}

export function statusLabel(status) {
    return STATUS[String(status || '').toLowerCase()]?.[0] || String(status || 'Sin estado').replace(/_/g, ' ');
}

export function EmptyState({ icon = 'inbox', title, description, action }) {
    return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm ring-1 ring-slate-200">
                <Icon name={icon} />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-800">{title}</p>
            {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export function Alert({ tone = 'info', title, children, onDismiss }) {
    const map = {
        info: ['border-sky-200 bg-sky-50 text-sky-900', 'info'],
        success: ['border-emerald-200 bg-emerald-50 text-emerald-900', 'checkCircle'],
        warning: ['border-amber-200 bg-amber-50 text-amber-900', 'alert'],
        error: ['border-rose-200 bg-rose-50 text-rose-900', 'xCircle'],
    };
    const [cls, icon] = map[tone] || map.info;
    return (
        <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${cls}`}>
            <Icon name={icon} className="mt-0.5 h-5 w-5" />
            <div className="min-w-0 flex-1">
                {title && <p className="font-semibold">{title}</p>}
                {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
            </div>
            {onDismiss && (
                <button type="button" onClick={onDismiss} aria-label="Cerrar mensaje" className={`rounded p-0.5 opacity-70 hover:opacity-100 ${focusRing}`}>
                    <Icon name="x" className="h-4 w-4" />
                </button>
            )}
        </div>
    );
}

export function Spinner({ className = 'h-4 w-4', label = 'Cargando' }) {
    return (
        <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" role="status" aria-label={label}>
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
        </svg>
    );
}

export function LoadingBlock({ label = 'Cargando información…' }) {
    return (
        <div className="flex items-center justify-center gap-3 py-10 text-sm text-slate-500">
            <Spinner className="h-5 w-5 text-[#00A896]" label={label} />
            {label}
        </div>
    );
}

/* -------------------------------------------------------------------------- */
/* Formularios                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Campo con etiqueta explícita, ayuda y error. El hijo recibe id/aria vía render prop
 * o se asocia por `htmlFor` si se pasa `id`.
 */
export function Field({ label, id, error, help, required, children, className = '' }) {
    const autoId = useId();
    const fieldId = id || autoId;
    const describedBy = error ? `${fieldId}-error` : help ? `${fieldId}-help` : undefined;
    const controlProps = { id: fieldId, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined };
    const isControl = isValidElement(children) && ['input', 'select', 'textarea'].includes(children.type);
    const content = typeof children === 'function'
        ? children(controlProps)
        : isControl
            ? cloneElement(children, { ...controlProps, ...children.props, id: children.props.id || fieldId })
            : children;
    const labelFor = isControl ? (children.props.id || fieldId) : fieldId;
    return (
        <div className={className}>
            {label && (
                <label htmlFor={labelFor} className={labelClass}>
                    {label}
                    {required && <span className="ml-0.5 text-rose-600" aria-hidden="true">*</span>}
                </label>
            )}
            {content}
            {help && !error && <p id={`${fieldId}-help`} className={hint}>{help}</p>}
            {error && (
                <p id={`${fieldId}-error`} className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-700">
                    <Icon name="alert" className="h-3.5 w-3.5" /> {error}
                </p>
            )}
        </div>
    );
}

/* -------------------------------------------------------------------------- */
/* Tablas                                                                     */
/* -------------------------------------------------------------------------- */

export function TableWrap({ children, caption }) {
    return (
        <div className="smart-scroll -mx-px overflow-x-auto">
            <table className="w-full min-w-full text-left text-sm">
                {caption && <caption className="sr-only">{caption}</caption>}
                {children}
            </table>
        </div>
    );
}

/* -------------------------------------------------------------------------- */
/* Modal accesible                                                            */
/* -------------------------------------------------------------------------- */

export function Dialog({ open, onClose, title, description, children, footer, size = 'lg', closeDisabled = false }) {
    const sizes = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' };
    useEffect(() => {
        if (!open) return undefined;
        const original = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = original;
        };
    }, [open]);
    return (
        <Transition show={!!open} as={Fragment}>
            <HeadlessDialog as="div" className="relative z-[60]" onClose={closeDisabled ? () => {} : onClose}>
                <TransitionChild as={Fragment} enter="ease-out duration-150" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
                    <div className="fixed inset-0 bg-[#0B192C]/60" aria-hidden="true" />
                </TransitionChild>
                <div className="fixed inset-0 overflow-y-auto">
                    <div className="flex min-h-full items-end justify-center p-0 sm:items-center sm:p-6">
                        <TransitionChild as={Fragment} enter="ease-out duration-150" enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95" enterTo="opacity-100 translate-y-0 sm:scale-100" leave="ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
                            <DialogPanel className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#f3f7f7] shadow-xl sm:rounded-2xl ${sizes[size] || sizes.lg}`}>
                                <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
                                    <div className="min-w-0">
                                        <DialogTitle className="text-lg font-semibold text-[#0B192C]">{title}</DialogTitle>
                                        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
                                    </div>
                                    <button type="button" onClick={onClose} disabled={closeDisabled} aria-label="Cerrar" className={`rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40 ${focusRing}`}>
                                        <Icon name="x" />
                                    </button>
                                </div>
                                <div className="smart-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
                                {footer && <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:justify-end">{footer}</div>}
                            </DialogPanel>
                        </TransitionChild>
                    </div>
                </div>
            </HeadlessDialog>
        </Transition>
    );
}

/** Lista de definición compacta para fichas de detalle. */
export function DetailList({ items = [], columns = 2 }) {
    return (
        <dl className={`grid gap-x-6 gap-y-4 ${columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {items.filter(Boolean).map(([term, value]) => (
                <div key={term} className="min-w-0">
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{term}</dt>
                    <dd className="mt-0.5 break-words text-sm font-medium text-slate-900">{value ?? '—'}</dd>
                </div>
            ))}
        </dl>
    );
}

export function Avatar({ name, size = 'h-9 w-9 text-xs', colors = 'bg-[#00A896]/15 text-[#006b60]' }) {
    const initials = (name || '?')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');
    return (
        <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${colors} ${size}`}>
            {initials}
        </span>
    );
}
