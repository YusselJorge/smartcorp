import { useMemo, useRef, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    Alert,
    Badge,
    Dialog,
    EmptyState,
    Field,
    Icon,
    Spinner,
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
import {
    CATEGORY_MAP,
    DOCUMENT_CATEGORIES,
    SOURCE_BADGES,
    SUBTLE_SCROLLBAR,
    SURFACE_CARD,
    formatFileSize,
    safeRoute,
} from './constants';

export default function DocumentInboxTab({
    projects = [],
    selectedProject = null,
    unclassifiedDocuments = [],
    projectDocuments = [],
}) {
    // Selección por fila de proyecto y categoría en la bandeja no_clasificado
    const [drafts, setDrafts] = useState({});
    const [classifyingId, setClassifyingId] = useState(null);
    const [classifyError, setClassifyError] = useState('');

    // Filtro por categoría en expediente clasificado
    const [categoryFilter, setCategoryFilter] = useState('todas');

    // Modal para subida manual
    const [uploadOpen, setUploadOpen] = useState(false);
    const fileInputRef = useRef(null);

    const uploadForm = useForm({
        file: null,
        classification: 'tecnico_ingenieria',
    });

    const getDraft = (doc) => {
        const existing = drafts[doc.id] || {};
        return {
            project_id:
                existing.project_id ??
                (doc.project_id ? String(doc.project_id) : selectedProject ? String(selectedProject.id) : ''),
            classification: existing.classification ?? '',
        };
    };

    const updateDraft = (docId, key, value) => {
        setDrafts((prev) => ({
            ...prev,
            [docId]: {
                ...(prev[docId] || {}),
                [key]: value,
            },
        }));
    };

    const handleClassify = (doc) => {
        const draft = getDraft(doc);
        if (!draft.project_id || !draft.classification || classifyingId) return;

        setClassifyError('');
        const targetUrl = safeRoute(
            'workspace.documents.classify',
            doc.id,
            `/workspace/documentos/${doc.id}/clasificar`,
        );

        router.patch(
            targetUrl,
            {
                project_id: Number(draft.project_id),
                classification: draft.classification,
            },
            {
                preserveScroll: true,
                onStart: () => setClassifyingId(doc.id),
                onError: (errors) => {
                    const messages = Object.values(errors || {}).flat().filter(Boolean);
                    setClassifyError(
                        messages.length
                            ? messages.join(' ')
                            : 'No se pudo clasificar el documento.',
                    );
                },
                onFinish: () => setClassifyingId(null),
            },
        );
    };

    const openUploadModal = () => {
        uploadForm.clearErrors();
        uploadForm.reset();
        setUploadOpen(true);
    };

    const closeUploadModal = () => {
        if (uploadForm.processing) return;
        uploadForm.clearErrors();
        uploadForm.reset();
        if (fileInputRef.current) fileInputRef.current.value = '';
        setUploadOpen(false);
    };

    const handleUpload = (event) => {
        event.preventDefault();
        if (!selectedProject || uploadForm.processing) return;

        const targetUrl = safeRoute(
            'workspace.documents.upload',
            selectedProject.id,
            `/workspace/proyectos/${selectedProject.id}/documentos`,
        );

        uploadForm.post(targetUrl, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                uploadForm.reset();
                if (fileInputRef.current) fileInputRef.current.value = '';
                setUploadOpen(false);
            },
        });
    };

    const filteredClassified = useMemo(() => {
        if (categoryFilter === 'todas') return projectDocuments;
        return projectDocuments.filter((doc) => doc.classification === categoryFilter);
    }, [projectDocuments, categoryFilter]);

    return (
        <div className="space-y-6">
            {classifyError && (
                <Alert tone="error" onDismiss={() => setClassifyError('')}>
                    {classifyError}
                </Alert>
            )}

            {/* SECCIÓN SUPERIOR: BANDEJA DE INGESTA NO CLASIFICADA */}
            <section className={`${SURFACE_CARD} overflow-hidden`}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                    <div>
                        <h3 className="text-base font-bold text-[#0B192C]">
                            Bandeja de Ingesta sin Clasificar (IMAP / HubSpot)
                        </h3>
                        <p className="text-xs text-slate-500">
                            Asocia cada archivo entrante a su proyecto y categoría oficial para integrarlo al expediente.
                        </p>
                    </div>
                    <Badge tone={unclassifiedDocuments.length > 0 ? 'amber' : 'green'} icon="inbox">
                        {unclassifiedDocuments.length} pendientes
                    </Badge>
                </div>

                {unclassifiedDocuments.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                        {unclassifiedDocuments.map((doc) => {
                            const draft = getDraft(doc);
                            const sourceInfo = SOURCE_BADGES[doc.source] || {
                                label: doc.source || 'Externo',
                                tone: 'slate',
                            };
                            const isBusy = classifyingId === doc.id;

                            return (
                                <div
                                    key={doc.id}
                                    className="flex flex-col gap-4 p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between"
                                >
                                    <div className="flex items-start gap-3 min-w-0 flex-1">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00A896]/10 text-[#00A896]">
                                            <Icon name="document" className="h-5 w-5" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="truncate text-sm font-bold text-[#0B192C]">
                                                    {doc.file_name}
                                                </p>
                                                <Badge tone={sourceInfo.tone}>{sourceInfo.label}</Badge>
                                            </div>
                                            <p className="mt-0.5 text-xs text-slate-500">
                                                {formatFileSize(doc.file_size_bytes)} · Recibido el{' '}
                                                {formatDate(doc.created_at)}
                                                {' · '}
                                                <a
                                                    href={`/api/v1/documents/${doc.id}/download`}
                                                    className="font-semibold text-[#007f72] hover:underline"
                                                >
                                                    Descargar vista previa
                                                </a>
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid gap-2 sm:grid-cols-3 lg:w-[540px] lg:shrink-0">
                                        <select
                                            aria-label={`Proyecto para ${doc.file_name}`}
                                            value={draft.project_id}
                                            onChange={(e) => updateDraft(doc.id, 'project_id', e.target.value)}
                                            className={`${input} text-xs`}
                                        >
                                            <option value="">Seleccionar proyecto…</option>
                                            {projects.map((p) => (
                                                <option key={p.id} value={String(p.id)}>
                                                    {p.code} · {p.name}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            aria-label={`Categoría para ${doc.file_name}`}
                                            value={draft.classification}
                                            onChange={(e) => updateDraft(doc.id, 'classification', e.target.value)}
                                            className={`${input} text-xs`}
                                        >
                                            <option value="">Categoría…</option>
                                            {DOCUMENT_CATEGORIES.map((cat) => (
                                                <option key={cat.value} value={cat.value}>
                                                    {cat.label}
                                                </option>
                                            ))}
                                        </select>

                                        <button
                                            type="button"
                                            disabled={isBusy || !draft.project_id || !draft.classification}
                                            onClick={() => handleClassify(doc)}
                                            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#00A896] px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                                        >
                                            {isBusy ? (
                                                <>
                                                    <Spinner className="h-3.5 w-3.5" label="Clasificando" />
                                                    Clasificando…
                                                </>
                                            ) : (
                                                <>
                                                    <Icon name="check" className="h-4 w-4" />
                                                    Clasificar
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="p-6">
                        <EmptyState
                            icon="checkCircle"
                            title="Bandeja de ingesta al día"
                            description="No hay archivos entrantes de IMAP o HubSpot pendientes de clasificación."
                        />
                    </div>
                )}
            </section>

            {/* SECCIÓN INFERIOR: EXPEDIENTE CLASIFICADO DEL PROYECTO */}
            <section className={`${SURFACE_CARD} overflow-hidden`}>
                <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="text-base font-bold text-[#0B192C]">
                            Expediente Clasificado del Proyecto
                        </h3>
                        <p className="text-xs text-slate-500">
                            {selectedProject
                                ? `${selectedProject.code} · ${selectedProject.name}`
                                : 'Selecciona un proyecto para ver sus documentos'}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            aria-label="Filtrar expediente por categoría"
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            className={`${input} text-xs sm:w-52`}
                        >
                            <option value="todas">
                                Todas las categorías ({projectDocuments.length})
                            </option>
                            {DOCUMENT_CATEGORIES.map((cat) => (
                                <option key={cat.value} value={cat.value}>
                                    {cat.label}
                                </option>
                            ))}
                        </select>

                        {selectedProject && (
                            <button
                                type="button"
                                onClick={openUploadModal}
                                className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#00A896] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] ${focusRing}`}
                            >
                                <Icon name="plus" className="h-4 w-4" />
                                Subir documento manual
                            </button>
                        )}
                    </div>
                </div>

                {filteredClassified.length > 0 ? (
                    <div className={`overflow-x-auto ${SUBTLE_SCROLLBAR}`}>
                        <table className="w-full min-w-full text-left text-sm">
                            <caption className="sr-only">Expediente clasificado del proyecto</caption>
                            <thead>
                                <tr className={thead}>
                                    <th scope="col" className={th}>Archivo</th>
                                    <th scope="col" className={th}>Categoría</th>
                                    <th scope="col" className={th}>Origen</th>
                                    <th scope="col" className={th}>Tamaño / Fecha</th>
                                    <th scope="col" className={`${th} text-right`}>Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredClassified.map((doc) => {
                                    const category = CATEGORY_MAP[doc.classification] || {
                                        label: doc.classification?.replace(/_/g, ' ') || 'General',
                                        tone: 'slate',
                                    };
                                    const source = SOURCE_BADGES[doc.source] || {
                                        label: doc.source || 'Manual',
                                        tone: 'slate',
                                    };
                                    return (
                                        <tr key={doc.id} className={tr}>
                                            <td className={`${td} font-semibold text-[#0B192C]`}>
                                                {doc.file_name}
                                            </td>
                                            <td className={td}>
                                                <Badge tone={category.tone}>{category.label}</Badge>
                                            </td>
                                            <td className={td}>
                                                <Badge tone={source.tone}>{source.label}</Badge>
                                            </td>
                                            <td className={`${td} whitespace-nowrap text-xs text-slate-500`}>
                                                {formatFileSize(doc.file_size_bytes)} ·{' '}
                                                {formatDate(doc.classified_at || doc.created_at)}
                                            </td>
                                            <td className={`${td} text-right whitespace-nowrap`}>
                                                <a
                                                    href={`/api/v1/documents/${doc.id}/download`}
                                                    className={`${secondary} py-1.5 text-xs`}
                                                >
                                                    <Icon name="download" className="h-3.5 w-3.5" />
                                                    Descargar
                                                </a>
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
                            icon="document"
                            title="Sin documentos clasificados"
                            description={
                                projectDocuments.length > 0
                                    ? 'No hay archivos en la categoría seleccionada.'
                                    : 'Clasifica archivos de la bandeja superior o sube un documento manualmente.'
                            }
                        />
                    </div>
                )}
            </section>

            {/* MODAL: SUBIR DOCUMENTO MANUAL */}
            <Dialog
                open={uploadOpen}
                onClose={closeUploadModal}
                closeDisabled={uploadForm.processing}
                size="md"
                title="Subir Documento Manual"
                description={
                    selectedProject
                        ? `Se agregará al expediente de ${selectedProject.code} · ${selectedProject.name}`
                        : ''
                }
            >
                <form onSubmit={handleUpload} className="space-y-4">
                    {Object.keys(uploadForm.errors).length > 0 && (
                        <Alert tone="error">
                            {Object.values(uploadForm.errors).flat().join(' ')}
                        </Alert>
                    )}

                    <Field
                        label="Categoría documental"
                        required
                        error={uploadForm.errors.classification}
                    >
                        <select
                            required
                            className={input}
                            value={uploadForm.data.classification}
                            onChange={(e) => uploadForm.setData('classification', e.target.value)}
                        >
                            {DOCUMENT_CATEGORIES.map((cat) => (
                                <option key={cat.value} value={cat.value}>
                                    {cat.label}
                                </option>
                            ))}
                        </select>
                    </Field>

                    <Field
                        label="Archivo"
                        required
                        error={uploadForm.errors.file}
                        help="Formatos permitidos: PDF, Word, Excel, JPG, PNG o TXT (máximo 20 MB)."
                    >
                        <input
                            ref={fileInputRef}
                            required
                            type="file"
                            accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.txt"
                            onChange={(e) => uploadForm.setData('file', e.target.files?.[0] || null)}
                            className="block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-[#00A896]/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#007f72] hover:file:bg-[#00A896]/20"
                        />
                    </Field>

                    <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                        <button
                            type="button"
                            disabled={uploadForm.processing}
                            onClick={closeUploadModal}
                            className={secondary}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={uploadForm.processing || !uploadForm.data.file}
                            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#00A896] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                        >
                            {uploadForm.processing ? (
                                <>
                                    <Spinner label="Subiendo documento" />
                                    Subiendo…
                                </>
                            ) : (
                                <>
                                    <Icon name="upload" className="h-4 w-4" />
                                    Guardar Documento
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </Dialog>
        </div>
    );
}
