import { useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, Badge, EmptyState, Icon, Section } from '@/Components/UI';
import { button, errorMessage, input, link, secondary } from '@/Support/ui';

const categories = [
    ['tecnico_ingenieria', 'Técnico / Ingeniería'],
    ['operativo_instalaciones', 'Operativo / Instalaciones'],
    ['facturacion_finanzas', 'Facturación / Finanzas'],
    ['contratos_comercial', 'Contratos / Comercial'],
];

export default function DocumentWorkspace({ documents = [], projects = [] }) {
    const { permissions = {} } = usePage().props;
    const [records, setRecords] = useState(documents);
    useEffect(() => setRecords(documents), [documents]);

    const [selected, setSelected] = useState({});
    const [projectIds, setProjectIds] = useState({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    async function classify(document) {
        if (!selected[document.id]) return;
        setBusy(true);
        setError('');
        setNotice('');
        try {
            const { data } = await axios.patch(
                `/api/v1/documents/${document.id}/classify`,
                { classification: selected[document.id], project_id: projectIds[document.id] || document.project_id },
            );
            setRecords((prev) => prev.filter((record) => record.id !== data.data.id));
            setNotice('Documento clasificado e integrado al expediente técnico del proyecto.');
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    return (
        <OperationalLayout
            title="Gestión Documental · Bandeja de Ingesta"
            description="Clasificación de archivos PDF, planos y memorias técnicas extraídos automáticamente por el worker IMAP."
            actions={
                permissions.deliverables && (
                    <Link className={`${button} text-xs`} href="/entregables">
                        <Icon name="upload" className="h-3.5 w-3.5" />
                        Solicitar entregable
                    </Link>
                )
            }
        >
            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}
            {notice && <Alert tone="success" onDismiss={() => setNotice('')}>{notice}</Alert>}

            <div className="grid gap-4 lg:grid-cols-2">
                {records.map((document) => {
                    const sizeKb = (Number(document.file_size_bytes || 0) / 1024).toFixed(0);
                    return (
                        <article
                            key={document.id}
                            className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm transition hover:border-[#00A896]/60 hover:shadow-sm space-y-4 flex flex-col justify-between"
                        >
                            <div className="space-y-2">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-start gap-3 min-w-0">
                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#007f72]">
                                            <Icon name="document" className="h-4 w-4" />
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="text-sm font-bold text-[#0B192C] truncate">
                                                {document.file_name}
                                            </h3>
                                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                                                {document.project ? (
                                                    <span>Proyecto: <strong className="text-slate-800">{document.project.code}</strong> · {document.project.name}</span>
                                                ) : (
                                                    <span className="italic text-slate-400">Sin proyecto vinculado</span>
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                    <Badge tone="amber" icon="clock">
                                        Sin clasificar
                                    </Badge>
                                </div>

                                <div className="flex items-center gap-3 text-xs text-slate-500 pt-1">
                                    <span>Tamaño: {sizeKb} KB</span>
                                    <span>·</span>
                                    <a
                                        href={`/api/v1/documents/${document.id}/download`}
                                        className="inline-flex items-center gap-1 font-semibold text-[#007f72] hover:underline"
                                    >
                                        <Icon name="download" className="h-3 w-3" />
                                        Descargar archivo
                                    </a>
                                </div>
                            </div>

                            {/* Selector de Clasificación y Guardado */}
                            <div className="pt-3 border-t border-slate-100 space-y-3">
                                <select className={input} aria-label="Proyecto destino" value={projectIds[document.id] || document.project_id || ''} onChange={e => setProjectIds({ ...projectIds, [document.id]: e.target.value })}>
                                    <option value="">Selecciona un proyecto</option>
                                    {projects.map(project => <option key={project.id} value={project.id}>{project.code} · {project.name}</option>)}
                                </select>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <select
                                        aria-label={`Clasificación para ${document.file_name}`}
                                        className={`${input} text-xs flex-1`}
                                        value={selected[document.id] || ''}
                                        onChange={(e) =>
                                            setSelected({
                                                ...selected,
                                                [document.id]: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="">Selecciona el tipo de documento…</option>
                                        {categories.map(([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        className={`${button} text-xs shrink-0`}
                                        disabled={busy || !selected[document.id]}
                                        onClick={() => classify(document)}
                                    >
                                        <Icon name="check" className="h-3.5 w-3.5" />
                                        Clasificar
                                    </button>
                                </div>

                                {document.project_id && permissions.onboarding && (
                                    <div className="pt-1">
                                        <Link
                                            className="text-xs font-semibold text-slate-600 hover:text-[#007f72] hover:underline inline-flex items-center gap-1"
                                            href={`/incorporacion?project_id=${document.project_id}`}
                                        >
                                            Ver expediente técnico de la obra
                                            <Icon name="chevronRight" className="h-3 w-3" />
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </article>
                    );
                })}
            </div>

            {!records.length && (
                <EmptyState
                    icon="document"
                    title="Bandeja de ingesta al día"
                    description="No hay documentos pendientes de clasificación. Los nuevos adjuntos recibidos por correo IMAP aparecerán automáticamente aquí."
                />
            )}
        </OperationalLayout>
    );
}
