import { useEffect, useState } from 'react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import ProjectSelector from '@/Components/ProjectSelector';
import { Alert, Badge, DetailList, EmptyState, Icon, Section, StatusBadge } from '@/Components/UI';
import { button, errorMessage, input, link as linkCls, secondary } from '@/Support/ui';

export default function CierreProyecto({
    projects = [],
    project,
    conformity,
    latestReport,
}) {
    const [linkData, setLinkData] = useState(null);
    const [copied, setCopied] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        setLinkData(null);
        setCopied(false);
        setError('');
    }, [project?.id]);

    async function generate() {
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.post(
                `/api/v1/projects/${project.id}/client-portal-link`,
            );
            setLinkData(data);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    const copyToClipboard = async () => {
        if (!linkData?.portal_page_url) return;
        try {
            if (!navigator.clipboard?.writeText) throw new Error();
            await navigator.clipboard.writeText(linkData.portal_page_url);
            setCopied(true);
            setTimeout(() => setCopied(false), 3000);
        } catch {
            setError('No se pudo copiar el enlace. Selecciónalo y cópialo manualmente.');
        }
    };

    return (
        <OperationalLayout
            title="Cierre de Proyecto y Entrega Técnica"
            description="Validación de entregas finales, dictamen de calidad y firma de conformidad digital por el cliente."
        >
            <ProjectSelector
                projects={projects}
                project={project}
                path="/cierre-proyecto"
            />

            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}

            {project ? (
                <div className="space-y-6">
                    {/* Encabezado y Estado del Proyecto */}
                    <Section
                        title={`${project.code} · ${project.name}`}
                        description={`Cliente: ${project.client_name || 'Sin cliente registrado'}`}
                        actions={<StatusBadge status={project.status?.name} />}
                    >
                        <DetailList
                            columns={3}
                            items={[
                                ['Ubicación', project.address || '—'],
                                ['Fecha inicio', project.start_date || '—'],
                                ['Fecha término', project.end_date || '—'],
                            ]}
                        />
                    </Section>

                    {/* Fila: Último Reporte Validado & Estado de Conformidad */}
                    <div className="grid gap-6 lg:grid-cols-2">
                        {/* Tarjeta: Último Reporte Validado por Calidad */}
                        <Section
                            title="Último Reporte Técnico Aprobado"
                            description="Dictamen de auditoría que avala la conclusión de actividades técnicas."
                            actions={
                                latestReport && (
                                    <Badge tone="green" icon="checkCircle">
                                        Auditado OK
                                    </Badge>
                                )
                            }
                        >
                            {latestReport ? (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                                        <span>Fecha del reporte: <strong>{latestReport.report_date?.slice(0, 10)}</strong></span>
                                        <span>Avance: <strong>{latestReport.progress_increment || 0}%</strong></span>
                                    </div>
                                    <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200/80 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                                        {latestReport.summary_activities}
                                    </div>
                                    <div className="pt-2 flex justify-end">
                                        <a
                                            className={`${secondary} text-xs`}
                                            href={`/api/v1/daily-reports/${latestReport.id}/export/pdf`}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <Icon name="download" className="h-3.5 w-3.5 text-[#00A896]" />
                                            Ver PDF firmado del reporte
                                        </a>
                                    </div>
                                </div>
                            ) : (
                                <EmptyState
                                    icon="clipboard"
                                    title="Sin reporte validado por auditoría"
                                    description="Aún no se ha auditado y aprobado un reporte diario definitivo para esta obra."
                                />
                            )}
                        </Section>

                        {/* Tarjeta: Estado de Conformidad del Cliente */}
                        <Section
                            title="Acta de Conformidad del Cliente"
                            description="Validación y firma digital del cliente externo para cerrar el expediente."
                            actions={
                                conformity ? (
                                    <Badge tone="green" icon="checkCircle">
                                        Firmada
                                    </Badge>
                                ) : (
                                    <Badge tone="amber" icon="clock">
                                        Pendiente de firma
                                    </Badge>
                                )
                            }
                        >
                            {conformity ? (
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
                                    <div className="flex items-center gap-2">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white">
                                            <Icon name="check" className="h-4 w-4" />
                                        </span>
                                        <div>
                                            <h4 className="text-sm font-bold text-emerald-950">
                                                Conformidad Recibida y Registrada
                                            </h4>
                                            <p className="text-xs text-emerald-800">
                                                Firmado el {conformity.signed_at?.slice(0, 10) || 'Recientemente'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="rounded-lg bg-white p-3 border border-emerald-200/60 text-xs text-slate-700">
                                        <p className="font-semibold text-slate-900 mb-1">Comentarios del cliente:</p>
                                        <p className="italic">
                                            "{conformity.client_comments || 'Sin comentarios adicionales.'}"
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <p className="text-xs text-slate-600 leading-relaxed">
                                        Genera un enlace seguro con vigencia temporal para que el cliente acceda a la vista de conformidad, revise el resumen del proyecto y plasme su firma digital.
                                    </p>
                                    <button
                                        type="button"
                                        className={`${button} text-xs w-full sm:w-auto`}
                                        disabled={busy}
                                        onClick={generate}
                                    >
                                        <Icon name="link" className="h-3.5 w-3.5" />
                                        {busy ? 'Generando enlace…' : 'Generar enlace de firma digital'}
                                    </button>

                                    {linkData && (
                                        <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3">
                                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                                                Enlace para compartir con el cliente
                                                <div className="mt-1.5 flex gap-2">
                                                    <input
                                                        className={`${input} text-xs font-mono bg-white`}
                                                        readOnly
                                                        value={linkData.portal_page_url}
                                                        onFocus={(e) => e.target.select()}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={copyToClipboard}
                                                        className={`${secondary} text-xs shrink-0`}
                                                    >
                                                        {copied ? '¡Copiado!' : 'Copiar'}
                                                    </button>
                                                </div>
                                            </label>

                                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                                <a
                                                    className={`${secondary} text-xs`}
                                                    href={linkData.portal_page_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    <Icon name="eye" className="h-3.5 w-3.5" />
                                                    Abrir portal cliente
                                                </a>
                                                <a
                                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#20ba59] transition"
                                                    href={`https://wa.me/?text=${encodeURIComponent(`Estimado cliente, compartimos el enlace para la conformidad digital del proyecto ${project.code}: ${linkData.portal_page_url}`)}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    Compartir por WhatsApp
                                                </a>
                                            </div>

                                            {linkData.expires_at && (
                                                <p className="text-[11px] text-slate-500 font-medium">
                                                    Enlace seguro válido hasta: {linkData.expires_at}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </Section>
                    </div>
                </div>
            ) : (
                <EmptyState
                    icon="folder"
                    title="Selecciona un proyecto"
                    description="Elige un proyecto activo para gestionar su proceso de cierre y entrega formal."
                />
            )}
        </OperationalLayout>
    );
}
