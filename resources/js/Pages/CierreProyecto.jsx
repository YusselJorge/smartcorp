import { useEffect, useState } from 'react';
import axios from 'axios';
import { useForm, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import ProjectSelector from '@/Components/ProjectSelector';
import {
    Alert,
    Badge,
    DetailList,
    Dialog,
    EmptyState,
    Icon,
    Section,
    Spinner,
    StatusBadge,
} from '@/Components/UI';
import { button, errorMessage, focusRing, formatDate, input, secondary } from '@/Support/ui';

export default function CierreProyecto({
    projects = [],
    project,
    conformity,
    latestReport,
    can_close_project = false,
    closureRequirements = {},
}) {
    const { flash = {} } = usePage().props;
    const [flashSuccess, setFlashSuccess] = useState(flash?.success || '');
    const [flashError, setFlashError] = useState(flash?.error || '');

    useEffect(() => {
        setFlashSuccess(flash?.success || '');
        setFlashError(flash?.error || '');
    }, [flash]);

    const [linkData, setLinkData] = useState(null);
    const [copied, setCopied] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

    const closeForm = useForm({});

    useEffect(() => {
        setLinkData(null);
        setCopied(false);
        setError('');
        setConfirmCloseOpen(false);
        closeForm.clearErrors();
    }, [project?.id]);

    async function generate() {
        if (project?.is_locked) return;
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

    function submitCloseProject(event) {
        event.preventDefault();
        if (!project || closeForm.processing) return;

        closeForm.post(`/proyectos/${project.id}/cerrar`, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmCloseOpen(false);
            },
        });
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

    const isLocked = Boolean(project?.is_locked);
    const readyToClose = Boolean(
        closureRequirements.auditor_approved && closureRequirements.client_signed,
    );
    const closeErrors = Object.values(closeForm.errors || {}).flat().filter(Boolean);

    return (
        <OperationalLayout
            title="Cierre de Proyecto y Entrega Técnica"
            description="Validación de entregas finales, dictamen de calidad y firma de conformidad digital por el cliente."
            shellClassName="bg-[#F8FAFC]"
        >
            <ProjectSelector
                projects={projects}
                project={project}
                path="/cierre-proyecto"
            />

            {flashSuccess && (
                <Alert tone="success" onDismiss={() => setFlashSuccess('')}>
                    {flashSuccess}
                </Alert>
            )}
            {flashError && (
                <Alert tone="error" onDismiss={() => setFlashError('')}>
                    {flashError}
                </Alert>
            )}
            {error && (
                <Alert tone="error" onDismiss={() => setError('')}>
                    {error}
                </Alert>
            )}

            {project ? (
                <div className="space-y-6">
                    {/* Banner Sobrio de Modo Solo Lectura cuando is_locked === true */}
                    {isLocked && (
                        <div
                            role="status"
                            className="flex flex-col gap-2 rounded-2xl border border-slate-300 bg-slate-100 px-5 py-4 text-[#0B192C] sm:flex-row sm:items-center sm:justify-between"
                        >
                            <div className="flex items-start gap-3">
                                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B192C] text-white">
                                    <Icon name="shield" className="h-4 w-4 text-[#2dd4bf]" />
                                </span>
                                <div>
                                    <p className="text-sm font-bold leading-snug">
                                        Obra cerrada (Solo lectura) · Expediente final consolidado y sincronizado a Ganado Terminado
                                    </p>
                                    {project.closed_at && (
                                        <p className="mt-0.5 text-xs text-slate-600">
                                            Fecha de cierre definitivo: {formatDate(project.closed_at, true)}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <Badge tone="navy" icon="checkCircle">
                                Solo lectura
                            </Badge>
                        </div>
                    )}

                    {/* Cierre Definitivo de Obra */}
                    {!isLocked && (
                        <Section
                            title="Cierre Definitivo de Obra"
                            description="Verifica ambos requisitos obligatorios antes de consolidar el expediente y bloquear la operación."
                            actions={
                                can_close_project && (
                                    <button
                                        type="button"
                                        disabled={closeForm.processing || !readyToClose}
                                        onClick={() => {
                                            closeForm.clearErrors();
                                            setConfirmCloseOpen(true);
                                        }}
                                        className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#13294a] disabled:cursor-not-allowed disabled:opacity-45 ${focusRing}`}
                                    >
                                        <Icon name="flag" className="h-4 w-4 text-[#2dd4bf]" />
                                        Cerrar Obra y Bloquear Expediente
                                    </button>
                                )
                            }
                        >
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
                                    <span className="font-semibold text-slate-700">
                                        Auditoría técnica aprobada
                                    </span>
                                    <Badge
                                        tone={closureRequirements.auditor_approved ? 'green' : 'amber'}
                                        icon={closureRequirements.auditor_approved ? 'checkCircle' : 'clock'}
                                    >
                                        {closureRequirements.auditor_approved ? 'Aprobada' : 'Pendiente'}
                                    </Badge>
                                </div>
                                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
                                    <span className="font-semibold text-slate-700">
                                        Conformidad y firma del cliente
                                    </span>
                                    <Badge
                                        tone={closureRequirements.client_signed ? 'green' : 'amber'}
                                        icon={closureRequirements.client_signed ? 'checkCircle' : 'clock'}
                                    >
                                        {closureRequirements.client_signed ? 'Verificada' : 'Pendiente'}
                                    </Badge>
                                </div>
                            </div>
                        </Section>
                    )}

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
                                    <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                                        <span>
                                            Fecha del reporte: <strong>{latestReport.report_date?.slice(0, 10)}</strong>
                                        </span>
                                        <span>
                                            Avance: <strong>{latestReport.progress_increment || 0}%</strong>
                                        </span>
                                    </div>
                                    <div className="whitespace-pre-wrap rounded-lg border border-slate-200/80 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                                        {latestReport.summary_activities}
                                    </div>
                                    <div className="flex justify-end pt-2">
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
                                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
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
                                    <div className="rounded-lg border border-emerald-200/60 bg-white p-3 text-xs text-slate-700">
                                        <p className="mb-1 font-semibold text-slate-900">Comentarios del cliente:</p>
                                        <p className="italic">
                                            "{conformity.client_comments || 'Sin comentarios adicionales.'}"
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <p className="text-xs leading-relaxed text-slate-600">
                                        Genera un enlace seguro con vigencia temporal para que el cliente acceda a la vista de conformidad, revise el resumen del proyecto y plasme su firma digital.
                                    </p>
                                    <button
                                        type="button"
                                        className={`${button} w-full text-xs sm:w-auto`}
                                        disabled={busy || isLocked}
                                        onClick={generate}
                                    >
                                        <Icon name="link" className="h-3.5 w-3.5" />
                                        {busy ? 'Generando enlace…' : 'Generar enlace de firma digital'}
                                    </button>

                                    {linkData && (
                                        <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4">
                                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                                                Enlace para compartir con el cliente
                                                <div className="mt-1.5 flex gap-2">
                                                    <input
                                                        className={`${input} bg-white font-mono text-xs`}
                                                        readOnly
                                                        value={linkData.portal_page_url}
                                                        onFocus={(e) => e.target.select()}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={copyToClipboard}
                                                        className={`${secondary} shrink-0 text-xs`}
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
                                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#20ba59]"
                                                    href={`https://wa.me/?text=${encodeURIComponent(`Estimado cliente, compartimos el enlace para la conformidad digital del proyecto ${project.code}: ${linkData.portal_page_url}`)}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    Compartir por WhatsApp
                                                </a>
                                            </div>

                                            {linkData.expires_at && (
                                                <p className="text-[11px] font-medium text-slate-500">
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

            {/* MODAL DE CONFIRMACIÓN DE CIERRE Y BLOQUEO */}
            <Dialog
                open={confirmCloseOpen}
                onClose={() => !closeForm.processing && setConfirmCloseOpen(false)}
                closeDisabled={closeForm.processing}
                size="md"
                title="Confirmar Cierre de Obra y Bloqueo"
                description={project ? `${project.code} · ${project.name}` : ''}
            >
                {project && (
                    <form onSubmit={submitCloseProject} className="space-y-4">
                        {closeErrors.length > 0 && (
                            <Alert tone="error">{closeErrors.join(' ')}</Alert>
                        )}

                        <p className="text-sm leading-relaxed text-slate-700">
                            Al confirmar, el proyecto pasará al estado{' '}
                            <strong className="text-[#0B192C]">12 · Terminado</strong>, el expediente
                            quedará protegido en <strong className="text-[#0B192C]">modo solo lectura</strong>{' '}
                            y se registrará la transición comercial a{' '}
                            <strong className="text-[#0B192C]">Ganado Terminado</strong>.
                        </p>

                        <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-slate-600">
                            No podrán editarse tareas, cuadrillas, asignaciones ni requisiciones una vez
                            bloqueado el expediente.
                        </div>

                        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                disabled={closeForm.processing}
                                onClick={() => setConfirmCloseOpen(false)}
                                className={secondary}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={closeForm.processing}
                                className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#0B192C] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#13294a] disabled:opacity-50 ${focusRing}`}
                            >
                                {closeForm.processing ? (
                                    <>
                                        <Spinner label="Cerrando obra" />
                                        Cerrando obra…
                                    </>
                                ) : (
                                    <>
                                        <Icon name="flag" className="h-4 w-4 text-[#2dd4bf]" />
                                        Confirmar Cierre y Bloqueo
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </Dialog>
        </OperationalLayout>
    );
}
