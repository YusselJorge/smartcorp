
import { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, Badge, EmptyState, Field, Icon, Section, StatCard, StatusBadge } from '@/Components/UI';
import { button, dangerOutline, errorMessage, input, secondary } from '@/Support/ui';

export default function Almacen({
    requests: initialRequests = [],
    projects = [],
}) {
    const { permissions = {} } = usePage().props;
    const [requests, setRequests] = useState(initialRequests);
    useEffect(() => setRequests(initialRequests), [initialRequests]);

    const [projectId, setProjectId] = useState('');
    const [statusFilter, setStatusFilter] = useState('todos');
    const [showNewForm, setShowNewForm] = useState(false);
    const [items, setItems] = useState([
        { material_name: '', quantity: 1, unit: 'piezas' },
    ]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const changeItem = (index, key, value) =>
        setItems((prev) =>
            prev.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
        );

    async function create(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.post(
                `/api/v1/projects/${projectId}/material-requests`,
                { items },
            );
            setRequests((prev) => [data.data, ...prev]);
            setItems([{ material_name: '', quantity: 1, unit: 'piezas' }]);
            setProjectId('');
            setShowNewForm(false);
            setNotice('Solicitud de materiales enviada al almacén correctamente.');
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    async function resolve(request, newStatus) {
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.patch(
                `/api/v1/material-requests/${request.id}/status`,
                { status: newStatus },
            );
            setRequests((prev) =>
                prev.map((item) => (item.id === request.id ? { ...item, ...data.data } : item)),
            );
            setNotice(`Solicitud #${request.id} marcada como "${newStatus}".`);
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    const pendingCount = requests.filter((r) => ['solicitado', 'autorizado'].includes(r.status)).length;
    const fulfilledCount = requests.filter((r) => r.status === 'surtido').length;
    const rejectedCount = requests.filter((r) => r.status === 'rechazado').length;

    const filteredRequests = requests.filter(
        (r) => statusFilter === 'todos' || r.status === statusFilter,
    );

    return (
        <OperationalLayout
            title="Almacén · Solicitudes de Material"
            description="Recepción, atención y despacho de insumos para proyectos e instalaciones en curso."
            actions={
                permissions.can_request_materials && <button
                    type="button"
                    onClick={() => setShowNewForm(!showNewForm)}
                    className={`${button} text-xs`}
                >
                    <Icon name={showNewForm ? 'x' : 'plus'} className="h-3.5 w-3.5" />
                    {showNewForm ? 'Cerrar formulario' : 'Nueva solicitud'}
                </button>
            }
        >
            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}
            {notice && <Alert tone="success" onDismiss={() => setNotice('')}>{notice}</Alert>}

            {/* Métricas de Solicitudes */}
            <div className="grid gap-4 sm:grid-cols-4">
                <StatCard
                    label="Total solicitudes"
                    value={requests.length}
                    icon="box"
                    tone="navy"
                    helper="Registradas en el sistema"
                />
                <StatCard
                    label="Pendientes por surtir"
                    value={pendingCount}
                    icon="clock"
                    tone={pendingCount > 0 ? 'amber' : 'teal'}
                    helper={pendingCount > 0 ? 'Requieren entrega en almacén' : 'Sin pendientes'}
                />
                <StatCard
                    label="Surtidas en obra"
                    value={fulfilledCount}
                    icon="checkCircle"
                    tone="teal"
                    helper="Materiales entregados"
                />
                <StatCard
                    label="Rechazadas"
                    value={rejectedCount}
                    icon="xCircle"
                    tone={rejectedCount > 0 ? 'rose' : 'slate'}
                    helper="Canceladas o no procedentes"
                />
            </div>

            {/* Formulario para registrar nueva solicitud */}
            {showNewForm && permissions.can_request_materials && (
                <Section
                    title="Registrar Requisición de Materiales"
                    description="Selecciona la obra e ingresa los artículos, cantidades y unidades requeridas."
                >
                    <form onSubmit={create} className="space-y-4">
                        <Field label="Proyecto destinatario" required>
                            <select
                                className={input}
                                required
                                value={projectId}
                                onChange={(e) => setProjectId(e.target.value)}
                            >
                                <option value="">Selecciona la obra que solicita el material</option>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.code} · {p.name}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <div className="space-y-2">
                            <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                                Insumos Solicitados
                            </label>
                            {items.map((item, index) => (
                                <div
                                    key={index}
                                    className="flex flex-col sm:flex-row gap-2 items-center rounded-lg border border-slate-200 bg-slate-50/50 p-2"
                                >
                                    <div className="flex-1 w-full sm:w-auto">
                                        <input
                                            aria-label={`Nombre de material ${index + 1}`}
                                            placeholder="Descripción del material (ej. Bobina UTP Cat6)"
                                            required
                                            className={`${input} text-xs`}
                                            value={item.material_name}
                                            onChange={(e) => changeItem(index, 'material_name', e.target.value)}
                                        />
                                    </div>
                                    <div className="w-full sm:w-28">
                                        <input
                                            aria-label={`Cantidad ${index + 1}`}
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            required
                                            placeholder="Cant."
                                            className={`${input} text-xs`}
                                            value={item.quantity}
                                            onChange={(e) => changeItem(index, 'quantity', e.target.value)}
                                        />
                                    </div>
                                    <div className="w-full sm:w-32">
                                        <input
                                            aria-label={`Unidad ${index + 1}`}
                                            placeholder="Unidad (m, pza, caja)"
                                            required
                                            className={`${input} text-xs`}
                                            value={item.unit}
                                            onChange={(e) => changeItem(index, 'unit', e.target.value)}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        disabled={items.length === 1}
                                        aria-label={`Quitar fila ${index + 1}`}
                                        onClick={() => setItems(items.filter((_, i) => i !== index))}
                                        className="rounded-lg p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                                    >
                                        <Icon name="trash" className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() =>
                                    setItems([
                                        ...items,
                                        { material_name: '', quantity: 1, unit: 'piezas' },
                                    ])
                                }
                                className={`${secondary} text-xs`}
                            >
                                <Icon name="plus" className="h-3.5 w-3.5" />
                                Agregar otro material
                            </button>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowNewForm(false)}
                                    className={`${secondary} text-xs`}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={busy || !projects.length}
                                    className={`${button} text-xs`}
                                >
                                    {busy ? 'Enviando…' : 'Enviar solicitud'}
                                </button>
                            </div>
                        </div>
                    </form>
                </Section>
            )}

            {/* Barra de Filtro de Estado */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Filtrar estado:</span>
                    <div className="flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
                        {[
                            { key: 'todos', label: 'Todas' },
                            { key: 'solicitado', label: 'Solicitados' },
                            { key: 'autorizado', label: 'Autorizados' },
                            { key: 'surtido', label: 'Surtidas' },
                            { key: 'rechazado', label: 'Rechazadas' },
                        ].map((s) => (
                            <button
                                key={s.key}
                                type="button"
                                onClick={() => setStatusFilter(s.key)}
                                aria-pressed={statusFilter === s.key}
                                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                                    statusFilter === s.key ? 'bg-slate-100 text-[#0B192C]' : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                </div>
                <p className="text-xs text-slate-500 font-medium">
                    Mostrando {filteredRequests.length} solicitudes
                </p>
            </div>

            {/* Lista de Solicitudes */}
            <div className="grid gap-4 lg:grid-cols-2">
                {filteredRequests.map((request) => {
                    const isPending = ['solicitado', 'autorizado'].includes(request.status);
                    return (
                        <article
                            key={request.id}
                            className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm transition hover:border-[#00A896]/60 hover:shadow-sm space-y-3.5"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#007f72] bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                                            #{request.id}
                                        </span>
                                        <h3 className="text-sm font-bold text-[#0B192C]">
                                            {request.project?.code} · {request.project?.name}
                                        </h3>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Fecha de solicitud: {request.created_at ? request.created_at.slice(0, 10) : 'No disponible'}
                                    </p>
                                </div>
                                <StatusBadge status={request.status} />
                            </div>

                            {/* Desglose de Materiales */}
                            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-1.5">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Insumos solicitados
                                </p>
                                <ul className="divide-y divide-slate-200/60 text-xs">
                                    {request.material_request_items?.map((item) => (
                                        <li key={item.id} className="flex justify-between items-center py-1.5">
                                            <span className="font-medium text-slate-800">{item.material_name}</span>
                                            <span className="font-bold text-[#0B192C] tabular-nums">
                                                {item.quantity} {item.unit}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {/* Acciones para personal de almacén con permiso */}
                            {permissions.warehouse_review && isPending && (
                                <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => resolve(request, 'rechazado')}
                                        className={`${dangerOutline} text-xs py-1.5 px-3`}
                                    >
                                        <Icon name="xCircle" className="h-3.5 w-3.5" />
                                        Rechazar
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => resolve(request, 'surtido')}
                                        className={`${button} text-xs py-1.5 px-3`}
                                    >
                                        <Icon name="checkCircle" className="h-3.5 w-3.5" />
                                        Surtir material
                                    </button>
                                </div>
                            )}
                        </article>
                    );
                })}
            </div>

            {!filteredRequests.length && (
                <EmptyState
                    icon="box"
                    title="No hay solicitudes de material"
                    description={statusFilter !== 'todos'
                        ? 'No se encontraron solicitudes con el filtro de estado seleccionado.'
                        : 'No se han generado solicitudes de materiales para las obras.'}
                />
            )}
        </OperationalLayout>
    );
}
