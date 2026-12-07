import { useMemo, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import {
    Alert,
    Avatar,
    Badge,
    Dialog,
    EmptyState,
    Icon,
    StatusBadge,
} from '@/Components/UI';
import { focusRing, formatDate, input, secondary } from '@/Support/ui';

const subtleScrollbar =
    '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full';

const surfaceCard = 'rounded-2xl border border-slate-200 bg-white shadow-sm';

const TECH_CATEGORY_LABELS = {
    tecnico_ingenieria: { label: 'Técnico / Ingeniería', tone: 'teal' },
    operativo_instalaciones: { label: 'Operativo / Instalaciones', tone: 'sky' },
};

const PRIORITY_BADGES = {
    urgente: { label: 'Urgente', tone: 'rose' },
    alta: { label: 'Alta', tone: 'rose' },
    media: { label: 'Media', tone: 'amber' },
    baja: { label: 'Baja', tone: 'slate' },
};

function formatFileSize(bytes) {
    const size = Number(bytes || 0);
    if (!size) return '';
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function isDateOverdue(dateStr) {
    if (!dateStr) return false;
    const clean = String(dateStr).slice(0, 10);
    const target = new Date(`${clean}T23:59:59`);
    return !Number.isNaN(target.getTime()) && target < new Date();
}

function isVideoEvidence(evidence) {
    const source = evidence?.photo_evidence_path || evidence?.url || '';
    return /\.(mp4|mov|avi|webm)$/i.test(source);
}

function buildMapsUrl(project) {
    if (!project) return null;
    if (
        project.latitude !== null &&
        project.latitude !== undefined &&
        project.longitude !== null &&
        project.longitude !== undefined
    ) {
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${project.latitude},${project.longitude}`)}`;
    }
    if (project.address) {
        return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(project.address)}`;
    }
    return null;
}

export default function OnboardingExpress({
    projects = [],
    project = null,
    technicalDocuments = [],
    kanbanSummary = { counts: { por_hacer: 0, en_progreso: 0, terminado: 0 }, tasks: [] },
    pendingDocuments = [],
    weeklyReports = [],
    recentNodes = [],
}) {
    const { permissions = {}, errors = {} } = usePage().props;
    const [activeEvidence, setActiveEvidence] = useState(null);

    const mapsUrl = useMemo(() => buildMapsUrl(project), [project]);

    const { leaders, techs } = useMemo(() => {
        const active = (project?.assignments || []).filter((a) => a.is_active !== false);
        return {
            leaders: active.filter((a) => a.project_role === 'lider_cuadrilla'),
            techs: active.filter((a) =>
                ['apoyo_tecnico', 'tecnico'].includes(a.project_role),
            ),
        };
    }, [project]);

    const progress = Math.min(100, Math.max(0, Number(project?.progress_percentage) || 0));
    const counts = kanbanSummary?.counts || { por_hacer: 0, en_progreso: 0, terminado: 0 };
    const priorityTasks = kanbanSummary?.tasks || [];

    const handleProjectChange = (projectId) => {
        if (!projectId) return;
        router.get('/incorporacion', { project_id: projectId }, { preserveScroll: true });
    };

    const pageErrors = Object.values(errors || {}).flat().filter(Boolean);

    return (
        <OperationalLayout
            title="Expediente Técnico de Obra"
            breadcrumbParent="Seguimiento"
            breadcrumbTitle="Onboarding Express"
            eyebrow="UI 3.1 · ONBOARDING EXPRESS"
            description="Ficha técnica de contexto para cuadrillas en campo: planos vigentes, tareas urgentes e historial de la última semana."
            shellClassName="bg-[#F8FAFC]"
        >
            {pageErrors.length > 0 && <Alert tone="error">{pageErrors.join(' ')}</Alert>}

            {/* Selector desplegable de obra activa */}
            <section className={`${surfaceCard} p-4`}>
                <label
                    htmlFor="onboarding-project-select"
                    className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500"
                >
                    <Icon name="folder" className="h-4 w-4 text-[#00A896]" />
                    Obra Activa
                </label>
                <select
                    id="onboarding-project-select"
                    value={project?.id || ''}
                    disabled={!projects.length}
                    onChange={(e) => handleProjectChange(e.target.value)}
                    className={`${input} min-h-[46px] text-sm font-semibold`}
                >
                    {!projects.length && (
                        <option value="">No tienes obras asignadas actualmente</option>
                    )}
                    {projects.map((item) => (
                        <option key={item.id} value={item.id}>
                            {item.code} · {item.name}
                        </option>
                    ))}
                </select>
            </section>

            {project ? (
                <div className="space-y-6">
                    {/* ===================================================== */}
                    {/* TARJETA DE FICHA GENERAL DE LA OBRA                   */}
                    {/* ===================================================== */}
                    <section className={`${surfaceCard} p-5 space-y-5`}>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded-lg bg-[#0B192C] px-2.5 py-1 font-mono text-xs font-bold text-white">
                                        {project.sap_id ? `SAP ${project.sap_id}` : project.code}
                                    </span>
                                    {project.sap_id && (
                                        <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-600">
                                            {project.code}
                                        </span>
                                    )}
                                </div>
                                <h2 className="break-words text-xl font-extrabold text-[#0B192C] sm:text-2xl">
                                    {project.name}
                                </h2>
                                <p className="text-sm font-medium text-slate-600">
                                    Cliente:{' '}
                                    <strong className="text-slate-900">
                                        {project.client_name || 'Sin cliente registrado'}
                                    </strong>
                                </p>
                            </div>
                            <div className="shrink-0">
                                <StatusBadge status={project.status?.name} />
                            </div>
                        </div>

                        {/* Dirección + Botón Google Maps */}
                        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Ubicación de Obra
                                </p>
                                <p className="mt-0.5 break-words text-sm font-medium text-slate-800">
                                    {project.address || 'Sin dirección registrada'}
                                </p>
                            </div>
                            {mapsUrl && (
                                <a
                                    href={mapsUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0B192C] shadow-xs transition hover:border-[#00A896] hover:text-[#007f72] ${focusRing}`}
                                >
                                    <Icon name="link" className="h-4 w-4 text-[#00A896]" />
                                    Abrir en Google Maps
                                </a>
                            )}
                        </div>

                        {/* Barra de avance */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-bold text-[#0B192C]">
                                <span>Avance General de Obra</span>
                                <span className="tabular-nums text-[#007f72]">
                                    {progress.toFixed(0)}%
                                </span>
                            </div>
                            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                    className="h-full rounded-full bg-[#00A896] transition-all duration-300"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                        </div>

                        {/* Cuadrilla asignada (destacando al Líder) */}
                        <div className="space-y-2">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Cuadrilla Asignada en Sitio
                            </p>
                            {leaders.length > 0 || techs.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    {leaders.map((item) => (
                                        <span
                                            key={item.id}
                                            className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-[#00A896]/40 bg-[#00A896]/10 px-3 py-1 text-xs font-bold text-[#006b60]"
                                        >
                                            <Avatar name={item.user?.name} size="h-5 w-5 text-[9px]" />
                                            <span>{item.user?.name}</span>
                                            <span className="rounded bg-[#00A896] px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                                                Líder
                                            </span>
                                        </span>
                                    ))}
                                    {techs.map((item) => (
                                        <span
                                            key={item.id}
                                            className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
                                        >
                                            <Avatar name={item.user?.name} size="h-5 w-5 text-[9px]" />
                                            <span>{item.user?.name}</span>
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs italic text-slate-500">
                                    Aún no hay cuadrilla de campo asignada a esta obra.
                                </p>
                            )}
                        </div>

                        {/* Accesos táctiles rápidos (min-h-[48px]) */}
                        {permissions.field && (
                            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                                <Link
                                    href={`/proyectos/${project.id}/nodos`}
                                    className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#13294a] ${focusRing}`}
                                >
                                    <Icon name="node" className="h-5 w-5 text-[#2dd4bf]" />
                                    Registrar Nodo
                                </Link>
                                <Link
                                    href={`/proyectos/${project.id}/reporte-diario`}
                                    className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#00A896] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#008f80] ${focusRing}`}
                                >
                                    <Icon name="clipboard" className="h-5 w-5" />
                                    Reporte Diario
                                </Link>
                            </div>
                        )}
                    </section>

                    {/* ===================================================== */}
                    {/* EXPEDIENTE TÉCNICO VIGENTE (PLANOS Y BOM)             */}
                    {/* ===================================================== */}
                    <section className={`${surfaceCard} p-5 space-y-4`}>
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <h3 className="text-base font-bold text-[#0B192C]">
                                    Expediente Técnico Vigente (Planos y BOM)
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Documentación técnica y operativa autorizada para consulta en campo.
                                </p>
                            </div>
                            <Badge tone="teal" icon="document">
                                {technicalDocuments.length}
                            </Badge>
                        </div>

                        {technicalDocuments.length > 0 ? (
                            <ul className="divide-y divide-slate-100">
                                {technicalDocuments.map((doc) => {
                                    const cat = TECH_CATEGORY_LABELS[doc.classification] || {
                                        label: doc.classification?.replace(/_/g, ' ') || 'Técnico',
                                        tone: 'slate',
                                    };
                                    return (
                                        <li
                                            key={doc.id}
                                            className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                                        >
                                            <div className="flex items-start gap-3 min-w-0">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00A896]/10 text-[#00A896]">
                                                    <Icon name="document" className="h-5 w-5" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="break-all text-sm font-bold text-[#0B192C]">
                                                        {doc.file_name}
                                                    </p>
                                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                                        <Badge tone={cat.tone}>{cat.label}</Badge>
                                                        {doc.file_size_bytes && (
                                                            <span>{formatFileSize(doc.file_size_bytes)}</span>
                                                        )}
                                                        <span>· {formatDate(doc.created_at)}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <a
                                                href={doc.download_url}
                                                className={`inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0B192C] shadow-xs transition hover:border-[#00A896] hover:text-[#007f72] sm:w-auto ${focusRing}`}
                                            >
                                                <Icon name="download" className="h-4 w-4 text-[#00A896]" />
                                                Abrir / Descargar
                                            </a>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <EmptyState
                                icon="document"
                                title="Sin planos ni documentos técnicos"
                                description="Los archivos clasificados en Técnico / Ingeniería u Operativo / Instalaciones aparecerán aquí."
                            />
                        )}
                    </section>

                    {/* ===================================================== */}
                    {/* RESUMEN KANBAN Y DOCUMENTOS PENDIENTES                */}
                    {/* ===================================================== */}
                    <div className="grid gap-6 lg:grid-cols-2">
                        {/* Resumen Kanban y Tareas Urgentes */}
                        <section className={`${surfaceCard} flex flex-col justify-between p-5 space-y-4`}>
                            <div className="space-y-4">
                                <div>
                                    <h3 className="text-base font-bold text-[#0B192C]">
                                        Resumen Kanban y Tareas Urgentes
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Estado general de actividades y prioridades en curso.
                                    </p>
                                </div>

                                <div className="grid grid-cols-3 gap-2.5">
                                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-center">
                                        <p className="text-[11px] font-semibold text-slate-500">Por hacer</p>
                                        <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0B192C]">
                                            {counts.por_hacer ?? 0}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3 text-center">
                                        <p className="text-[11px] font-semibold text-sky-700">En progreso</p>
                                        <p className="mt-1 text-2xl font-extrabold tabular-nums text-sky-900">
                                            {counts.en_progreso ?? 0}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-center">
                                        <p className="text-[11px] font-semibold text-emerald-700">Terminado</p>
                                        <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-900">
                                            {counts.terminado ?? 0}
                                        </p>
                                    </div>
                                </div>

                                {priorityTasks.length > 0 ? (
                                    <ul className="space-y-2.5">
                                        {priorityTasks.map((task) => {
                                            const prio =
                                                PRIORITY_BADGES[task.priority] || PRIORITY_BADGES.media;
                                            return (
                                                <li
                                                    key={task.id}
                                                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-1.5"
                                                >
                                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                                        <p className="text-sm font-bold text-[#0B192C]">
                                                            {task.title}
                                                        </p>
                                                        <div className="flex items-center gap-1.5">
                                                            <Badge tone={prio.tone}>{prio.label}</Badge>
                                                            <StatusBadge status={task.status} />
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                                                        <span>
                                                            Responsable:{' '}
                                                            <strong className="text-slate-800">
                                                                {task.assignee?.name || 'Sin asignar'}
                                                            </strong>
                                                        </span>
                                                        {task.due_date && (
                                                            <span
                                                                className={
                                                                    isDateOverdue(task.due_date)
                                                                        ? 'font-bold text-rose-700'
                                                                        : ''
                                                                }
                                                            >
                                                                Límite: {formatDate(task.due_date)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                ) : (
                                    <EmptyState
                                        icon="checkCircle"
                                        title="Sin tareas urgentes ni en curso"
                                        description="No hay tareas marcadas como prioritarias o en progreso actualmente."
                                    />
                                )}
                            </div>

                            <Link
                                href={`/proyectos/${project.id}/kanban`}
                                className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-[#0B192C] shadow-xs transition hover:border-[#00A896] hover:text-[#007f72] ${focusRing}`}
                            >
                                <Icon name="chart" className="h-4 w-4 text-[#00A896]" />
                                Abrir Tablero Kanban Completo
                            </Link>
                        </section>

                        {/* Documentos Pendientes de la Obra */}
                        <section className={`${surfaceCard} p-5 space-y-4`}>
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <h3 className="text-base font-bold text-[#0B192C]">
                                        Documentos Pendientes de la Obra
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Entregables faltantes con seguimiento de fecha compromiso.
                                    </p>
                                </div>
                                <Badge tone={pendingDocuments.length > 0 ? 'amber' : 'green'}>
                                    {pendingDocuments.length}
                                </Badge>
                            </div>

                            {pendingDocuments.length > 0 ? (
                                <ul className="divide-y divide-slate-100">
                                    {pendingDocuments.map((doc) => {
                                        const overdue = isDateOverdue(doc.due_date);
                                        return (
                                            <li
                                                key={doc.id}
                                                className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0"
                                            >
                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                    <p className="text-sm font-bold text-[#0B192C]">
                                                        {doc.title}
                                                    </p>
                                                    {overdue ? (
                                                        <Badge tone="rose" icon="alert">
                                                            Vencido
                                                        </Badge>
                                                    ) : (
                                                        <Badge tone="amber" icon="clock">
                                                            Pendiente
                                                        </Badge>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                                    <span className="text-slate-600">
                                                        Responsable:{' '}
                                                        <strong className="text-slate-800">
                                                            {doc.responsible_user?.name || 'Sin asignar'}
                                                        </strong>
                                                    </span>
                                                    <span
                                                        className={`font-semibold ${
                                                            overdue ? 'text-rose-700' : 'text-slate-600'
                                                        }`}
                                                    >
                                                        Límite: {formatDate(doc.due_date)}
                                                    </span>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <EmptyState
                                    icon="inbox"
                                    title="Sin entregables pendientes"
                                    description="Todos los documentos requeridos para esta obra han sido cubiertos."
                                />
                            )}
                        </section>
                    </div>

                    {/* ===================================================== */}
                    {/* HISTORIAL SEMANAL CONSOLIDADO (ÚLTIMOS 7 DÍAS)        */}
                    {/* ===================================================== */}
                    <section className={`${surfaceCard} p-5 space-y-5`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-base font-bold text-[#0B192C]">
                                    Historial Semanal Consolidado (Últimos 7 Días)
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Línea de tiempo de reportes diarios, incidencias y evidencia fotográfica reciente.
                                </p>
                            </div>
                            <Badge tone="teal" icon="clock">
                                {weeklyReports.length}{' '}
                                {weeklyReports.length === 1 ? 'reporte' : 'reportes'}
                            </Badge>
                        </div>

                        {weeklyReports.length > 0 ? (
                            <ol className="relative space-y-5 border-l-2 border-[#00A896]/30 pl-5">
                                {weeklyReports.map((report) => {
                                    const evidences = report.evidences || [];
                                    return (
                                        <li key={report.id} className="relative">
                                            <span
                                                aria-hidden="true"
                                                className="absolute -left-[27px] top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white bg-[#00A896] shadow-xs"
                                            />

                                            <article className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                    <div>
                                                        <p className="text-sm font-extrabold text-[#0B192C]">
                                                            {formatDate(report.report_date)}
                                                        </p>
                                                        <p className="text-xs text-slate-600">
                                                            Responsable:{' '}
                                                            <strong className="text-slate-800">
                                                                {report.reporter?.name || 'Técnico de campo'}
                                                            </strong>
                                                        </p>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <Badge tone="navy" icon="clock">
                                                            {Number(report.work_hours || 0).toFixed(1)} hrs
                                                        </Badge>
                                                        {report.progress_increment !== null &&
                                                            report.progress_increment !== undefined && (
                                                                <Badge tone="teal">
                                                                    +{Number(report.progress_increment).toFixed(0)}%
                                                                </Badge>
                                                            )}
                                                        <StatusBadge status={report.status} />
                                                    </div>
                                                </div>

                                                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                                                    {report.summary_activities ||
                                                        'Sin resumen de actividades registrado.'}
                                                </p>

                                                {/* Incidencias destacadas en alerta ámbar */}
                                                {report.issues_encountered && (
                                                    <div
                                                        role="note"
                                                        className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                                                    >
                                                        <Icon
                                                            name="alert"
                                                            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="font-bold">Incidencia reportada</p>
                                                            <p className="mt-0.5 whitespace-pre-wrap">
                                                                {report.issues_encountered}
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Miniaturas clicables de evidencias */}
                                                {evidences.length > 0 && (
                                                    <div className="space-y-2 pt-1">
                                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                            Evidencias ({evidences.length})
                                                        </p>
                                                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                                            {evidences.map((ev, idx) => {
                                                                const src =
                                                                    ev.url ||
                                                                    `/storage/${ev.photo_evidence_path}`;
                                                                const video = isVideoEvidence(ev);
                                                                return (
                                                                    <button
                                                                        key={ev.id || idx}
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setActiveEvidence({
                                                                                ...ev,
                                                                                src,
                                                                                video,
                                                                                reportDate: report.report_date,
                                                                            })
                                                                        }
                                                                        className={`group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-left transition hover:border-[#00A896] ${focusRing}`}
                                                                    >
                                                                        <div className="aspect-square w-full">
                                                                            {video ? (
                                                                                <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-white">
                                                                                    <Icon
                                                                                        name="camera"
                                                                                        className="h-6 w-6 text-[#2dd4bf]"
                                                                                    />
                                                                                    <span className="text-[11px] font-semibold">
                                                                                        Ver video
                                                                                    </span>
                                                                                </div>
                                                                            ) : (
                                                                                <img
                                                                                    loading="lazy"
                                                                                    src={src}
                                                                                    alt={
                                                                                        ev.caption ||
                                                                                        `Evidencia ${idx + 1}`
                                                                                    }
                                                                                    className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                                                                                />
                                                                            )}
                                                                        </div>
                                                                        {ev.caption && (
                                                                            <span className="block truncate bg-white px-2 py-1 text-[11px] font-medium text-slate-700">
                                                                                {ev.caption}
                                                                            </span>
                                                                        )}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
                                            </article>
                                        </li>
                                    );
                                })}
                            </ol>
                        ) : (
                            <EmptyState
                                icon="clock"
                                title="Sin reportes diarios en los últimos 7 días"
                                description="Cuando la cuadrilla registre reportes de avance en la última semana, aparecerán aquí en orden cronológico."
                            />
                        )}
                    </section>

                    {/* Últimos Nodos Verificados */}
                    {recentNodes.length > 0 && (
                        <section className={`${surfaceCard} p-5 space-y-3`}>
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-base font-bold text-[#0B192C]">
                                    Últimos Nodos Verificados
                                </h3>
                                <Badge tone="slate" icon="node">
                                    {recentNodes.length}
                                </Badge>
                            </div>
                            <div className={`flex gap-2.5 overflow-x-auto pb-1 ${subtleScrollbar}`}>
                                {recentNodes.map((node) => (
                                    <div
                                        key={node.id}
                                        className="min-w-[190px] shrink-0 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs space-y-1"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-[#0B192C]">
                                                {node.node_label}
                                            </span>
                                            <StatusBadge status={node.status} />
                                        </div>
                                        <p className="font-semibold text-[#007f72]">
                                            {Number(node.cable_meters || 0)} m de cable
                                        </p>
                                        <p className="truncate text-slate-500">
                                            {node.verifier?.name || 'Técnico'} ·{' '}
                                            {formatDate(node.verified_at || node.created_at)}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            ) : (
                <EmptyState
                    icon="folder"
                    title="No tienes obras asignadas"
                    description="Cuando el Project Manager te asigne a una cuadrilla en obra, verás aquí su ficha técnica, planos y contexto operativo."
                />
            )}

            {/* MODAL LIGHTBOX DE EVIDENCIA AMPLIADA */}
            <Dialog
                open={Boolean(activeEvidence)}
                onClose={() => setActiveEvidence(null)}
                size="lg"
                title={
                    activeEvidence
                        ? `Evidencia de obra · ${formatDate(activeEvidence.reportDate)}`
                        : ''
                }
                description={activeEvidence?.caption || 'Sin descripción adjunta'}
                footer={
                    activeEvidence && (
                        <>
                            <a
                                href={activeEvidence.src}
                                target="_blank"
                                rel="noreferrer"
                                className={secondary}
                            >
                                <Icon name="download" className="h-4 w-4" />
                                Abrir archivo original
                            </a>
                            <button
                                type="button"
                                onClick={() => setActiveEvidence(null)}
                                className={`inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0B192C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#13294a] ${focusRing}`}
                            >
                                Cerrar
                            </button>
                        </>
                    )
                }
            >
                {activeEvidence && (
                    <div className="flex items-center justify-center overflow-hidden rounded-xl bg-slate-950">
                        {activeEvidence.video ? (
                            <video
                                controls
                                src={activeEvidence.src}
                                className="max-h-[65vh] w-full"
                            />
                        ) : (
                            <img
                                src={activeEvidence.src}
                                alt={activeEvidence.caption || 'Evidencia ampliada'}
                                className="max-h-[65vh] w-full object-contain"
                            />
                        )}
                    </div>
                )}
            </Dialog>
        </OperationalLayout>
    );
}
