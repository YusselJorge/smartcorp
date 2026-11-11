import { useEffect, useState } from 'react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import EvidenceList from '@/Components/EvidenceList';
import { Alert, Badge, Dialog, EmptyState, Field, Icon, Section, StatCard, StatusBadge } from '@/Components/UI';
import { button, dangerOutline, errorMessage, input, secondary } from '@/Support/ui';

export default function Auditoria({ reports = [], nodes = [] }) {
    const [records, setRecords] = useState({ reports, nodes });
    useEffect(() => setRecords({ reports, nodes }), [reports, nodes]);

    const [tab, setTab] = useState('reports'); // 'reports' | 'nodes'
    const [statusFilter, setStatusFilter] = useState('');
    const [selected, setSelected] = useState(null);
    const [comments, setComments] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    async function audit(status) {
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.patch(
                `/api/v1/${tab === 'reports' ? 'daily-reports' : 'nodes'}/${selected.id}/audit`,
                { status, auditor_comments: comments },
            );
            setRecords((prev) => ({
                ...prev,
                [tab]: prev[tab].map((record) =>
                    record.id === selected.id
                        ? { ...record, ...data.data }
                        : record,
                ),
            }));
            setNotice(`Registro marcado como "${status.replace(/_/g, ' ')}" correctamente.`);
            setSelected(null);
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    const currentList = records[tab] || [];
    const pendingReportsCount = records.reports.filter((r) => r.status === 'enviado').length;
    const pendingNodesCount = records.nodes.filter((n) => n.status === 'verificado' || n.status === 'en_revision' || n.status === 'pendiente').length;

    const filteredRecords = currentList.filter(
        (record) => !statusFilter || record.status === statusFilter,
    );

    return (
        <OperationalLayout
            title="Auditoría Técnica de Calidad"
            description="Inspección de evidencias fotográficas, validación de avances y dictamen técnico de reportes y nodos."
        >
            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}
            {notice && <Alert tone="success" onDismiss={() => setNotice('')}>{notice}</Alert>}

            {/* Métricas de Auditoría */}
            <div className="grid gap-4 sm:grid-cols-3">
                <StatCard
                    label="Reportes por auditar"
                    value={pendingReportsCount}
                    icon="clipboard"
                    tone={pendingReportsCount > 0 ? 'amber' : 'teal'}
                    helper={pendingReportsCount > 0 ? 'Esperando dictamen técnico' : 'Sin reportes pendientes'}
                />
                <StatCard
                    label="Nodos en revisión"
                    value={pendingNodesCount}
                    icon="node"
                    tone={pendingNodesCount > 0 ? 'violet' : 'teal'}
                    helper="Puntos de cableado registrados"
                />
                <StatCard
                    label="Total registros auditados"
                    value={
                        records.reports.filter((r) => r.status === 'aprobado').length +
                        records.nodes.filter((n) => n.status === 'aprobado').length
                    }
                    icon="shield"
                    tone="teal"
                    helper="Aprobados satisfactoriamente"
                />
            </div>

            {/* Pestañas: Reportes Diarios vs Verificación de Nodos */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200">
                <div className="flex gap-4">
                    <button
                        type="button"
                        onClick={() => {
                            setTab('reports');
                            setSelected(null);
                            setError('');
                        }}
                        className={`flex items-center gap-2 border-b-2 py-3 px-1 text-sm font-semibold transition ${
                            tab === 'reports'
                                ? 'border-[#00A896] text-[#007f72]'
                                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                        }`}
                    >
                        <span>Reportes Diarios de Cuadrilla</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            tab === 'reports' ? 'bg-teal-50 text-[#007f72]' : 'bg-slate-100 text-slate-600'
                        }`}>
                            {records.reports.length}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setTab('nodes');
                            setSelected(null);
                            setError('');
                        }}
                        className={`flex items-center gap-2 border-b-2 py-3 px-1 text-sm font-semibold transition ${
                            tab === 'nodes'
                                ? 'border-[#00A896] text-[#007f72]'
                                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                        }`}
                    >
                        <span>Verificación de Nodos</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            tab === 'nodes' ? 'bg-teal-50 text-[#007f72]' : 'bg-slate-100 text-slate-600'
                        }`}>
                            {records.nodes.length}
                        </span>
                    </button>
                </div>

                {/* Filtro por estado */}
                <div className="flex items-center gap-2 pb-2 sm:pb-0">
                    <label htmlFor="audit-filter-status" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Estado:
                    </label>
                    <select
                        id="audit-filter-status"
                        className={`${input} text-xs py-1.5 w-44`}
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="">Todos los estados</option>
                        {['enviado', 'verificado', 'aprobado', 'con_observaciones', 'rechazado'].map((s) => (
                            <option key={s} value={s}>
                                {s.replace(/_/g, ' ')}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Catálogo de Registros a Auditar */}
            <div className="grid gap-4 md:grid-cols-2">
                {filteredRecords.map((record) => {
                    const isReport = tab === 'reports';
                    const title = isReport
                        ? `Reporte #${record.id} · ${record.report_date ? record.report_date.slice(0, 10) : 'Fecha sin definir'}`
                        : `Nodo ${record.node_label || `#${record.id}`} · ${record.cable_meters || 0} m`;
                    const author = isReport ? record.reporter?.name : record.verifier?.name;

                    return (
                        <article
                            key={record.id}
                            className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm transition hover:border-[#00A896]/60 hover:shadow-sm space-y-3 flex flex-col justify-between"
                        >
                            <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <span className="font-mono text-xs font-bold text-[#007f72] bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                                            {record.project?.code}
                                        </span>
                                        <h3 className="text-sm font-bold text-[#0B192C] mt-1">
                                            {title}
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Obra: {record.project?.name || 'Proyecto'}
                                        </p>
                                    </div>
                                    <StatusBadge status={record.status} />
                                </div>

                                <p className="text-xs text-slate-600 line-clamp-2">
                                    {record.summary_activities || (record.observations ? `Observaciones: ${record.observations}` : 'Sin descripción adicional')}
                                </p>

                                {record.auditor_comments && (
                                    <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 border border-amber-200">
                                        <span className="font-bold">Nota de auditoría:</span> {record.auditor_comments}
                                    </div>
                                )}
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                <span>Por: <strong className="text-slate-800">{author || 'Personal técnico'}</strong></span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelected(record);
                                        setComments(record.auditor_comments || '');
                                        setError('');
                                    }}
                                    className={`${button} text-xs py-1.5 px-3`}
                                >
                                    <Icon name="eye" className="h-3.5 w-3.5" />
                                    Revisar evidencias
                                </button>
                            </div>
                        </article>
                    );
                })}
            </div>

            {!filteredRecords.length && (
                <EmptyState
                    icon="shield"
                    title="No hay registros pendientes"
                    description={statusFilter
                        ? 'No se encontraron registros con el filtro seleccionado.'
                        : 'No hay actividades pendientes de revisión en esta sección.'}
                />
            )}

            {/* MODAL DE REVISIÓN Y DICTAMEN DE EVIDENCIAS (Dialog accesible) */}
            <Dialog
                open={!!selected}
                onClose={() => !busy && setSelected(null)}
                title={selected ? `Auditoría Técnica · ${selected.project?.code}` : ''}
                description={selected ? (tab === 'reports' ? `Reporte Diario de ${selected.reporter?.name || 'Cuadrilla'}` : `Verificación de Nodo ${selected.node_label}`) : ''}
                size="xl"
                closeDisabled={busy}
            >
                {selected && (
                    <div className="space-y-5">
                        {/* Resumen del Trabajo Reportado */}
                        <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase text-slate-500">Resumen de Actividades</span>
                                <StatusBadge status={selected.status} />
                            </div>
                            <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                                {selected.summary_activities || `Nodo ${selected.node_label} · Metros de cable: ${selected.cable_meters} m`}
                            </p>
                            {selected.issues_encountered && (
                                <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-900 border border-rose-200">
                                    <strong className="block mb-0.5">Incidencia reportada en campo:</strong>
                                    {selected.issues_encountered}
                                </div>
                            )}
                        </div>

                        {/* Visor de Evidencias */}
                        <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                                Evidencias Fotográficas y de Video
                            </h4>
                            <EvidenceList
                                evidences={
                                    tab === 'reports'
                                        ? selected.evidences || []
                                        : [
                                              {
                                                  id: selected.id,
                                                  photo_evidence_path: selected.photo_evidence_path,
                                                  caption: `Nodo ${selected.node_label} · ${selected.cable_meters} metros`,
                                              },
                                          ]
                                }
                            />
                        </div>

                        {/* Dictamen y Observaciones del Auditor */}
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                            <Field
                                label="Observaciones técnicas y no conformidades"
                                help="Escribe las notas correctivas que deberá subsanar la cuadrilla si el reporte no es aprobado."
                            >
                                <textarea
                                    className={`${input} min-h-[90px]`}
                                    rows={3}
                                    placeholder="Indica observaciones de normatividad, peinado de cables, etiquetado o autorizaciones…"
                                    value={comments}
                                    onChange={(e) => setComments(e.target.value)}
                                />
                            </Field>

                            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-3">
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setSelected(null)}
                                    className={`${secondary} w-full sm:w-auto text-xs`}
                                >
                                    Cerrar sin guardar
                                </button>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => audit('con_observaciones')}
                                    className={`${dangerOutline} w-full sm:w-auto text-xs`}
                                >
                                    <Icon name="alert" className="h-4 w-4" />
                                    {busy ? 'Guardando…' : 'Solicitar correcciones'}
                                </button>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => audit('aprobado')}
                                    className={`${button} w-full sm:w-auto text-xs`}
                                >
                                    <Icon name="checkCircle" className="h-4 w-4" />
                                    {busy ? 'Aprobando…' : 'Aprobar registro'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </Dialog>
        </OperationalLayout>
    );
}
