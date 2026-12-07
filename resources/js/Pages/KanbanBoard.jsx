import { useEffect, useMemo, useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import {
    Alert,
    Avatar,
    Badge,
    Dialog,
    EmptyState,
    Field,
    Icon,
    Spinner,
    StatusBadge,
} from '@/Components/UI';
import { focusRing, formatDate, input, secondary } from '@/Support/ui';

const subtleScrollbar =
    '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full';

const surfaceCard = 'rounded-2xl border border-slate-200 bg-white shadow-sm';

const COLUMNS = [
    { key: 'por_hacer', label: 'Por hacer', dot: 'bg-slate-400' },
    { key: 'en_progreso', label: 'En progreso', dot: 'bg-[#00A896]' },
    { key: 'terminado', label: 'Terminado', dot: 'bg-emerald-500' },
];

const PRIORITY_BADGES = {
    urgente: { label: 'Urgente', tone: 'rose' },
    alta: { label: 'Alta', tone: 'rose' },
    media: { label: 'Media', tone: 'amber' },
    baja: { label: 'Baja', tone: 'slate' },
};

const UNIT_OPTIONS = ['piezas', 'metros', 'cajas', 'rollos', 'litros', 'juegos', 'kg'];

function isDateOverdue(dateStr, status) {
    if (!dateStr || status === 'terminado') return false;
    const clean = String(dateStr).slice(0, 10);
    const target = new Date(`${clean}T23:59:59`);
    return !Number.isNaN(target.getTime()) && target < new Date();
}

export default function KanbanBoard({
    projects = [],
    project = null,
    tasks = [],
    crewMembers = [],
    materialRequests = [],
    permissions = {},
}) {
    const pageProps = usePage().props;
    const authUser = pageProps.auth?.user || null;
    const effectivePermissions = {
        ...(pageProps.permissions || {}),
        ...(permissions || {}),
    };
    const flash = pageProps.flash || {};

    const [flashSuccess, setFlashSuccess] = useState(flash?.success || '');
    const [flashError, setFlashError] = useState(flash?.error || '');

    useEffect(() => {
        setFlashSuccess(flash?.success || '');
        setFlashError(flash?.error || '');
    }, [flash]);

    // Columna activa en móvil (< lg)
    const [mobileColumn, setMobileColumn] = useState('por_hacer');

    // Estados de carga y error en acciones de tarea
    const [busyTaskId, setBusyTaskId] = useState(null);
    const [taskActionError, setTaskActionError] = useState('');

    // Modal de Solicitud de Material a Almacén
    const [materialModalOpen, setMaterialModalOpen] = useState(false);
    const materialForm = useForm({
        items: [{ item_name: '', part_number: '', quantity_requested: '1', unit: 'piezas' }],
    });

    const normalizedTasks = useMemo(
        () => (Array.isArray(tasks) ? tasks : Object.values(tasks || {}).flat()),
        [tasks],
    );

    const tasksByColumn = useMemo(() => {
        return {
            por_hacer: normalizedTasks.filter((t) => t.status === 'por_hacer'),
            en_progreso: normalizedTasks.filter((t) => t.status === 'en_progreso'),
            terminado: normalizedTasks.filter((t) => t.status === 'terminado'),
        };
    }, [normalizedTasks]);

    const handleProjectChange = (projectId) => {
        if (!projectId) return;
        router.get(`/proyectos/${projectId}/kanban`, {}, { preserveScroll: true });
    };

    const handleMoveTask = (task, nextStatus) => {
        if (!project || busyTaskId || task.status === nextStatus) return;
        setTaskActionError('');

        router.patch(
            `/proyectos/${project.id}/kanban/${task.id}/estado`,
            { status: nextStatus },
            {
                preserveScroll: true,
                onStart: () => setBusyTaskId(task.id),
                onError: (errors) => {
                    const messages = Object.values(errors || {}).flat().filter(Boolean);
                    setTaskActionError(
                        messages.length
                            ? messages.join(' ')
                            : 'No se pudo actualizar el estado de la tarea.',
                    );
                },
                onFinish: () => setBusyTaskId(null),
            },
        );
    };

    const handleAssignTask = (task, userId) => {
        if (!project || !userId || busyTaskId) return;
        setTaskActionError('');

        router.patch(
            `/proyectos/${project.id}/kanban/${task.id}/asignar`,
            { assigned_to: Number(userId) },
            {
                preserveScroll: true,
                onStart: () => setBusyTaskId(task.id),
                onError: (errors) => {
                    const messages = Object.values(errors || {}).flat().filter(Boolean);
                    setTaskActionError(
                        messages.length
                            ? messages.join(' ')
                            : 'No se pudo asignar el técnico a esta tarea.',
                    );
                },
                onFinish: () => setBusyTaskId(null),
            },
        );
    };

    // Helpers del formulario dinámico de materiales
    const openMaterialModal = () => {
        materialForm.clearErrors();
        materialForm.setData('items', [
            { item_name: '', part_number: '', quantity_requested: '1', unit: 'piezas' },
        ]);
        setMaterialModalOpen(true);
    };

    const closeMaterialModal = () => {
        if (materialForm.processing) return;
        materialForm.clearErrors();
        setMaterialModalOpen(false);
    };

    const updateMaterialItem = (index, field, value) => {
        const next = materialForm.data.items.map((item, idx) =>
            idx === index ? { ...item, [field]: value } : item,
        );
        materialForm.setData('items', next);
    };

    const addMaterialRow = () => {
        materialForm.setData('items', [
            ...materialForm.data.items,
            { item_name: '', part_number: '', quantity_requested: '1', unit: 'piezas' },
        ]);
    };

    const removeMaterialRow = (index) => {
        if (materialForm.data.items.length <= 1) return;
        materialForm.setData(
            'items',
            materialForm.data.items.filter((_, idx) => idx !== index),
        );
    };

    const submitMaterialRequest = (event) => {
        event.preventDefault();
        if (!project || materialForm.processing) return;

        materialForm.transform((data) => ({
            items: data.items.map((item) => ({
                item_name: item.item_name.trim(),
                part_number: item.part_number?.trim() || null,
                quantity_requested: item.quantity_requested,
                unit: item.unit.trim(),
            })),
        }));

        materialForm.post(`/proyectos/${project.id}/solicitudes-material`, {
            preserveScroll: true,
            onSuccess: () => {
                setMaterialModalOpen(false);
                materialForm.reset();
            },
        });
    };

    const renderTaskCard = (task) => {
        const prio = PRIORITY_BADGES[task.priority] || PRIORITY_BADGES.media;
        const isBusy = busyTaskId === task.id;
        const overdue = isDateOverdue(task.due_date, task.status);
        const isOwnTask = authUser?.id && Number(task.assigned_to) === Number(authUser.id);
        const canAdvance = !project?.is_locked && Boolean(effectivePermissions.can_assign_tasks || isOwnTask);
        const canRegress = !project?.is_locked && Boolean(effectivePermissions.can_assign_tasks);

        return (
            <article
                key={task.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 transition hover:border-[#00A896]/60"
            >
                <div className="flex items-start justify-between gap-2">
                    <h4 className="break-words text-sm font-bold leading-snug text-[#0B192C]">
                        {task.title}
                    </h4>
                    <Badge tone={prio.tone}>{prio.label}</Badge>
                </div>

                {task.description && (
                    <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600">
                        {task.description}
                    </p>
                )}

                {/* Fecha límite + técnico asignado */}
                <div className="space-y-2 border-t border-slate-100 pt-2.5 text-xs">
                    {task.due_date && (
                        <div
                            className={`flex items-center gap-1.5 font-semibold ${
                                overdue ? 'text-rose-700' : 'text-slate-600'
                            }`}
                        >
                            <Icon name="calendar" className="h-3.5 w-3.5" />
                            <span>
                                Límite: {formatDate(task.due_date)}
                                {overdue ? ' · Vencida' : ''}
                            </span>
                        </div>
                    )}

                    {effectivePermissions.can_assign_tasks && crewMembers.length > 0 ? (
                        <div>
                            <label
                                htmlFor={`assign-task-${task.id}`}
                                className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500"
                            >
                                Técnico asignado
                            </label>
                            <select
                                id={`assign-task-${task.id}`}
                                disabled={isBusy}
                                value={task.assigned_to ? String(task.assigned_to) : ''}
                                onChange={(e) => handleAssignTask(task, e.target.value)}
                                className={`${input} min-h-[40px] text-xs font-medium`}
                            >
                                <option value="">Sin asignar</option>
                                {crewMembers.map((member) => (
                                    <option key={member.id} value={String(member.id)}>
                                        {member.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2 text-slate-700">
                            <Avatar name={task.assignee?.name} size="h-6 w-6 text-[10px]" />
                            <span className="truncate font-semibold">
                                {task.assignee?.name || 'Sin asignar'}
                            </span>
                        </div>
                    )}
                </div>

                {/* Botones táctiles grandes (min-h-[44px]) para mover estado */}
                <div className="flex flex-wrap gap-2 pt-1">
                    {task.status === 'por_hacer' && canAdvance && (
                        <button
                            type="button"
                            disabled={Boolean(busyTaskId)}
                            onClick={() => handleMoveTask(task, 'en_progreso')}
                            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00A896] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#008f80] disabled:opacity-50 ${focusRing}`}
                        >
                            {isBusy ? (
                                <Spinner className="h-4 w-4" label="Actualizando" />
                            ) : (
                                <>
                                    Iniciar
                                    <Icon name="chevronRight" className="h-4 w-4" />
                                </>
                            )}
                        </button>
                    )}

                    {task.status === 'en_progreso' && (
                        <>
                            {canRegress && (
                                <button
                                    type="button"
                                    disabled={Boolean(busyTaskId)}
                                    onClick={() => handleMoveTask(task, 'por_hacer')}
                                    className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 ${focusRing}`}
                                >
                                    <Icon name="arrowLeft" className="h-4 w-4" />
                                    Regresar
                                </button>
                            )}
                            {canAdvance && (
                                <button
                                    type="button"
                                    disabled={Boolean(busyTaskId)}
                                    onClick={() => handleMoveTask(task, 'terminado')}
                                    className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0B192C] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#13294a] disabled:opacity-50 ${focusRing}`}
                                >
                                    {isBusy ? (
                                        <Spinner className="h-4 w-4" label="Terminando" />
                                    ) : (
                                        <>
                                            <Icon name="checkCircle" className="h-4 w-4 text-[#2dd4bf]" />
                                            Terminar
                                        </>
                                    )}
                                </button>
                            )}
                        </>
                    )}

                    {task.status === 'terminado' && canRegress && (
                        <button
                            type="button"
                            disabled={Boolean(busyTaskId)}
                            onClick={() => handleMoveTask(task, 'en_progreso')}
                            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 ${focusRing}`}
                        >
                            {isBusy ? (
                                <Spinner className="h-4 w-4" label="Actualizando" />
                            ) : (
                                <>
                                    <Icon name="arrowLeft" className="h-4 w-4" />
                                    Regresar a En progreso
                                </>
                            )}
                        </button>
                    )}
                </div>
            </article>
        );
    };

    const materialErrorMessages = Object.values(materialForm.errors || {}).flat().filter(Boolean);

    return (
        <OperationalLayout
            title="Kanban de Obra y Materiales"
            breadcrumbParent="Instaladores"
            breadcrumbTitle="Kanban y Materiales"
            eyebrow="UI 3.2 · PWA LÍDER DE CUADRILLA"
            description="Seguimiento táctil de actividades de cuadrilla y requisiciones de material a almacén."
            shellClassName="bg-[#F8FAFC]"
            actions={
                effectivePermissions.can_request_materials && project && (
                    <button
                        type="button"
                        onClick={openMaterialModal}
                        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#00A896] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#008f80] ${focusRing}`}
                    >
                        <Icon name="plus" className="h-5 w-5" />
                        Solicitar Material a Almacén
                    </button>
                )
            }
        >
            {/* Alertas flash y errores reales */}
            {project?.is_locked && <Alert>Proyecto cerrado: tablero en modo solo lectura.</Alert>}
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
            {taskActionError && (
                <Alert tone="error" onDismiss={() => setTaskActionError('')}>
                    {taskActionError}
                </Alert>
            )}

            {project?.is_locked && (
                <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm font-semibold text-[#0B192C]"
                >
                    <span>
                        Obra cerrada (Solo lectura) · Expediente final consolidado y sincronizado a Ganado Terminado
                    </span>
                    <Badge tone="navy" icon="shield">
                        Solo lectura
                    </Badge>
                </div>
            )}

            {/* Selector de Proyecto Activo + Accesos Rápidos Táctiles */}
            <section className={`${surfaceCard} p-4 space-y-4`}>
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div className="flex-1 max-w-2xl">
                        <label
                            htmlFor="kanban-active-project"
                            className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                            <Icon name="folder" className="h-4 w-4 text-[#00A896]" />
                            Obra Activa
                        </label>
                        <select
                            id="kanban-active-project"
                            value={project?.id || ''}
                            disabled={!projects.length}
                            onChange={(e) => handleProjectChange(e.target.value)}
                            className={`${input} min-h-[46px] text-sm font-semibold`}
                        >
                            {!projects.length && (
                                <option value="">No tienes obras asignadas actualmente</option>
                            )}
                            {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.code} · {p.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {project && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:shrink-0">
                            <Link
                                href={`/proyectos/${project.id}/onboarding`}
                                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0B192C] shadow-xs transition hover:border-[#00A896] hover:text-[#007f72] ${focusRing}`}
                            >
                                <Icon name="document" className="h-4 w-4 text-[#00A896]" />
                                Onboarding
                            </Link>
                            <Link
                                href={`/proyectos/${project.id}/reporte-diario`}
                                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0B192C] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#13294a] ${focusRing}`}
                            >
                                <Icon name="clipboard" className="h-4 w-4 text-[#2dd4bf]" />
                                Reporte Diario
                            </Link>
                        </div>
                    )}
                </div>

                {project && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                        <span>
                            Cliente: <strong className="text-[#0B192C]">{project.client_name || '—'}</strong>
                        </span>
                        <StatusBadge status={project.status?.name} />
                    </div>
                )}
            </section>

            {project ? (
                <div className="space-y-6">
                    {/* ===================================================== */}
                    {/* TABLERO KANBAN ADAPTABLE                              */}
                    {/* ===================================================== */}

                    {/* MÓVIL (< lg): Pestañas segmentadas, una columna a la vez */}
                    <div className="space-y-4 lg:hidden">
                        <div
                            role="tablist"
                            aria-label="Columnas del tablero Kanban"
                            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
                        >
                            {COLUMNS.map((col) => {
                                const active = mobileColumn === col.key;
                                const count = tasksByColumn[col.key].length;
                                return (
                                    <button
                                        key={col.key}
                                        role="tab"
                                        type="button"
                                        aria-selected={active}
                                        onClick={() => setMobileColumn(col.key)}
                                        className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-bold transition ${focusRing} ${
                                            active
                                                ? 'bg-[#0B192C] text-white shadow-xs'
                                                : 'text-slate-600 hover:bg-slate-100'
                                        }`}
                                    >
                                        <span className="truncate">{col.label}</span>
                                        <span
                                            className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                                                active
                                                    ? 'bg-[#00A896] text-white'
                                                    : 'bg-slate-100 text-slate-700'
                                            }`}
                                        >
                                            {count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="space-y-3">
                            {tasksByColumn[mobileColumn].length > 0 ? (
                                tasksByColumn[mobileColumn].map((task) => renderTaskCard(task))
                            ) : (
                                <EmptyState
                                    icon="clipboard"
                                    title="Sin tareas en esta etapa"
                                    description="No hay actividades asignadas en esta columna para la obra seleccionada."
                                />
                            )}
                        </div>
                    </div>

                    {/* ESCRITORIO (lg:): Grid de 3 columnas limpias */}
                    <div className="hidden lg:grid lg:grid-cols-3 lg:items-start lg:gap-6">
                        {COLUMNS.map((col) => {
                            const colTasks = tasksByColumn[col.key];
                            return (
                                <section
                                    key={col.key}
                                    aria-label={`Columna ${col.label}`}
                                    className="rounded-2xl border border-slate-200 bg-slate-100/70 p-4 space-y-3"
                                >
                                    <div className="flex items-center justify-between px-1">
                                        <div className="flex items-center gap-2">
                                            <span
                                                aria-hidden="true"
                                                className={`h-2.5 w-2.5 rounded-full ${col.dot}`}
                                            />
                                            <h3 className="text-sm font-extrabold text-[#0B192C]">
                                                {col.label}
                                            </h3>
                                        </div>
                                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-slate-700">
                                            {colTasks.length}
                                        </span>
                                    </div>

                                    <div className="space-y-3 min-h-[140px]">
                                        {colTasks.length > 0 ? (
                                            colTasks.map((task) => renderTaskCard(task))
                                        ) : (
                                            <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 text-center text-xs text-slate-500">
                                                Sin tareas en esta etapa
                                            </div>
                                        )}
                                    </div>
                                </section>
                            );
                        })}
                    </div>

                    {/* ===================================================== */}
                    {/* SECCIÓN INFERIOR: SOLICITUDES DE MATERIAL DE LA OBRA  */}
                    {/* ===================================================== */}
                    <section className={`${surfaceCard} p-5 space-y-4`}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-base font-bold text-[#0B192C]">
                                    Solicitudes de Material de esta Obra
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Requisiciones enviadas a Almacén y su estado de atención.
                                </p>
                            </div>
                            <Badge tone="teal" icon="box">
                                {materialRequests.length}
                            </Badge>
                        </div>

                        {materialRequests.length > 0 ? (
                            <div className="grid gap-4 md:grid-cols-2">
                                {materialRequests.map((req) => {
                                    const reqItems = req.items || req.material_request_items || [];
                                    return (
                                        <article
                                            key={req.id}
                                            className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div>
                                                    <span className="font-mono text-xs font-bold text-[#0B192C]">
                                                        Requisición #{req.id}
                                                    </span>
                                                    <p className="text-[11px] text-slate-500">
                                                        {formatDate(req.created_at)}
                                                    </p>
                                                </div>
                                                <StatusBadge status={req.status} />
                                            </div>

                                            {reqItems.length > 0 ? (
                                                <ul className="divide-y divide-slate-200/70 rounded-lg border border-slate-200 bg-white px-3 text-xs">
                                                    {reqItems.map((item) => (
                                                        <li
                                                            key={item.id}
                                                            className="flex items-center justify-between gap-3 py-2"
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="truncate font-semibold text-slate-800">
                                                                    {item.item_name || item.material_name}
                                                                </p>
                                                                {item.part_number && (
                                                                    <p className="font-mono text-[11px] text-slate-500">
                                                                        N/P: {item.part_number}
                                                                    </p>
                                                                )}
                                                            </div>
                                                            <span className="shrink-0 font-bold tabular-nums text-[#0B192C]">
                                                                {Number(
                                                                    item.quantity_requested ?? item.quantity ?? 0,
                                                                )}{' '}
                                                                {item.unit}
                                                            </span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : (
                                                <p className="text-xs italic text-slate-500">
                                                    Sin partidas registradas.
                                                </p>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        ) : (
                            <EmptyState
                                icon="box"
                                title="Sin solicitudes de material registradas"
                                description="Cuando solicites insumos para esta obra, aparecerán aquí con su seguimiento en Almacén."
                            />
                        )}
                    </section>
                </div>
            ) : (
                <EmptyState
                    icon="folder"
                    title="No tienes obras asignadas"
                    description="Cuando se te asigne a una cuadrilla en obra, podrás gestionar aquí tus tareas y solicitudes de material."
                />
            )}

            {/* ============================================================= */}
            {/* MODAL RESPONSIVE: SOLICITAR MATERIAL A ALMACÉN                */}
            {/* ============================================================= */}
            <Dialog
                open={materialModalOpen}
                onClose={closeMaterialModal}
                closeDisabled={materialForm.processing}
                size="lg"
                title="Solicitar Material a Almacén"
                description={
                    project
                        ? `Requisición para ${project.code} · ${project.name}`
                        : ''
                }
            >
                <form
                    onSubmit={submitMaterialRequest}
                    className={`max-h-[70vh] space-y-4 overflow-y-auto pr-1 ${subtleScrollbar}`}
                >
                    {materialErrorMessages.length > 0 && (
                        <Alert tone="error">{materialErrorMessages.join(' ')}</Alert>
                    )}

                    <div className="space-y-3">
                        {materialForm.data.items.map((item, index) => (
                            <div
                                key={index}
                                className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                        Partida #{index + 1}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={materialForm.data.items.length === 1 || materialForm.processing}
                                        onClick={() => removeMaterialRow(index)}
                                        aria-label={`Quitar partida ${index + 1}`}
                                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                                    >
                                        <Icon name="trash" className="h-4 w-4" />
                                    </button>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field
                                        label="Material / Descripción"
                                        required
                                        error={materialForm.errors[`items.${index}.item_name`]}
                                    >
                                        <input
                                            required
                                            maxLength={255}
                                            placeholder="Ej. Cable UTP Cat6A exterior"
                                            className={`${input} min-h-[44px]`}
                                            value={item.item_name}
                                            onChange={(e) =>
                                                updateMaterialItem(index, 'item_name', e.target.value)
                                            }
                                        />
                                    </Field>

                                    <Field
                                        label="Número de parte (opcional)"
                                        error={materialForm.errors[`items.${index}.part_number`]}
                                    >
                                        <input
                                            maxLength={255}
                                            placeholder="Ej. CAT6A-BLK-305"
                                            className={`${input} min-h-[44px]`}
                                            value={item.part_number}
                                            onChange={(e) =>
                                                updateMaterialItem(index, 'part_number', e.target.value)
                                            }
                                        />
                                    </Field>

                                    <Field
                                        label="Cantidad solicitada"
                                        required
                                        error={materialForm.errors[`items.${index}.quantity_requested`]}
                                    >
                                        <input
                                            required
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            className={`${input} min-h-[44px]`}
                                            value={item.quantity_requested}
                                            onChange={(e) =>
                                                updateMaterialItem(
                                                    index,
                                                    'quantity_requested',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>

                                    <Field
                                        label="Unidad"
                                        required
                                        error={materialForm.errors[`items.${index}.unit`]}
                                    >
                                        <select
                                            required
                                            className={`${input} min-h-[44px]`}
                                            value={item.unit}
                                            onChange={(e) =>
                                                updateMaterialItem(index, 'unit', e.target.value)
                                            }
                                        >
                                            {UNIT_OPTIONS.map((unit) => (
                                                <option key={unit} value={unit}>
                                                    {unit}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                </div>
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        disabled={materialForm.processing}
                        onClick={addMaterialRow}
                        className={`${secondary} min-h-[44px] w-full text-xs sm:w-auto`}
                    >
                        <Icon name="plus" className="h-4 w-4 text-[#00A896]" />
                        Añadir otra partida
                    </button>

                    <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            disabled={materialForm.processing}
                            onClick={closeMaterialModal}
                            className={`${secondary} min-h-[44px]`}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={materialForm.processing}
                            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#00A896] px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#008f80] disabled:opacity-50 ${focusRing}`}
                        >
                            {materialForm.processing ? (
                                <>
                                    <Spinner label="Enviando solicitud" />
                                    Enviando solicitud…
                                </>
                            ) : (
                                <>
                                    <Icon name="checkCircle" className="h-4 w-4" />
                                    Enviar Solicitud a Almacén
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </Dialog>
        </OperationalLayout>
    );
}
