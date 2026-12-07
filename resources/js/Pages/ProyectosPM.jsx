import { useEffect, useMemo, useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import {
    Alert,
    Avatar,
    Badge,
    DetailList,
    Dialog,
    EmptyState,
    Field,
    Icon,
    Spinner,
    StatusBadge,
} from '@/Components/UI';
import {
    focusRing,
    formatDate,
    input,
    secondary,
    td,
    th,
    thead,
    tr,
} from '@/Support/ui';

const subtleScrollbar =
    '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full';

const surfaceCard = 'rounded-2xl border border-slate-200 bg-white shadow-sm';

const CREW_ROLE_LABELS = {
    lider_cuadrilla: 'Líder de Cuadrilla',
    apoyo_tecnico: 'Apoyo Técnico',
};

function safeRoute(name, params, fallback) {
    try {
        if (typeof route === 'function') {
            return route(name, params);
        }
    } catch {
        // Fallback cuando Ziggy no está disponible.
    }
    return fallback;
}

function getActiveAssignments(project) {
    return (project?.assignments || []).filter((assignment) => assignment.is_active !== false);
}

function getCrewAssignments(project) {
    return getActiveAssignments(project).filter((assignment) =>
        ['lider_cuadrilla', 'apoyo_tecnico'].includes(assignment.project_role),
    );
}

function getManagerAssignments(project) {
    return getActiveAssignments(project).filter(
        (assignment) => assignment.project_role === 'encargado_proyecto',
    );
}

function formatStatusLabel(status) {
    if (!status) return 'Sin estado';
    const cleanName = (status.name || '').replace(/^\d+\.\s*/, '');
    return status.code ? `${status.code} · ${cleanName}` : cleanName;
}

function KpiCard({ label, value, helper, icon, tone = 'teal' }) {
    const tones = {
        teal: 'bg-[#00A896]/10 text-[#00A896]',
        amber: 'bg-amber-100 text-amber-700',
        violet: 'bg-[#6D28D9]/10 text-[#6D28D9]',
        rose: 'bg-rose-100 text-rose-700',
        navy: 'bg-[#0B192C]/10 text-[#0B192C]',
    };

    return (
        <div className={`${surfaceCard} flex flex-col justify-between p-5 transition-shadow hover:shadow-md`}>
            <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {label}
                </p>
                <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.teal}`}
                >
                    <Icon name={icon} className="h-5 w-5" />
                </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold tabular-nums text-[#0B192C]">
                {value ?? 0}
            </p>
            {helper && <p className="mt-2 truncate text-xs text-slate-500">{helper}</p>}
        </div>
    );
}

function ProgressBar({ percentage }) {
    const safePct = Math.min(100, Math.max(0, Number(percentage) || 0));
    return (
        <div className="min-w-[108px] space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold tabular-nums text-[#0B192C]">
                <span>{safePct.toFixed(0)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                    className="h-full rounded-full bg-[#00A896] transition-all duration-300"
                    style={{ width: `${safePct}%` }}
                />
            </div>
        </div>
    );
}

export default function ProyectosPM({
    projects = [],
    statuses = [],
    fieldUsers = [],
    permissions = {},
}) {
    const pageProps = usePage().props;
    const effectivePermissions = {
        ...(pageProps.permissions || {}),
        ...(permissions || {}),
    };
    const flash = pageProps.flash || {};

    // Mensajes flash reales del servidor
    const [flashSuccess, setFlashSuccess] = useState(flash?.success || '');
    const [flashError, setFlashError] = useState(flash?.error || '');

    useEffect(() => {
        setFlashSuccess(flash?.success || '');
        setFlashError(flash?.error || '');
    }, [flash]);

    // Filtros del listado
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    // Modal de detalle y gestión de cuadrilla (conservando referencia viva por ID)
    const [selectedProjectId, setSelectedProjectId] = useState(null);
    const [removingAssignmentId, setRemovingAssignmentId] = useState(null);
    const [removeError, setRemoveError] = useState('');

    const selectedProject = useMemo(
        () => projects.find((item) => item.id === selectedProjectId) || null,
        [projects, selectedProjectId],
    );

    const crewForm = useForm({
        user_id: '',
        project_role: 'lider_cuadrilla',
    });

    // KPIs reales calculados desde projects
    const kpis = useMemo(() => {
        const activeCodes = new Set(['04', '05', '06', '13']);
        const reviewCodes = new Set(['09', '10', '11']);
        const pausedCodes = new Set(['07', '08']);

        let active = 0;
        let withoutCrew = 0;
        let inReview = 0;
        let paused = 0;

        projects.forEach((project) => {
            const code = String(project.status?.code || '');
            const name = String(project.status?.name || '').toLowerCase();

            if (activeCodes.has(code) || name.includes('en curso') || name.includes('programado')) {
                active += 1;
            }
            if (getCrewAssignments(project).length === 0) {
                withoutCrew += 1;
            }
            if (reviewCodes.has(code) || name.includes('revisión') || name.includes('auditor')) {
                inReview += 1;
            }
            if (pausedCodes.has(code) || name.includes('pausado') || name.includes('detenid')) {
                paused += 1;
            }
        });

        return { active, withoutCrew, inReview, paused };
    }, [projects]);

    // Filtrado por código SAP / código interno / cliente / nombre + estado oficial
    const filteredProjects = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return projects.filter((project) => {
            const haystack = [
                project.sap_id,
                project.code,
                project.name,
                project.client_name,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            const matchesSearch = !q || haystack.includes(q);
            const matchesStatus =
                statusFilter === 'ALL' ||
                String(project.status_id) === statusFilter ||
                String(project.status?.id) === statusFilter ||
                String(project.status?.code) === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [projects, searchTerm, statusFilter]);

    const openProjectModal = (project) => {
        crewForm.clearErrors();
        crewForm.reset();
        setRemoveError('');
        setSelectedProjectId(project.id);
    };

    const closeProjectModal = () => {
        if (crewForm.processing || removingAssignmentId) return;
        crewForm.clearErrors();
        crewForm.reset();
        setRemoveError('');
        setSelectedProjectId(null);
    };

    const handleSelectFieldUser = (userId) => {
        crewForm.setData('user_id', userId);
        const chosen = fieldUsers.find((u) => String(u.id) === String(userId));
        if (!chosen?.roles?.length) return;
        const slugs = chosen.roles.map((r) => r.slug);
        if (slugs.includes('lider_cuadrilla') && !slugs.includes('apoyo_tecnico')) {
            crewForm.setData('project_role', 'lider_cuadrilla');
        } else if (slugs.includes('apoyo_tecnico') && !slugs.includes('lider_cuadrilla')) {
            crewForm.setData('project_role', 'apoyo_tecnico');
        }
    };

    const handleAssignCrew = (event) => {
        event.preventDefault();
        if (!selectedProject || crewForm.processing) return;
        setRemoveError('');

        const targetUrl = safeRoute(
            'proyectos.crew.assign',
            selectedProject.id,
            `/proyectos/${selectedProject.id}/cuadrilla`,
        );

        crewForm.post(targetUrl, {
            preserveScroll: true,
            onSuccess: () => {
                crewForm.reset('user_id');
            },
        });
    };

    const handleRemoveCrew = (assignment) => {
        if (!selectedProject || removingAssignmentId || crewForm.processing) return;
        setRemoveError('');

        const targetUrl = safeRoute(
            'proyectos.crew.remove',
            [selectedProject.id, assignment.id],
            `/proyectos/${selectedProject.id}/cuadrilla/${assignment.id}`,
        );

        router.delete(targetUrl, {
            preserveScroll: true,
            onStart: () => setRemovingAssignmentId(assignment.id),
            onError: (errors) => {
                const messages = Object.values(errors || {}).flat().filter(Boolean);
                setRemoveError(
                    messages.length
                        ? messages.join(' ')
                        : 'No se pudo remover al integrante de la cuadrilla.',
                );
            },
            onFinish: () => setRemovingAssignmentId(null),
        });
    };

    const selectedCrew = useMemo(
        () => (selectedProject ? getCrewAssignments(selectedProject) : []),
        [selectedProject],
    );
    const selectedManagers = useMemo(
        () => (selectedProject ? getManagerAssignments(selectedProject) : []),
        [selectedProject],
    );

    return (
        <OperationalLayout
            title="Panel del Project Manager"
            breadcrumbParent="Gestión"
            breadcrumbTitle="Proyectos · Panel PM"
            eyebrow="UI 2.1 · COORDINACIÓN DE EJECUCIÓN"
            description="Conformación de cuadrillas de campo y supervisión técnica de obras activas."
            shellClassName="bg-[#F8FAFC]"
        >
            {/* Mensajes flash reales */}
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

            {/* 4 Tarjetas KPI reales */}
            <section
                aria-label="Indicadores de ejecución de obras"
                className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4"
            >
                <KpiCard
                    label="Obras activas / en curso"
                    value={kpis.active}
                    icon="folder"
                    tone="teal"
                    helper={`De ${projects.length} obras en el catálogo`}
                />
                <KpiCard
                    label="Obras sin cuadrilla asignada"
                    value={kpis.withoutCrew}
                    icon="users"
                    tone={kpis.withoutCrew > 0 ? 'amber' : 'teal'}
                    helper={
                        kpis.withoutCrew > 0
                            ? 'Requieren conformación de equipo'
                            : 'Todas las obras tienen cuadrilla'
                    }
                />
                <KpiCard
                    label="Obras en revisión / auditoría"
                    value={kpis.inReview}
                    icon="shield"
                    tone="violet"
                    helper="En revisión, entrega o MT lista"
                />
                <KpiCard
                    label="Obras pausadas o detenidas"
                    value={kpis.paused}
                    icon="alert"
                    tone={kpis.paused > 0 ? 'rose' : 'navy'}
                    helper="Pausadas por cliente o Smart"
                />
            </section>

            {/* Barra de Filtros + Listado de Proyectos */}
            <section className={`${surfaceCard} overflow-hidden`}>
                <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="relative flex-1 sm:max-w-md">
                            <Icon
                                name="search"
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            />
                            <input
                                type="search"
                                aria-label="Buscar por código SAP, cliente o nombre de obra"
                                placeholder="Buscar por código SAP, cliente o nombre de obra…"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className={`${input} pl-9`}
                            />
                        </div>

                        <div className="sm:w-64">
                            <select
                                aria-label="Filtrar por estado de obra"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className={input}
                            >
                                <option value="ALL">
                                    Todos los estados ({projects.length})
                                </option>
                                {statuses.map((st) => (
                                    <option key={st.id} value={String(st.id)}>
                                        {formatStatusLabel(st)}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <p className="text-xs font-medium text-slate-500">
                        Mostrando <strong className="text-[#0B192C]">{filteredProjects.length}</strong> de{' '}
                        <strong className="text-[#0B192C]">{projects.length}</strong> obras
                    </p>
                </div>

                {filteredProjects.length > 0 ? (
                    <>
                        {/* Tabla Desktop */}
                        <div className={`hidden overflow-x-auto md:block ${subtleScrollbar}`}>
                            <table className="w-full min-w-full text-left text-sm">
                                <caption className="sr-only">
                                    Listado de obras y cuadrillas en sitio
                                </caption>
                                <thead>
                                    <tr className={thead}>
                                        <th scope="col" className={th}>Código SAP y Obra</th>
                                        <th scope="col" className={th}>Cliente</th>
                                        <th scope="col" className={th}>Estado</th>
                                        <th scope="col" className={th}>Encargado de Proyecto</th>
                                        <th scope="col" className={th}>Cuadrilla en Sitio</th>
                                        <th scope="col" className={th}>Avance (%)</th>
                                        <th scope="col" className={`${th} text-right`}>Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredProjects.map((project) => {
                                        const crew = getCrewAssignments(project);
                                        const managers = getManagerAssignments(project);
                                        const leaders = crew.filter((c) => c.project_role === 'lider_cuadrilla');
                                        const techs = crew.filter((c) => c.project_role === 'apoyo_tecnico');

                                        return (
                                            <tr key={project.id} className={tr}>
                                                <td className={td}>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-mono text-xs font-bold text-[#0B192C]">
                                                            {project.sap_id ? `SAP ${project.sap_id}` : project.code}
                                                        </span>
                                                        {project.sap_id && (
                                                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                                                                {project.code}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-0.5 font-semibold text-slate-900">
                                                        {project.name}
                                                    </p>
                                                    <p className="mt-0.5 text-xs text-slate-500">
                                                        {project.verified_nodes_count ?? 0} nodos verificados ·{' '}
                                                        {project.tasks_count ?? 0} tareas
                                                    </p>
                                                </td>
                                                <td className={`${td} font-medium text-slate-700`}>
                                                    {project.client_name || '—'}
                                                </td>
                                                <td className={td}>
                                                    <StatusBadge status={project.status?.name} />
                                                </td>
                                                <td className={td}>
                                                    {managers.length > 0 ? (
                                                        <div className="space-y-1">
                                                            {managers.map((m) => (
                                                                <div key={m.id} className="flex items-center gap-2">
                                                                    <Avatar name={m.user?.name} size="h-6 w-6 text-[10px]" />
                                                                    <span className="text-xs font-semibold text-slate-800">
                                                                        {m.user?.name || 'Sin nombre'}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs italic text-slate-400">
                                                            Sin encargado asignado
                                                        </span>
                                                    )}
                                                </td>
                                                <td className={td}>
                                                    {crew.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                                                            {leaders.map((item) => (
                                                                <span
                                                                    key={item.id}
                                                                    className="inline-flex items-center gap-1 rounded-full border border-[#00A896]/30 bg-[#00A896]/10 px-2.5 py-0.5 text-xs font-semibold text-[#007f72]"
                                                                    title="Líder de Cuadrilla"
                                                                >
                                                                    <span className="h-1.5 w-1.5 rounded-full bg-[#00A896]" aria-hidden="true" />
                                                                    {item.user?.name}
                                                                </span>
                                                            ))}
                                                            {techs.map((item) => (
                                                                <span
                                                                    key={item.id}
                                                                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                                                                    title="Apoyo Técnico"
                                                                >
                                                                    {item.user?.name}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <Badge tone="amber" icon="alert">
                                                            Sin cuadrilla
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className={td}>
                                                    <ProgressBar percentage={project.progress_percentage} />
                                                </td>
                                                <td className={`${td} text-right whitespace-nowrap`}>
                                                    <button
                                                        type="button"
                                                        onClick={() => openProjectModal(project)}
                                                        className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#00A896] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] ${focusRing}`}
                                                    >
                                                        <Icon name="users" className="h-4 w-4" />
                                                        {effectivePermissions.can_assign_crew
                                                            ? 'Gestionar Cuadrilla'
                                                            : 'Ver Detalle'}
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Tarjetas Móvil */}
                        <div className="divide-y divide-slate-100 md:hidden">
                            {filteredProjects.map((project) => {
                                const crew = getCrewAssignments(project);
                                const managers = getManagerAssignments(project);

                                return (
                                    <article key={project.id} className="space-y-3 p-4">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-mono text-xs font-bold text-[#007f72]">
                                                    {project.sap_id ? `SAP ${project.sap_id}` : project.code}
                                                </p>
                                                <h3 className="text-sm font-bold text-[#0B192C]">
                                                    {project.name}
                                                </h3>
                                                <p className="text-xs text-slate-500">
                                                    Cliente: {project.client_name || '—'}
                                                </p>
                                            </div>
                                            <StatusBadge status={project.status?.name} />
                                        </div>

                                        <div className="space-y-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-slate-500">Encargado:</span>
                                                <span className="font-semibold text-slate-800">
                                                    {managers.length > 0
                                                        ? managers.map((m) => m.user?.name).join(', ')
                                                        : 'Sin asignar'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-slate-500 block mb-1">Cuadrilla en sitio:</span>
                                                {crew.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1">
                                                        {crew.map((item) => (
                                                            <span
                                                                key={item.id}
                                                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                                                    item.project_role === 'lider_cuadrilla'
                                                                        ? 'border-[#00A896]/30 bg-[#00A896]/10 text-[#007f72]'
                                                                        : 'border-slate-200 bg-white text-slate-700'
                                                                }`}
                                                            >
                                                                {item.user?.name}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <Badge tone="amber" icon="alert">
                                                        Sin cuadrilla asignada
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="pt-1">
                                                <ProgressBar percentage={project.progress_percentage} />
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => openProjectModal(project)}
                                            className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#00A896] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] ${focusRing}`}
                                        >
                                            <Icon name="users" className="h-4 w-4" />
                                            {effectivePermissions.can_assign_crew
                                                ? 'Gestionar Cuadrilla / Detalle'
                                                : 'Ver Detalle'}
                                        </button>
                                    </article>
                                );
                            })}
                        </div>
                    </>
                ) : (
                    <div className="p-6">
                        <EmptyState
                            icon="folder"
                            title="No se encontraron obras"
                            description={
                                searchTerm || statusFilter !== 'ALL'
                                    ? 'Ajusta el buscador o el selector de estado para consultar otras obras del catálogo.'
                                    : 'Aún no existen proyectos registrados para supervisión técnica.'
                            }
                        />
                    </div>
                )}
            </section>

            {/* ============================================================= */}
            {/* MODAL DE DETALLE Y ASIGNACIÓN DE CUADRILLA                    */}
            {/* ============================================================= */}
            <Dialog
                open={Boolean(selectedProject)}
                onClose={closeProjectModal}
                closeDisabled={crewForm.processing || Boolean(removingAssignmentId)}
                size="lg"
                title={
                    selectedProject
                        ? `${selectedProject.sap_id ? `SAP ${selectedProject.sap_id}` : selectedProject.code} · ${selectedProject.name}`
                        : ''
                }
                description={
                    selectedProject
                        ? `Cliente: ${selectedProject.client_name || 'Sin cliente registrado'}`
                        : ''
                }
                footer={
                    <button
                        type="button"
                        disabled={crewForm.processing || Boolean(removingAssignmentId)}
                        onClick={closeProjectModal}
                        className={secondary}
                    >
                        Cerrar
                    </button>
                }
            >
                {selectedProject && (
                    <div className={`max-h-[70vh] space-y-6 overflow-y-auto pr-1 ${subtleScrollbar}`}>
                        {/* Resumen técnico de la obra */}
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Resumen Técnico de la Obra
                                </span>
                                <StatusBadge status={selectedProject.status?.name} />
                            </div>

                            <DetailList
                                columns={2}
                                items={[
                                    ['Código SAP', selectedProject.sap_id || 'Sin código SAP'],
                                    ['Código interno', selectedProject.code],
                                    ['Cliente', selectedProject.client_name || '—'],
                                    ['Dirección', selectedProject.address || 'Sin dirección registrada'],
                                    ['Nodos verificados', `${selectedProject.verified_nodes_count ?? 0} nodos`],
                                    ['Tareas registradas', `${selectedProject.tasks_count ?? 0} tareas`],
                                    [
                                        'Encargado de Proyecto',
                                        selectedManagers.length > 0
                                            ? selectedManagers.map((m) => m.user?.name).join(', ')
                                            : 'Sin asignar',
                                    ],
                                    [
                                        'Último reporte diario',
                                        selectedProject.latest_daily_report
                                            ? `${formatDate(selectedProject.latest_daily_report.report_date)} · ${selectedProject.latest_daily_report.reporter?.name || 'Campo'}`
                                            : 'Sin reportes registrados',
                                    ],
                                ]}
                            />

                            <div className="pt-1">
                                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
                                    Avance Físico
                                </span>
                                <ProgressBar percentage={selectedProject.progress_percentage} />
                            </div>

                            {/* Enlaces rápidos a Kanban y Nodos */}
                            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                                <Link
                                    href={`/proyectos/${selectedProject.id}/kanban`}
                                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-[#0B192C] transition hover:border-[#00A896] hover:text-[#007f72] ${focusRing}`}
                                >
                                    <Icon name="chart" className="h-4 w-4 text-[#00A896]" />
                                    Abrir Tablero Kanban
                                </Link>
                                {effectivePermissions.field && (
                                    <Link
                                        href={`/proyectos/${selectedProject.id}/nodos`}
                                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-[#0B192C] transition hover:border-[#6D28D9] hover:text-[#6D28D9] ${focusRing}`}
                                    >
                                        <Icon name="node" className="h-4 w-4 text-[#6D28D9]" />
                                        Verificación de Nodos
                                    </Link>
                                )}
                            </div>
                        </div>

                        {/* Sección Cuadrilla Asignada */}
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <h4 className="text-sm font-bold text-[#0B192C]">
                                        Cuadrilla Asignada
                                    </h4>
                                    <p className="text-xs text-slate-500">
                                        Líder de Cuadrilla y personal de Apoyo Técnico asignados en sitio.
                                    </p>
                                </div>
                                <Badge tone="teal" icon="users">
                                    {selectedCrew.length} {selectedCrew.length === 1 ? 'integrante' : 'integrantes'}
                                </Badge>
                            </div>

                            {removeError && (
                                <Alert tone="error" onDismiss={() => setRemoveError('')}>
                                    {removeError}
                                </Alert>
                            )}

                            {selectedCrew.length > 0 ? (
                                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-[#F8FAFC]">
                                    {selectedCrew.map((assignment) => {
                                        const isLeader = assignment.project_role === 'lider_cuadrilla';
                                        const isRemoving = removingAssignmentId === assignment.id;
                                        return (
                                            <li
                                                key={assignment.id}
                                                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <Avatar name={assignment.user?.name} />
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-bold text-[#0B192C]">
                                                            {assignment.user?.name || 'Usuario'}
                                                        </p>
                                                        <div className="mt-0.5 flex flex-wrap items-center gap-2">
                                                            <Badge tone={isLeader ? 'teal' : 'slate'}>
                                                                {CREW_ROLE_LABELS[assignment.project_role] ||
                                                                    assignment.project_role}
                                                            </Badge>
                                                            {assignment.assigned_at && (
                                                                <span className="text-[11px] text-slate-500">
                                                                    Desde {formatDate(assignment.assigned_at)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {effectivePermissions.can_assign_crew && (
                                                    <button
                                                        type="button"
                                                        disabled={Boolean(removingAssignmentId) || crewForm.processing}
                                                        onClick={() => handleRemoveCrew(assignment)}
                                                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                                                    >
                                                        {isRemoving ? (
                                                            <>
                                                                <Spinner className="h-3.5 w-3.5" label="Removiendo" />
                                                                Removiendo…
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Icon name="trash" className="h-3.5 w-3.5" />
                                                                Remover
                                                            </>
                                                        )}
                                                    </button>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <EmptyState
                                    icon="users"
                                    title="Sin cuadrilla asignada"
                                    description="Esta obra aún no cuenta con un Líder de Cuadrilla ni personal de Apoyo Técnico asignado."
                                />
                            )}
                        </div>

                        {/* Formulario rápido para agregar integrante (solo si can_assign_crew es true) */}
                        {effectivePermissions.can_assign_crew && (
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                                <div>
                                    <h4 className="text-sm font-bold text-[#0B192C]">
                                        Agregar Integrante a la Cuadrilla
                                    </h4>
                                    <p className="text-xs text-slate-500">
                                        Selecciona un técnico activo y define su rol operativo dentro de esta obra.
                                    </p>
                                </div>

                                {Object.keys(crewForm.errors).length > 0 && (
                                    <Alert tone="error">
                                        {Object.values(crewForm.errors).flat().join(' ')}
                                    </Alert>
                                )}

                                {fieldUsers.length > 0 ? (
                                    <form onSubmit={handleAssignCrew} className="space-y-4">
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <Field
                                                label="Personal de campo"
                                                required
                                                error={crewForm.errors.user_id}
                                            >
                                                <select
                                                    required
                                                    className={input}
                                                    value={crewForm.data.user_id}
                                                    onChange={(e) => handleSelectFieldUser(e.target.value)}
                                                >
                                                    <option value="">Selecciona un colaborador…</option>
                                                    {fieldUsers.map((user) => {
                                                        const fieldRoleNames = (user.roles || [])
                                                            .filter((r) =>
                                                                ['lider_cuadrilla', 'apoyo_tecnico'].includes(r.slug),
                                                            )
                                                            .map((r) => CREW_ROLE_LABELS[r.slug] || r.name)
                                                            .join(', ');
                                                        return (
                                                            <option key={user.id} value={user.id}>
                                                                {user.name}
                                                                {fieldRoleNames ? ` (${fieldRoleNames})` : ''}
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                            </Field>

                                            <Field
                                                label="Rol en obra"
                                                required
                                                error={crewForm.errors.project_role}
                                            >
                                                <select
                                                    required
                                                    className={input}
                                                    value={crewForm.data.project_role}
                                                    onChange={(e) =>
                                                        crewForm.setData('project_role', e.target.value)
                                                    }
                                                >
                                                    <option value="lider_cuadrilla">
                                                        Líder de Cuadrilla
                                                    </option>
                                                    <option value="apoyo_tecnico">
                                                        Apoyo Técnico
                                                    </option>
                                                </select>
                                            </Field>
                                        </div>

                                        <div className="flex justify-end">
                                            <button
                                                type="submit"
                                                disabled={crewForm.processing || !crewForm.data.user_id}
                                                className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#00A896] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                                            >
                                                {crewForm.processing ? (
                                                    <>
                                                        <Spinner label="Asignando integrante" />
                                                        Asignando…
                                                    </>
                                                ) : (
                                                    <>
                                                        <Icon name="plus" className="h-4 w-4" />
                                                        Agregar a Cuadrilla
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                    <EmptyState
                                        icon="users"
                                        title="Sin personal de campo disponible"
                                        description="No hay usuarios activos con rol de Líder de Cuadrilla o Apoyo Técnico registrados."
                                    />
                                )}
                            </div>
                        )}
                    </div>
                )}
            </Dialog>
        </OperationalLayout>
    );
}
