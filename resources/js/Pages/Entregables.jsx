import { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import ProjectSelector from '@/Components/ProjectSelector';
import { Alert, Avatar, Badge, EmptyState, Field, Icon, Section, StatusBadge } from '@/Components/UI';
import { button, errorMessage, input, secondary } from '@/Support/ui';

export default function Entregables({
    projects,
    project,
    deliverables: initial = [],
    users = [],
}) {
    const { auth, permissions = {} } = usePage().props;
    const [records, setRecords] = useState(initial);
    useEffect(() => setRecords(initial), [initial]);

    const [form, setForm] = useState({
        title: '',
        due_date: '',
        responsible_user_id: '',
    });
    const [files, setFiles] = useState({});
    const [showNewForm, setShowNewForm] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    async function create(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.post(
                `/api/v1/projects/${project.id}/pending-documents`,
                form,
            );
            const record = {
                ...data.data,
                responsible_user: users.find(
                    (u) => u.id === Number(form.responsible_user_id),
                ),
            };
            setRecords((prev) => [record, ...prev]);
            setForm({ title: '', due_date: '', responsible_user_id: '' });
            setShowNewForm(false);
            setNotice('Entregable solicitado con éxito.');
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    async function deliver(record) {
        if (!files[record.id]) return;
        setBusy(true);
        setError('');
        const payload = new FormData();
        payload.append('file', files[record.id]);
        try {
            const { data } = await axios.post(
                `/api/v1/pending-documents/${record.id}/deliver`,
                payload,
            );
            setRecords((prev) =>
                prev.map((r) => (r.id === record.id ? data.data : r)),
            );
            setFiles((prev) => {
                const copy = { ...prev };
                delete copy[record.id];
                return copy;
            });
            setNotice('Documento entregado y catalogado en el expediente técnico.');
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    return (
        <OperationalLayout
            title="Entregables y Documentación Faltante"
            description="Control de documentos requeridos por obra, responsables técnicos y fechas de entrega."
            actions={
                project && (
                    <button
                        type="button"
                        onClick={() => setShowNewForm(!showNewForm)}
                        className={`${button} text-xs`}
                    >
                        <Icon name={showNewForm ? 'x' : 'plus'} className="h-3.5 w-3.5" />
                        {showNewForm ? 'Cerrar solicitud' : 'Solicitar entregable'}
                    </button>
                )
            }
        >
            <ProjectSelector
                projects={projects}
                project={project}
                path="/entregables"
            />

            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}
            {notice && <Alert tone="success" onDismiss={() => setNotice('')}>{notice}</Alert>}

            {project ? (
                <div className="space-y-6">
                    {/* Formulario colapsable para solicitar entregable */}
                    {showNewForm && (
                        <Section
                            title="Requerir Nuevo Documento o Entregable"
                            description="Define el título del entregable, la fecha límite y el colaborador responsable."
                        >
                            <form onSubmit={create} className="space-y-4">
                                <div className="grid gap-4 sm:grid-cols-3">
                                    <Field label="Documento requerido" required>
                                        <input
                                            required
                                            placeholder="Ej. Memoria técnica / Plano As-Built"
                                            className={input}
                                            value={form.title}
                                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        />
                                    </Field>
                                    <Field label="Fecha límite" required>
                                        <input
                                            type="date"
                                            required
                                            className={input}
                                            value={form.due_date}
                                            onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                                        />
                                    </Field>
                                    <Field label="Responsable asignado" required>
                                        <select
                                            required
                                            className={input}
                                            value={form.responsible_user_id}
                                            onChange={(e) => setForm({ ...form, responsible_user_id: e.target.value })}
                                        >
                                            <option value="">Selecciona al técnico</option>
                                            {users.map((u) => (
                                                <option key={u.id} value={u.id}>
                                                    {u.name}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                </div>
                                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setShowNewForm(false)}
                                        className={secondary}
                                    >
                                        Cancelar
                                    </button>
                                    <button type="submit" disabled={busy} className={button}>
                                        {busy ? 'Guardando…' : 'Crear solicitud'}
                                    </button>
                                </div>
                            </form>
                        </Section>
                    )}

                    {/* Catálogo de Entregables */}
                    <div className="grid gap-4 lg:grid-cols-2">
                        {records.map((record) => {
                            const isDelivered = record.status === 'entregado' || !!record.delivered_document;
                            const isOverdue = !isDelivered && record.due_date && new Date(record.due_date) < new Date();
                            const canUpload = !isDelivered && (
                                permissions.team ||
                                (auth.user && record.responsible_user_id === auth.user.id)
                            );

                            return (
                                <article
                                    key={record.id}
                                    className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm transition hover:border-[#00A896]/60 hover:shadow-sm space-y-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-start gap-3 min-w-0">
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#007f72]">
                                                <Icon name={isDelivered ? 'checkCircle' : 'document'} className="h-5 w-5" />
                                            </span>
                                            <div className="min-w-0">
                                                <h3 className="text-sm font-bold text-[#0B192C] leading-snug">
                                                    {record.title}
                                                </h3>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    Solicitado para: {project.code} · {project.name}
                                                </p>
                                            </div>
                                        </div>
                                        <StatusBadge status={record.status} />
                                    </div>

                                    {/* Metadatos: Responsable y Fechas */}
                                    <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1.5 border border-slate-200/80">
                                        <div className="flex items-center justify-between">
                                            <span className="text-slate-500 font-medium">Responsable:</span>
                                            <span className="font-semibold text-slate-900">
                                                {record.responsible_user?.name || 'Sin responsable asignado'}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-slate-500 font-medium">Fecha límite:</span>
                                            <span className={`font-semibold ${isOverdue ? 'text-rose-700 font-bold' : 'text-slate-700'}`}>
                                                {record.due_date ? record.due_date.slice(0, 10) : 'Sin fecha establecida'}
                                                {isOverdue && ' (Vencido)'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Estado del archivo / Descarga o Carga */}
                                    {record.delivered_document ? (
                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                            <div className="min-w-0 flex items-center gap-1.5 text-xs text-slate-600 truncate">
                                                <Icon name="check" className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                                <span className="truncate">{record.delivered_document.file_name}</span>
                                            </div>
                                            <a
                                                className={`${secondary} text-xs shrink-0`}
                                                href={`/api/v1/documents/${record.delivered_document.id}/download`}
                                            >
                                                <Icon name="download" className="h-3.5 w-3.5" />
                                                Descargar archivo
                                            </a>
                                        </div>
                                    ) : canUpload ? (
                                        <div className="pt-3 border-t border-slate-100 space-y-2.5">
                                            <label className="block text-xs font-semibold text-slate-700">
                                                Subir archivo de entrega (PDF, Word, Excel o imagen hasta 20 MB)
                                                <input
                                                    aria-label={`Archivo para ${record.title}`}
                                                    type="file"
                                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                                                    className="mt-1 block w-full text-xs text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-[#007f72] hover:file:bg-teal-100"
                                                    onChange={(e) =>
                                                        setFiles({
                                                            ...files,
                                                            [record.id]: e.target.files?.[0],
                                                        })
                                                    }
                                                />
                                            </label>
                                            <div className="flex justify-end">
                                                <button
                                                    type="button"
                                                    className={`${button} text-xs`}
                                                    disabled={busy || !files[record.id]}
                                                    onClick={() => deliver(record)}
                                                >
                                                    <Icon name="upload" className="h-3.5 w-3.5" />
                                                    {busy ? 'Cargando…' : 'Entregar documento'}
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="pt-2 text-xs text-slate-400 italic">
                                            Pendiente de entrega por el técnico responsable.
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>

                    {!records.length && (
                        <EmptyState
                            icon="inbox"
                            title="No hay entregables requeridos"
                            description="Todos los documentos de este proyecto están al día o no se han solicitado nuevos requisitos."
                        />
                    )}
                </div>
            ) : (
                <EmptyState
                    icon="folder"
                    title="Selecciona un proyecto"
                    description="Selecciona un proyecto activo en el menú superior para ver y solicitar sus entregables."
                />
            )}
        </OperationalLayout>
    );
}
