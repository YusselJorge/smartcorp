import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    Alert,
    Badge,
    Dialog,
    EmptyState,
    Field,
    Icon,
    Spinner,
    StatusBadge,
} from '@/Components/UI';
import {
    dangerOutline,
    focusRing,
    formatDate,
    input,
    secondary,
    td,
    th,
    thead,
    tr,
} from '@/Support/ui';
import {
    SUBTLE_SCROLLBAR,
    SURFACE_CARD,
    getDueDateState,
    safeRoute,
} from './constants';

export default function PendingDocumentsTab({
    selectedProject = null,
    pendingDocuments = [],
    projectDocuments = [],
    assignableUsers = [],
}) {
    const [newModalOpen, setNewModalOpen] = useState(false);
    const [updatingId, setUpdatingId] = useState(null);
    const [statusError, setStatusError] = useState('');
    const [linkedDocs, setLinkedDocs] = useState({});

    const createForm = useForm({
        title: '',
        due_date: '',
        responsible_user_id: '',
    });

    const openCreateModal = () => {
        createForm.clearErrors();
        createForm.reset();
        setNewModalOpen(true);
    };

    const closeCreateModal = () => {
        if (createForm.processing) return;
        createForm.clearErrors();
        createForm.reset();
        setNewModalOpen(false);
    };

    const handleCreate = (event) => {
        event.preventDefault();
        if (!selectedProject || createForm.processing) return;

        const targetUrl = safeRoute(
            'workspace.pending.store',
            selectedProject.id,
            `/workspace/proyectos/${selectedProject.id}/pendientes`,
        );

        createForm.post(targetUrl, {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset();
                setNewModalOpen(false);
            },
        });
    };

    const handleStatusChange = (pending, newStatus) => {
        if (updatingId) return;
        setStatusError('');

        const selectedDocId =
            linkedDocs[pending.id] !== undefined
                ? linkedDocs[pending.id]
                : pending.delivered_document_id || '';

        const targetUrl = safeRoute(
            'workspace.pending.status',
            pending.id,
            `/workspace/pendientes/${pending.id}/estado`,
        );

        router.patch(
            targetUrl,
            {
                status: newStatus,
                delivered_document_id: selectedDocId ? Number(selectedDocId) : null,
            },
            {
                preserveScroll: true,
                onStart: () => setUpdatingId(pending.id),
                onError: (errors) => {
                    const messages = Object.values(errors || {}).flat().filter(Boolean);
                    setStatusError(
                        messages.length
                            ? messages.join(' ')
                            : 'No se pudo actualizar el estado del documento pendiente.',
                    );
                },
                onFinish: () => setUpdatingId(null),
            },
        );
    };

    return (
        <div className="space-y-4">
            {statusError && (
                <Alert tone="error" onDismiss={() => setStatusError('')}>
                    {statusError}
                </Alert>
            )}

            <section className={`${SURFACE_CARD} overflow-hidden`}>
                <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="text-base font-bold text-[#0B192C]">
                            Control de Documentos Pendientes
                        </h3>
                        <p className="text-xs text-slate-500">
                            Seguimiento de entregables faltantes, responsables asignados y fechas límite.
                        </p>
                    </div>

                    {selectedProject && (
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#00A896] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] ${focusRing}`}
                        >
                            <Icon name="plus" className="h-4 w-4" />
                            Nuevo documento pendiente
                        </button>
                    )}
                </div>

                {pendingDocuments.length > 0 ? (
                    <div className={`overflow-x-auto ${SUBTLE_SCROLLBAR}`}>
                        <table className="w-full min-w-full text-left text-sm">
                            <caption className="sr-only">Documentos pendientes del proyecto</caption>
                            <thead>
                                <tr className={thead}>
                                    <th scope="col" className={th}>Entregable requerido</th>
                                    <th scope="col" className={th}>Responsable asignado</th>
                                    <th scope="col" className={th}>Fecha límite</th>
                                    <th scope="col" className={th}>Estado</th>
                                    <th scope="col" className={th}>Vincular documento</th>
                                    <th scope="col" className={`${th} text-right`}>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pendingDocuments.map((item) => {
                                    const { isOverdue, isDueSoon } = getDueDateState(
                                        item.due_date,
                                        item.status,
                                    );
                                    const isBusy = updatingId === item.id;
                                    const currentDocValue =
                                        linkedDocs[item.id] !== undefined
                                            ? linkedDocs[item.id]
                                            : item.delivered_document_id
                                              ? String(item.delivered_document_id)
                                              : '';

                                    return (
                                        <tr key={item.id} className={tr}>
                                            <td className={td}>
                                                <p className="font-semibold text-[#0B192C]">
                                                    {item.title}
                                                </p>
                                                {item.delivered_document && (
                                                    <a
                                                        href={`/api/v1/documents/${item.delivered_document.id}/download`}
                                                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#007f72] hover:underline"
                                                    >
                                                        <Icon name="download" className="h-3.5 w-3.5" />
                                                        {item.delivered_document.file_name}
                                                    </a>
                                                )}
                                            </td>
                                            <td className={`${td} font-medium text-slate-700`}>
                                                {item.responsible_user?.name || 'Sin asignar'}
                                            </td>
                                            <td className={`${td} whitespace-nowrap`}>
                                                <div className="flex flex-col gap-1">
                                                    <span
                                                        className={`text-xs font-semibold ${
                                                            isOverdue
                                                                ? 'text-rose-700'
                                                                : isDueSoon
                                                                  ? 'text-amber-700'
                                                                  : 'text-slate-700'
                                                        }`}
                                                    >
                                                        {formatDate(item.due_date)}
                                                    </span>
                                                    {isOverdue && (
                                                        <Badge tone="rose" icon="alert">
                                                            Vencido
                                                        </Badge>
                                                    )}
                                                    {!isOverdue && isDueSoon && (
                                                        <Badge tone="amber" icon="clock">
                                                            Por vencer
                                                        </Badge>
                                                    )}
                                                </div>
                                            </td>
                                            <td className={td}>
                                                <StatusBadge status={item.status} />
                                            </td>
                                            <td className={td}>
                                                <select
                                                    aria-label={`Vincular documento a ${item.title}`}
                                                    value={currentDocValue}
                                                    disabled={isBusy || !projectDocuments.length}
                                                    onChange={(e) =>
                                                        setLinkedDocs((prev) => ({
                                                            ...prev,
                                                            [item.id]: e.target.value,
                                                        }))
                                                    }
                                                    className={`${input} min-w-[180px] text-xs`}
                                                >
                                                    <option value="">
                                                        {projectDocuments.length
                                                            ? 'Sin documento vinculado'
                                                            : 'Sin archivos clasificados'}
                                                    </option>
                                                    {projectDocuments.map((doc) => (
                                                        <option key={doc.id} value={String(doc.id)}>
                                                            {doc.file_name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className={`${td} text-right whitespace-nowrap`}>
                                                <div className="inline-flex flex-wrap justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() =>
                                                            handleStatusChange(item, 'entregado')
                                                        }
                                                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#00A896] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#008f80] disabled:opacity-50 ${focusRing}`}
                                                    >
                                                        {isBusy ? (
                                                            <Spinner className="h-3.5 w-3.5" label="Guardando" />
                                                        ) : (
                                                            <Icon name="check" className="h-3.5 w-3.5" />
                                                        )}
                                                        Aprobar / Entregado
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isBusy}
                                                        onClick={() =>
                                                            handleStatusChange(item, 'rechazado')
                                                        }
                                                        className={`${dangerOutline} min-h-[34px] px-2.5 py-1.5 text-xs`}
                                                    >
                                                        Rechazar
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="p-6">
                        <EmptyState
                            icon="inbox"
                            title="Sin documentos pendientes"
                            description={
                                selectedProject
                                    ? 'Registra los entregables requeridos para dar seguimiento a su cumplimiento.'
                                    : 'Selecciona un proyecto para gestionar sus documentos pendientes.'
                            }
                        />
                    </div>
                )}
            </section>

            {/* MODAL: NUEVO DOCUMENTO PENDIENTE */}
            <Dialog
                open={newModalOpen}
                onClose={closeCreateModal}
                closeDisabled={createForm.processing}
                size="md"
                title="Nuevo Documento Pendiente"
                description={
                    selectedProject
                        ? `Solicitar entregable para ${selectedProject.code} · ${selectedProject.name}`
                        : ''
                }
            >
                <form onSubmit={handleCreate} className="space-y-4">
                    {Object.keys(createForm.errors).length > 0 && (
                        <Alert tone="error">
                            {Object.values(createForm.errors).flat().join(' ')}
                        </Alert>
                    )}

                    <Field
                        label="Entregable requerido"
                        required
                        error={createForm.errors.title}
                    >
                        <input
                            required
                            maxLength={255}
                            placeholder="Ej. Memoria técnica firmada / Plano As-Built"
                            className={input}
                            value={createForm.data.title}
                            onChange={(e) => createForm.setData('title', e.target.value)}
                        />
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                            label="Fecha límite"
                            required
                            error={createForm.errors.due_date}
                        >
                            <input
                                required
                                type="date"
                                className={input}
                                value={createForm.data.due_date}
                                onChange={(e) => createForm.setData('due_date', e.target.value)}
                            />
                        </Field>

                        <Field
                            label="Responsable asignado"
                            required
                            error={createForm.errors.responsible_user_id}
                        >
                            <select
                                required
                                className={input}
                                value={createForm.data.responsible_user_id}
                                onChange={(e) =>
                                    createForm.setData('responsible_user_id', e.target.value)
                                }
                            >
                                <option value="">Seleccionar responsable…</option>
                                {assignableUsers.map((user) => (
                                    <option key={user.id} value={user.id}>
                                        {user.name}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </div>

                    <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            disabled={createForm.processing}
                            onClick={closeCreateModal}
                            className={secondary}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={createForm.processing}
                            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#00A896] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                        >
                            {createForm.processing ? (
                                <>
                                    <Spinner label="Guardando entregable" />
                                    Guardando…
                                </>
                            ) : (
                                <>
                                    <Icon name="check" className="h-4 w-4" />
                                    Registrar Pendiente
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </Dialog>
        </div>
    );
}
