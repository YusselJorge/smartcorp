import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import EvidenceList from '@/Components/EvidenceList';
import { Alert, Badge, EmptyState, Field, Icon, Section, StatusBadge } from '@/Components/UI';
import { button, errorMessage, input, secondary } from '@/Support/ui';

export default function NodeVerification({ project, initialNodes = [] }) {
    const [nodes, setNodes] = useState(initialNodes);
    const [label, setLabel] = useState('');
    const [meters, setMeters] = useState('');
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const fileInput = useRef(null);

    useEffect(() => setNodes(initialNodes), [initialNodes]);

    useEffect(() => {
        if (!file) {
            setPreview('');
            return;
        }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    async function submit(event) {
        event.preventDefault();
        setError('');
        setNotice('');
        if (!file) {
            setError('Adjunta una fotografía o video como evidencia del nodo.');
            return;
        }
        if (file.size > 75 * 1024 * 1024) {
            setError('El archivo de evidencia debe pesar como máximo 75 MB.');
            return;
        }
        setBusy(true);
        const data = new FormData();
        data.append('node_label', label);
        data.append('cable_meters', meters);
        data.append('evidence', file);

        try {
            const response = await axios.post(
                `/api/v1/projects/${project.id}/nodes`,
                data,
            );
            setNodes((prev) => [response.data.data, ...prev]);
            setLabel('');
            setMeters('');
            setFile(null);
            if (fileInput.current) fileInput.current.value = '';
            setNotice('Nodo verificado y registrado exitosamente en el sistema.');
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    if (!project) {
        return (
            <EmptyState
                icon="folder"
                title="Sin proyecto seleccionado"
                description="Selecciona un proyecto activo para registrar y verificar nodos de red."
            />
        );
    }

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}
            {notice && <Alert tone="success" onDismiss={() => setNotice('')}>{notice}</Alert>}

            {/* Formulario de Levantamiento de Nodo (Mobile-friendly) */}
            <Section
                title="Registrar Nuevo Nodo de Red"
                description={`Levantamiento de cableado para ${project.code} · ${project.name}`}
            >
                <form onSubmit={submit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Identificador / Etiqueta del nodo" required help="Ej. Rack A - Jack 04 o Nodo CCTV-08">
                            <input
                                required
                                maxLength={255}
                                placeholder="Ej. Nodo CCTV-01"
                                className={`${input} min-h-[44px]`}
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                            />
                        </Field>

                        <Field label="Metros de cable tendido" required help="Metraje lineal de cable utilizado">
                            <input
                                required
                                min="0"
                                step="0.01"
                                type="number"
                                placeholder="Ej. 35.5"
                                className={`${input} min-h-[44px]`}
                                value={meters}
                                onChange={(e) => setMeters(e.target.value)}
                            />
                        </Field>
                    </div>

                    <Field
                        id="node-file-input"
                        label="Evidencia fotográfica o video"
                        required
                        help="Formatos JPG, PNG o video MP4/MOV hasta 75 MB y menor a 5 minutos"
                    >
                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center">
                            <input
                                required
                                ref={fileInput}
                                id="node-file-input"
                                type="file"
                                accept=".jpg,.jpeg,.png,.mp4,.mov,.avi"
                                className="sr-only"
                                onChange={(e) => setFile(e.target.files?.[0] || null)}
                            />
                            <label
                                htmlFor="node-file-input"
                                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs border border-slate-200 hover:border-[#00A896] hover:text-[#007f72]"
                            >
                                <Icon name="camera" className="h-4 w-4 text-[#00A896]" />
                                {file ? 'Cambiar archivo seleccionado' : 'Tomar fotografía o seleccionar archivo'}
                            </label>

                            {file && (
                                <p className="mt-2 text-xs font-medium text-slate-700">
                                    Archivo: <strong className="text-[#0B192C]">{file.name}</strong> ({(file.size / (1024 * 1024)).toFixed(1)} MB)
                                </p>
                            )}
                        </div>
                    </Field>

                    {/* Vista Previa de la Evidencia */}
                    {preview && (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                            {file?.type?.startsWith('video') ? (
                                <video
                                    className="max-h-64 w-full"
                                    src={preview}
                                    controls
                                />
                            ) : (
                                <img
                                    className="max-h-64 w-full object-contain"
                                    src={preview}
                                    alt="Vista previa de evidencia"
                                />
                            )}
                        </div>
                    )}

                    <div className="pt-2 flex justify-end">
                        <button
                            type="submit"
                            disabled={busy}
                            className={`${button} min-h-[44px] w-full sm:w-auto px-6 !bg-[#6D28D9] !text-white hover:!bg-[#5b21b6]`}
                        >
                            <Icon name="checkCircle" className="h-4 w-4" />
                            {busy ? 'Subiendo evidencia…' : 'Guardar verificación de nodo'}
                        </button>
                    </div>
                </form>
            </Section>

            {/* Listado de Nodos Registrados */}
            <Section
                title={`Nodos Registrados (${nodes.length})`}
                description="Historial de puntos de red y cableado documentados en esta obra."
            >
                {nodes.length > 0 ? (
                    <div className="space-y-4">
                        {nodes.map((node) => (
                            <article
                                key={node.id}
                                className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-4 shadow-sm space-y-3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-[#007f72] font-bold text-xs">
                                            <Icon name="node" className="h-4 w-4" />
                                        </span>
                                        <h3 className="text-sm font-bold text-[#0B192C]">
                                            {node.node_label} · <span className="text-[#007f72]">{node.cable_meters} m</span>
                                        </h3>
                                    </div>
                                    <StatusBadge status={node.status} />
                                </div>

                                <p className="text-xs text-slate-500">
                                    Verificado por: <strong>{node.verifier?.name || 'Técnico de cuadrilla'}</strong>
                                    {node.verified_at && ` · ${node.verified_at.slice(0, 10)}`}
                                </p>

                                {node.auditor_comments && (
                                    <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 border border-amber-200">
                                        <span className="font-bold">Observación de auditoría:</span> {node.auditor_comments}
                                    </div>
                                )}

                                {node.photo_evidence_path && (
                                    <div className="pt-2">
                                        <EvidenceList evidences={[node]} />
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        icon="node"
                        title="Sin nodos verificados"
                        description="Registra el primer nodo de cableado completando el formulario superior."
                    />
                )}
            </Section>
        </div>
    );
}

NodeVerification.layout = (page) => (
    <OperationalLayout title="Nodos de Red · Instaladores">{page}</OperationalLayout>
);
