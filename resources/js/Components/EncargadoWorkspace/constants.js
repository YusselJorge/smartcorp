export const SUBTLE_SCROLLBAR =
    '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full';

export const SURFACE_CARD =
    'rounded-2xl border border-slate-200 bg-white shadow-sm';

export const DOCUMENT_CATEGORIES = [
    { value: 'tecnico_ingenieria', label: 'Técnico / Ingeniería', tone: 'teal' },
    { value: 'operativo_instalaciones', label: 'Operativo / Instalaciones', tone: 'sky' },
    { value: 'facturacion_finanzas', label: 'Facturación / Finanzas', tone: 'amber' },
    { value: 'contratos_comercial', label: 'Contratos / Comercial', tone: 'violet' },
];

export const CATEGORY_MAP = Object.fromEntries(
    DOCUMENT_CATEGORIES.map((category) => [category.value, category]),
);

export const SOURCE_BADGES = {
    imap_email: { label: 'IMAP', tone: 'teal' },
    hubspot_crm: { label: 'HubSpot', tone: 'orange' },
    manual_upload: { label: 'Manual', tone: 'slate' },
};

export const TASK_COLUMNS = [
    { key: 'por_hacer', label: 'Por hacer', tone: 'slate' },
    { key: 'en_progreso', label: 'En progreso', tone: 'sky' },
    { key: 'terminado', label: 'Terminado', tone: 'green' },
];

export const TASK_PRIORITIES = {
    alta: { label: 'Alta', tone: 'rose' },
    urgente: { label: 'Urgente', tone: 'rose' },
    media: { label: 'Media', tone: 'amber' },
    baja: { label: 'Baja', tone: 'slate' },
};

export function safeRoute(name, params, fallback) {
    try {
        if (typeof route === 'function') {
            return route(name, params);
        }
    } catch {
        // Fallback cuando Ziggy no está inicializado.
    }
    return fallback;
}

export function formatFileSize(bytes) {
    const size = Number(bytes || 0);
    if (!size) return '—';
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function getDueDateState(dueDate, status) {
    if (!dueDate || status === 'entregado') {
        return { isOverdue: false, isDueSoon: false };
    }
    const clean = String(dueDate).slice(0, 10);
    const target = new Date(`${clean}T23:59:59`);
    if (Number.isNaN(target.getTime())) {
        return { isOverdue: false, isDueSoon: false };
    }
    const now = new Date();
    const diffDays = (target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    return {
        isOverdue: diffDays < 0,
        isDueSoon: diffDays >= 0 && diffDays <= 5,
    };
}
