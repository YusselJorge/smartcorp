import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    Alert,
    Avatar,
    Badge,
    Dialog,
    EmptyState,
    Field,
    Icon,
    Spinner,
} from '@/Components/UI';
import { focusRing, formatDate, input, secondary } from '@/Support/ui';
import {
    SURFACE_CARD,
    TASK_COLUMNS,
    TASK_PRIORITIES,
    safeRoute,
} from './constants';

export default function KanbanMasterTab({
    selectedProject = null,
    tasks = [],
    assignableUsers = [],
}) {
    const [priorityFilter, setPriorityFilter] = useState('todas');
    const [assigneeFilter, setAssigneeFilter] = useState('todos');
    const [movingTaskId, setMovingTaskId] = useState(null);
    const [moveError, setMoveError] = useState('');
    const [createModalOpen, setCreateModalOpen] = useState(false);

    const taskForm = useForm({
        title: '',
        description: '',
        priority: 'media',
        assigned_to: '',
        due_date: '',
    });

    const filteredTasks = useMemo(() => {
        return tasks.filter((task) => {
            const matchPriority =
                priorityFilter === 'todas' ||
                task.priority === priorityFilter ||
                (priorityFilter === 'alta' && task.priority === 'urgente');
            const matchAssignee =
                assigneeFilter === 'todos' ||
                String(task.assigned_to || '') === assigneeFilter;
            return matchPriority && matchAssignee;
        });
    }, [tasks, priorityFilter, assigneeFilter]);

    const openCreateModal = () => {
        taskForm.clearErrors();
        taskForm.reset();
        setCreateModalOpen(true);
    };

    const closeCreateModal = () => {
        if (taskForm.processing) return;
        taskForm.clearErrors();
        taskForm.reset();
        setCreateModalOpen(false);
    };

    const handleCreateTask = (event) => {
        event.preventDefault();
        if (!selectedProject || taskForm.processing) return;

        const targetUrl = safeRoute(
            'workspace.tasks.store',
            selectedProject.id,
            `/workspace/proyectos/${selectedProject.id}/tareas`,
        );

        taskForm.transform((data) => ({
            ...data,
            assigned_to: data.assigned_to || null,
            due_date: data.due_date || null,
            description: data.description?.trim() || null,
        }));

        taskForm.post(targetUrl, {
            preserveScroll: true,
            onSuccess: () => {
                taskForm.reset();
                setCreateModalOpen(false);
            },
        });
    };

    const handleMoveTask = (task, nextStatus) => {
        if (movingTaskId || task.status === nextStatus) return;
        setMoveError('');

        const targetUrl = safeRoute(
            'workspace.tasks.status',
            task.id,
            `/workspace/tareas/${task.id}/estado`,
        );

        router.patch(
            targetUrl,
            { status: nextStatus },
            {
                preserveScroll: true,
                onStart: () => setMovingTaskId(task.id),
                onError: (errors) => {
                    const messages = Object.values(errors || {}).flat().filter(Boolean);
                    setMoveError(
                        messages.length
                            ? messages.join(' ')
                            : 'No se pudo actualizar el estado de la tarea.',
                    );
                },
                onFinish: () => setMovingTaskId(null),
            },
        );
    };

    return (
        <div className="space-y-4">
            {moveError && (
                <Alert tone="error" onDismiss={() => setMoveError('')}>
                    {moveError}
                </Alert>
            )}

            {/* Barra de Filtros Rápidos + Nueva Tarea */}
            <div className={`${SURFACE_CARD} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between`}>
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500 mr-1">
                        Prioridad:
                    </span>
                    {[
                        ['todas', 'Todas'],
                        ['alta', 'Alta'],
                        ['media', 'Media'],
                        ['baja', 'Baja'],
                    ].map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setPriorityFilter(key)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${focusRing} ${
                                priorityFilter === key
                                    ? 'bg-[#0B192C] text-white'
                                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            {label}
                        </button>
                    ))}

                    <select
                        aria-label="Filtrar por responsable"
                        value={assigneeFilter}
                        onChange={(e) => setAssigneeFilter(e.target.value)}
                        className={`${input} ml-0 w-full text-xs sm:ml-2 sm:w-52`}
                    >
                        <option value="todos">Todos los responsables</option>
                        {assignableUsers.map((user) => (
                            <option key={user.id} value={String(user.id)}>
                                {user.name}
                            </option>
                        ))}
                    </select>
                </div>

                {selectedProject && (
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className={`inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#00A896] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] ${focusRing}`}
                    >
                        <Icon name="plus" className="h-4 w-4" />
                        Nueva tarea
                    </button>
                )}
            </div>

            {/* 3 Columnas Kanban */}
            <div className="grid items-start gap-4 lg:grid-cols-3">
                {TASK_COLUMNS.map((col, colIndex) => {
                    const colTasks = filteredTasks.filter((t) => t.status === col.key);
                    const prevCol = colIndex > 0 ? TASK_COLUMNS[colIndex - 1] : null;
                    const nextCol =
                        colIndex < TASK_COLUMNS.length - 1 ? TASK_COLUMNS[colIndex + 1] : null;

                    return (
                        <section
                            key={col.key}
                            aria-label={`Columna ${col.label}`}
                            className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                        >
                            <div className="flex items-center justify-between px-1">
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`h-2.5 w-2.5 rounded-full ${
                                            col.key === 'terminado'
                                                ? 'bg-emerald-500'
                                                : col.key === 'en_progreso'
                                                  ? 'bg-[#00A896]'
                                                  : 'bg-slate-400'
                                        }`}
                                        aria-hidden="true"
                                    />
                                    <h3 className="text-sm font-bold text-[#0B192C]">
                                        {col.label}
                                    </h3>
                                </div>
                                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-slate-600">
                                    {colTasks.length}
                                </span>
                            </div>

                            <div className="space-y-3 min-h-[120px]">
                                {colTasks.map((task) => {
                                    const prio =
                                        TASK_PRIORITIES[task.priority] || TASK_PRIORITIES.media;
                                    const isMoving = movingTaskId === task.id;
                                    const isOverdue =
                                        task.due_date &&
                                        task.status !== 'terminado' &&
                                        new Date(`${String(task.due_date).slice(0, 10)}T23:59:59`) <
                                            new Date();

                                    return (
                                        <article
                                            key={task.id}
                                            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3 transition hover:border-[#00A896]/60"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <h4 className="text-sm font-bold text-[#0B192C] leading-snug">
                                                    {task.title}
                                                </h4>
                                                <Badge tone={prio.tone}>{prio.label}</Badge>
                                            </div>

                                            {task.description && (
                                                <p className="text-xs text-slate-600 whitespace-pre-wrap line-clamp-3">
                                                    {task.description}
                                                </p>
                                            )}

                                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <Avatar
                                                        name={task.assignee?.name}
                                                        size="h-5 w-5 text-[9px]"
                                                    />
                                                    <span className="truncate font-medium text-slate-700">
                                                        {task.assignee?.name || 'Sin asignar'}
                                                    </span>
                                                </div>
                                                {task.due_date && (
                                                    <span
                                                        className={`inline-flex items-center gap-1 font-medium ${
                                                            isOverdue ? 'font-bold text-rose-700' : ''
                                                        }`}
                                                    >
                                                        <Icon name="calendar" className="h-3.5 w-3.5" />
                                                        {formatDate(task.due_date)}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Botones rápidos para avanzar o retroceder columna */}
                                            <div className="flex items-center justify-between gap-2 pt-1">
                                                {prevCol ? (
                                                    <button
                                                        type="button"
                                                        disabled={Boolean(movingTaskId)}
                                                        onClick={() => handleMoveTask(task, prevCol.key)}
                                                        className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 ${focusRing}`}
                                                    >
                                                        <Icon name="arrowLeft" className="h-3.5 w-3.5" />
                                                        {prevCol.label}
                                                    </button>
                                                ) : (
                                                    <span />
                                                )}

                                                {nextCol && (
                                                    <button
                                                        type="button"
                                                        disabled={Boolean(movingTaskId)}
                                                        onClick={() => handleMoveTask(task, nextCol.key)}
                                                        className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#00A896]/10 px-2.5 py-1 text-xs font-semibold text-[#007f72] transition hover:bg-[#00A896] hover:text-white disabled:opacity-50 ${focusRing}`}
                                                    >
                                                        {isMoving ? (
                                                            <Spinner className="h-3.5 w-3.5" label="Moviendo" />
                                                        ) : (
                                                            <>
                                                                {nextCol.label}
                                                                <Icon name="chevronRight" className="h-3.5 w-3.5" />
                                                            </>
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}

                                {!colTasks.length && (
                                    <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 px-4 text-center text-xs text-slate-400">
                                        Sin tareas en «{col.label}»
                                    </div>
                                )}
                            </div>
                        </section>
                    );
                })}
            </div>

            {/* MODAL: NUEVA TAREA */}
            <Dialog
                open={createModalOpen}
                onClose={closeCreateModal}
                closeDisabled={taskForm.processing}
                size="md"
                title="Nueva Tarea en Tablero Kanban"
                description={
                    selectedProject
                        ? `${selectedProject.code} · ${selectedProject.name}`
                        : ''
                }
            >
                <form onSubmit={handleCreateTask} className="space-y-4">
                    {Object.keys(taskForm.errors).length > 0 && (
                        <Alert tone="error">
                            {Object.values(taskForm.errors).flat().join(' ')}
                        </Alert>
                    )}

                    <Field label="Título de la tarea" required error={taskForm.errors.title}>
                        <input
                            required
                            maxLength={255}
                            placeholder="Ej. Validar memoria técnica antes de auditoría"
                            className={input}
                            value={taskForm.data.title}
                            onChange={(e) => taskForm.setData('title', e.target.value)}
                        />
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <Field label="Prioridad" required error={taskForm.errors.priority}>
                            <select
                                required
                                className={input}
                                value={taskForm.data.priority}
                                onChange={(e) => taskForm.setData('priority', e.target.value)}
                            >
                                <option value="baja">Baja</option>
                                <option value="media">Media</option>
                                <option value="alta">Alta</option>
                                <option value="urgente">Urgente</option>
                            </select>
                        </Field>

                        <Field label="Responsable" error={taskForm.errors.assigned_to}>
                            <select
                                className={input}
                                value={taskForm.data.assigned_to}
                                onChange={(e) => taskForm.setData('assigned_to', e.target.value)}
                            >
                                <option value="">Sin asignar</option>
                                {assignableUsers.map((user) => (
                                    <option key={user.id} value={user.id}>
                                        {user.name}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field label="Fecha límite" error={taskForm.errors.due_date}>
                            <input
                                type="date"
                                className={input}
                                value={taskForm.data.due_date}
                                onChange={(e) => taskForm.setData('due_date', e.target.value)}
                            />
                        </Field>
                    </div>

                    <Field label="Descripción (opcional)" error={taskForm.errors.description}>
                        <textarea
                            rows={3}
                            placeholder="Detalles técnicos o criterios de aceptación…"
                            className={input}
                            value={taskForm.data.description}
                            onChange={(e) => taskForm.setData('description', e.target.value)}
                        />
                    </Field>

                    <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            disabled={taskForm.processing}
                            onClick={closeCreateModal}
                            className={secondary}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={taskForm.processing}
                            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#00A896] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                        >
                            {taskForm.processing ? (
                                <>
                                    <Spinner label="Creando tarea" />
                                    Guardando…
                                </>
                            ) : (
                                <>
                                    <Icon name="check" className="h-4 w-4" />
                                    Crear Tarea
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </Dialog>
        </div>
    );
}
