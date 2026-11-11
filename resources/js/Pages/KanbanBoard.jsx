import { useState } from 'react';
import { Link } from '@inertiajs/react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, Avatar, Badge, EmptyState, Field, Icon, Section, Spinner } from '@/Components/UI';
import { button, errorMessage, input, link, secondary } from '@/Support/ui';

const columns = [
    { key: 'por_hacer', label: 'Por hacer', tone: 'slate' },
    { key: 'en_progreso', label: 'En progreso', tone: 'sky' },
    { key: 'terminado', label: 'Terminado', tone: 'green' },
];

const priorityBadges = {
    baja: { tone: 'slate', label: 'Baja' },
    media: { tone: 'teal', label: 'Media' },
    alta: { tone: 'amber', label: 'Alta' },
    urgente: { tone: 'rose', label: 'Urgente' },
};

export default function KanbanBoard({ project, tasks = [], assignees = [] }) {
    const [records, setRecords] = useState(
        Array.isArray(tasks) ? tasks : Object.values(tasks).flat(),
    );
    const [form, setForm] = useState({
        title: '',
        description: '',
        assigned_to: '',
        priority: 'media',
        due_date: '',
    });
    const [showNewTask, setShowNewTask] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    async function create(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setSuccessMsg('');
        try {
            const { data } = await axios.post(
                `/api/v1/projects/${project.id}/tasks`,
                form,
            );
            setRecords((prev) => [...prev, data.data]);
            setForm({
                title: '',
                description: '',
                assigned_to: '',
                priority: 'media',
                due_date: '',
            });
            setShowNewTask(false);
            setSuccessMsg('Tarea creada exitosamente en el tablero.');
            setTimeout(() => setSuccessMsg(''), 4000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    async function move(task, status) {
        if (task.status === status) return;
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.patch(
                `/api/v1/tasks/${task.id}/status`,
                { status },
            );
            setRecords((prev) =>
                prev.map((record) =>
                    record.id === task.id
                        ? { ...record, ...data.data }
                        : record,
                ),
            );
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    return (
        <OperationalLayout
            title={`Tablero Kanban · ${project.code}`}
            description={`Gestión de actividades operativas para ${project.name}`}
            actions={
                <div className="flex items-center gap-2">
                    <Link
                        className={`${secondary} text-xs`}
                        href={`/incorporacion?project_id=${project.id}`}
                    >
                        <Icon name="arrowLeft" className="h-3.5 w-3.5" />
                        Expediente técnico
                    </Link>
                    <button
                        type="button"
                        onClick={() => setShowNewTask(!showNewTask)}
                        className={`${button} text-xs`}
                    >
                        <Icon name={showNewTask ? 'x' : 'plus'} className="h-3.5 w-3.5" />
                        {showNewTask ? 'Cancelar' : 'Nueva tarea'}
                    </button>
                </div>
            }
        >
            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}
            {successMsg && <Alert tone="success" onDismiss={() => setSuccessMsg('')}>{successMsg}</Alert>}

            {/* Formulario colapsable para nueva tarea */}
            {showNewTask && (
                <Section title="Nueva tarea operativa" description="Asigna actividades específicas a los miembros de tu equipo.">
                    <form onSubmit={create} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Título de la tarea" required>
                                <input
                                    className={input}
                                    required
                                    maxLength={255}
                                    placeholder="Ej. Peinado de cables en Rack Site B"
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                />
                            </Field>
                            <Field label="Responsable asignado" required>
                                <select
                                    className={input}
                                    required
                                    value={form.assigned_to}
                                    onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                                >
                                    <option value="">Selecciona un colaborador</option>
                                    {assignees.map((user) => (
                                        <option key={user.id} value={user.id}>
                                            {user.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Prioridad">
                                <select
                                    className={input}
                                    value={form.priority}
                                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                                >
                                    <option value="baja">Baja</option>
                                    <option value="media">Media</option>
                                    <option value="alta">Alta</option>
                                    <option value="urgente">Urgente</option>
                                </select>
                            </Field>
                            <Field label="Fecha límite">
                                <input
                                    type="date"
                                    className={input}
                                    value={form.due_date}
                                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                                />
                            </Field>
                        </div>
                        <Field label="Descripción detallada">
                            <textarea
                                className={`${input} min-h-[80px]`}
                                rows={3}
                                placeholder="Notas técnicas, herramientas necesarias o especificaciones…"
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                        </Field>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowNewTask(false)}
                                className={secondary}
                            >
                                Cancelar
                            </button>
                            <button className={button} disabled={busy}>
                                {busy ? <Spinner label="Creando…" /> : <Icon name="check" />}
                                Guardar tarea
                            </button>
                        </div>
                    </form>
                </Section>
            )}

            {/* Columnas del Tablero Kanban */}
            <div className="grid items-start gap-4 lg:grid-cols-3">
                {columns.map((col) => {
                    const colTasks = records.filter((task) => task.status === col.key);
                    return (
                        <div
                            key={col.key}
                            className="flex flex-col rounded-xl border border-slate-200/80 bg-slate-100/70 p-3 sm:p-4"
                        >
                            <div className="flex items-center justify-between mb-3 px-1">
                                <div className="flex items-center gap-2">
                                    <span className="h-2 w-2 rounded-full bg-[#00A896]" />
                                    <h3 className="text-sm font-bold text-[#0B192C]">{col.label}</h3>
                                </div>
                                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-600 shadow-2xs border border-slate-200">
                                    {colTasks.length}
                                </span>
                            </div>

                            <div className="space-y-3 min-h-[140px]">
                                {colTasks.map((task) => {
                                    const prio = priorityBadges[task.priority] || priorityBadges.media;
                                    const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'terminado';
                                    return (
                                        <article
                                            key={task.id}
                                            className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-4 shadow-sm transition hover:border-[#00A896] hover:shadow-sm space-y-2.5"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <h4 className="text-sm font-bold text-slate-900 leading-snug">
                                                    {task.title}
                                                </h4>
                                                <Badge tone={prio.tone}>{prio.label}</Badge>
                                            </div>

                                            {task.description && (
                                                <p className="text-xs text-slate-600 whitespace-pre-wrap line-clamp-3">
                                                    {task.description}
                                                </p>
                                            )}

                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <Avatar name={task.assignee?.name} size="h-5 w-5 text-[9px]" />
                                                    <span className="truncate font-medium text-slate-700">
                                                        {task.assignee?.name || 'Sin asignar'}
                                                    </span>
                                                </div>
                                                {task.due_date && (
                                                    <span className={`inline-flex items-center gap-1 font-medium ${isOverdue ? 'text-rose-600 font-bold' : ''}`}>
                                                        <Icon name="calendar" className="h-3.5 w-3.5 text-slate-400" />
                                                        {task.due_date.slice(0, 10)}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Selector rápido de estado */}
                                            <div className="pt-1">
                                                <label htmlFor={`task-${task.id}-status`} className="sr-only">
                                                    Mover tarea {task.title}
                                                </label>
                                                <select
                                                    id={`task-${task.id}-status`}
                                                    aria-label={`Mover ${task.title}`}
                                                    className={`${input} text-xs py-1 px-2.5`}
                                                    value={task.status}
                                                    disabled={busy}
                                                    onChange={(e) => move(task, e.target.value)}
                                                >
                                                    {columns.map((c) => (
                                                        <option key={c.key} value={c.key}>
                                                            Mover a: {c.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </article>
                                    );
                                })}

                                {!colTasks.length && (
                                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white/40 text-xs text-slate-400">
                                        Sin tareas en esta etapa
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </OperationalLayout>
    );
}
