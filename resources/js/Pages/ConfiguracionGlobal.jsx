import { useState } from 'react';
import axios from 'axios';
import { Link } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, Badge, EmptyState, Icon, Section } from '@/Components/UI';
import { errorMessage, focusRing } from '@/Support/ui';

export default function ConfiguracionGlobal() {
    const [busy, setBusy] = useState('');
    const [history, setHistory] = useState([]);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    async function sync(source) {
        setBusy(source);
        setError('');
        setNotice('');
        try {
            const { data } = await axios.post(
                `/api/v1/integrations/${source}/trigger-sync`,
            );
            if (data.success === false) {
                setError(
                    data.message ||
                        'La sincronización terminó con incidencias. Revisa la conexión y los documentos recibidos.',
                );
            } else {
                setNotice(data.message || 'Sincronización ejecutada exitosamente.');
                setTimeout(() => setNotice(''), 5000);
            }
            setHistory((prev) => [
                {
                    id: Date.now(),
                    source,
                    date: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                    message: data.message || 'Sincronización finalizada.',
                    result: data.data || data,
                },
                ...prev,
            ]);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy('');
        }
    }

    return (
        <OperationalLayout
            eyebrow="Administración · Integraciones"
            breadcrumbParent="Configuración"
            breadcrumbTitle="Conexiones API"
            title="Conexiones e Integraciones API"
            description="Ejecución de sincronizaciones manuales con SAP/IMAP y HubSpot CRM v3 configuradas en el servidor."
            actions={
                <Link
                    href="/configuracion"
                    className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] shadow-sm transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] ${focusRing}`}
                >
                    <Icon name="arrowLeft" className="h-4 w-4 text-slate-500" />
                    Usuarios y permisos
                </Link>
            }
        >
            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}
            {notice && <Alert tone="success" onDismiss={() => setNotice('')}>{notice}</Alert>}

            {/* Tarjetas de Integración */}
            <div className="grid gap-6 lg:grid-cols-2">
                {/* SAP / IMAP */}
                <Section
                    className="flex h-full flex-col overflow-hidden"
                    title="Motor de Ingesta IMAP (SAP)"
                    description="Extracción y clasificación de correos con órdenes de compra y planos adjuntos."
                    actions={<Badge tone="teal" icon="inbox" className="shrink-0 whitespace-nowrap">IMAP4 SSL</Badge>}
                >
                    <div className="flex flex-1 flex-col justify-between gap-5">
                        <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-4 text-xs shadow-sm">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                <span className="font-medium text-slate-500">Servidor configurado</span>
                                <span className="font-mono font-semibold text-[#0B192C] break-all text-right">
                                    imap.smartcorp.com.mx
                                </span>
                            </div>
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2">
                                <span className="font-medium text-slate-500">Puerto / Seguridad</span>
                                <span className="font-semibold text-slate-800">993 (SSL/TLS)</span>
                            </div>
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2">
                                <span className="font-medium text-slate-500">Endpoint API</span>
                                <span className="font-mono text-[11px] text-slate-600 break-all text-right">
                                    /api/v1/integrations/imap/trigger-sync
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 border-t border-slate-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                                <span className="h-2 w-2 rounded-full bg-[#00A896]" aria-hidden="true" />
                                Ejecución manual bajo demanda
                            </span>
                            <button
                                type="button"
                                className={`inline-flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#00A896] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-teal-900/15 transition-all duration-150 hover:bg-[#008f80] hover:shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto ${focusRing}`}
                                disabled={!!busy}
                                onClick={() => sync('imap')}
                            >
                                <Icon name="refresh" className={`h-4 w-4 ${busy === 'imap' ? 'animate-spin' : ''}`} />
                                {busy === 'imap' ? 'Sincronizando buzón…' : 'Sincronizar IMAP'}
                            </button>
                        </div>
                    </div>
                </Section>

                {/* HubSpot CRM */}
                <Section
                    className="flex h-full flex-col overflow-hidden"
                    title="Conexión API HubSpot v3"
                    description="Importación automática de tratos comerciales cerrados en la etapa 'Ganado Ejecución'."
                    actions={<Badge tone="violet" icon="box" className="shrink-0 whitespace-nowrap">REST API v3</Badge>}
                >
                    <div className="flex flex-1 flex-col justify-between gap-5">
                        <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-4 text-xs shadow-sm">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                <span className="font-medium text-slate-500">Pipeline</span>
                                <span className="font-semibold text-[#0B192C] text-right">Deals de Instalaciones</span>
                            </div>
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2">
                                <span className="font-medium text-slate-500">Etapa monitoreada</span>
                                <span className="font-bold text-[#6D28D9]">Ganado Ejecución</span>
                            </div>
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2">
                                <span className="font-medium text-slate-500">Endpoint API</span>
                                <span className="font-mono text-[11px] text-slate-600 break-all text-right">
                                    /api/v1/integrations/hubspot/trigger-sync
                                </span>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 border-t border-slate-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                                <span className="h-2 w-2 rounded-full bg-[#6D28D9]" aria-hidden="true" />
                                Sincronización de negocios activos
                            </span>
                            <button
                                type="button"
                                className="inline-flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#6D28D9] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-900/15 transition-all duration-150 hover:bg-[#5b21b6] hover:shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
                                disabled={!!busy}
                                onClick={() => sync('hubspot')}
                            >
                                <Icon name="refresh" className={`h-4 w-4 ${busy === 'hubspot' ? 'animate-spin' : ''}`} />
                                {busy === 'hubspot' ? 'Consultando Deals…' : 'Sincronizar HubSpot'}
                            </button>
                        </div>
                    </div>
                </Section>
            </div>

            {/* Historial de Resultados de la Sesión Actual */}
            <Section
                title="Historial de Sincronizaciones Recientes"
                description="Auditoría de ejecuciones detonadas manualmente durante esta sesión."
            >
                {history.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                        {history.map((event) => (
                            <div key={event.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Badge tone={event.source === 'imap' ? 'teal' : 'violet'}>
                                            {event.source.toUpperCase()}
                                        </Badge>
                                        <span className="text-xs font-semibold text-slate-800">
                                            {event.message}
                                        </span>
                                    </div>
                                    <span className="text-xs text-slate-400 font-mono">
                                        {event.date}
                                    </span>
                                </div>
                                <div className="flex items-center gap-4 text-xs text-slate-500">
                                    <span>Proyectos creados: <strong className="text-slate-800">{event.result.projects_created ?? 0}</strong></span>
                                    <span>Documentos procesados: <strong className="text-slate-800">{event.result.documents_created ?? 0}</strong></span>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        icon="clock"
                        title="Sin ejecuciones en esta sesión"
                        description="Haz clic en cualquiera de los botones de sincronización para conectar con los servidores de SAP o HubSpot."
                    />
                )}
            </Section>
        </OperationalLayout>
    );
}
