import { useEffect, useState } from 'react';
import { Link, useForm, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import {
    Alert,
    Badge,
    Dialog,
    EmptyState,
    Field,
    Icon,
    Section,
    Spinner,
    StatCard,
    StatusBadge,
    TableWrap,
} from '@/Components/UI';
import { dark, focusRing, ghost, input, link, secondary, td, th, thead, tr } from '@/Support/ui';

const subtleScrollbar =
    '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full';

const EXECUTING_AREAS = ['Proyectos', 'Ingeniería', 'Soporte'];
const PROJECT_CATEGORIES = ['Experto', 'Estándar', 'Crítico'];
const CLIENT_CATEGORIES = ['1', '2', '3'];

function optionsWithCurrent(base, current) {
    if (!current || base.includes(String(current))) return base;
    return [String(current), ...base];
}

export default function Dashboard({
    projects = [],
    stats = {},
    encargados = [],
    auditores = [],
    can_assign_triad = false,
}) {
    const pageProps = usePage().props;
    const permissions = pageProps.permissions || {};
    const flash = pageProps.flash || {};
    const canAssignTriad = Boolean(can_assign_triad || permissions.can_assign_triad);

    const [flashSuccess, setFlashSuccess] = useState(flash?.success || '');
    const [flashError, setFlashError] = useState(flash?.error || '');

    useEffect(() => {
        setFlashSuccess(flash?.success || '');
        setFlashError(flash?.error || '');
    }, [flash]);

    // Estado del Modal de Asignación de Tríada
    const [triadProject, setTriadProject] = useState(null);
    const triadForm = useForm({
        encargado_id: '',
        auditor_id: '',
        executing_area: 'Proyectos',
        project_category: 'Experto',
        client_category: '2',
        sap_code: '',
    });

    const openTriadModal = (project) => {
        triadForm.clearErrors();
        const activeAssignments = (project.assignments || []).filter((a) => a.is_active !== false);
        const currentEncargado =
            activeAssignments.find((a) => a.project_role === 'encargado_proyecto')?.user_id ?? '';
        const currentAuditor =
            activeAssignments.find((a) => a.project_role === 'auditor_proyecto')?.user_id ?? '';

        triadForm.setData({
            encargado_id: currentEncargado ? String(currentEncargado) : '',
            auditor_id: currentAuditor ? String(currentAuditor) : '',
            executing_area: project.executing_area || 'Proyectos',
            project_category: project.project_category || 'Experto',
            client_category: project.client_category ? String(project.client_category) : '2',
            sap_code: project.sap_code || '',
        });
        setTriadProject(project);
    };

    const closeTriadModal = () => {
        if (triadForm.processing) return;
        triadForm.clearErrors();
        setTriadProject(null);
    };

    const submitTriad = (event) => {
        event.preventDefault();
        if (!triadProject || triadForm.processing) return;

        triadForm.transform((data) => ({
            encargado_id: data.encargado_id ? Number(data.encargado_id) : '',
            auditor_id: data.auditor_id ? Number(data.auditor_id) : '',
            executing_area: data.executing_area,
            project_category: data.project_category,
            client_category: data.client_category,
            ...(triadProject.sap_code
                ? { sap_code: triadProject.sap_code }
                : { sap_code: data.sap_code?.trim() || null }),
        }));

        triadForm.post(`/dashboard/proyectos/${triadProject.id}/asignar-triada`, {
            preserveScroll: true,
            onSuccess: () => {
                setTriadProject(null);
                triadForm.reset();
            },
        });
    };

    const quickLinks = [
        { label: 'Proyectos', href: '/proyectos', permission: 'projects', icon: 'folder', desc: 'Catálogo de obras y avances' },
        { label: 'Equipo operativo', href: '/equipo', permission: 'team', icon: 'users', desc: 'Cuadrillas y asignaciones' },
        { label: 'Expediente técnico', href: '/incorporacion', permission: 'onboarding', icon: 'document', desc: 'Incorporación de cuadrillas' },
        { label: 'Almacén', href: '/almacen', permission: 'warehouse', icon: 'box', desc: 'Solicitudes de materiales' },
        { label: 'Nodos de red', href: '/verificacion-nodos', permission: 'field', icon: 'node', desc: 'Levantamiento de campo' },
        { label: 'Reporte diario', href: '/reporte-diario', permission: 'field', icon: 'clipboard', desc: 'Avance diario de cuadrillas' },
        { label: 'Auditoría', href: '/auditoria', permission: 'audit', icon: 'shield', desc: 'Revisión técnica de calidad' },
        { label: 'Cierre de proyecto', href: '/cierre-proyecto', permission: 'close', icon: 'flag', desc: 'Actas de entrega y conformidad' },
    ].filter((item) => permissions[item.permission]);

    const triadErrors = Object.values(triadForm.errors || {}).flat().filter(Boolean);

    return (
        <OperationalLayout
            title="Dirección de Operaciones · Panel global"
            eyebrow="Dirección de Operaciones"
            description="Supervisión de proyectos, cuadrillas y actividad operativa en un solo lugar."
            actions={
                permissions.projects && (
                    <Link href="/proyectos" className={dark}>
                        <Icon name="folder" className="h-4 w-4" /> Ver todos los proyectos
                    </Link>
                )
            }
        >
            <div className="dashboard-content space-y-8">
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

                {/* Indicadores clave */}
                <div className="dashboard-metrics grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        label="Proyectos registrados"
                        value={stats.projects}
                        icon="folder"
                        tone="violet"
                        helper="Total de proyectos"
                    />
                    <StatCard
                        label="Cuadrillas registradas"
                        value={stats.crews}
                        icon="users"
                        tone="navy"
                        helper="Cuadrillas en el sistema"
                    />
                    <StatCard
                        label="Reportes por auditar"
                        value={stats.reports}
                        icon="shield"
                        tone={stats.reports > 0 ? 'amber' : 'teal'}
                        helper={stats.reports > 0 ? 'Requieren revisión técnica' : 'Todo al día'}
                    />
                    <StatCard
                        label="Solicitudes de material"
                        value={stats.materials}
                        icon="box"
                        tone={stats.materials > 0 ? 'violet' : 'teal'}
                        helper="En espera de atención en almacén"
                    />
                </div>

                {/* Tabla de proyectos recientes */}
                <Section
                    flush
                    title="Proyectos recientes"
                    description="Últimas obras registradas y su personal técnico responsable."
                    actions={
                        permissions.projects && (
                            <Link href="/proyectos" className={`${ghost} text-xs`}>
                                Ver catálogo completo
                                <Icon name="chevronRight" className="h-4 w-4" />
                            </Link>
                        )
                    }
                >
                    {projects.length > 0 ? (
                        <>
                            {/* Tabla para pantallas medianas y grandes */}
                            <div className="hidden sm:block">
                                <TableWrap caption="Listado de proyectos recientes">
                                    <thead>
                                        <tr className={thead}>
                                            <th scope="col" className={th}>Código y Proyecto</th>
                                            <th scope="col" className={th}>Cliente</th>
                                            <th scope="col" className={th}>Estado</th>
                                            <th scope="col" className={th}>Cuadrillas asignadas</th>
                                            <th scope="col" className={`${th} text-right`}>Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {projects.map((project) => {
                                            const targetHref = permissions.onboarding
                                                ? `/incorporacion?project_id=${project.id}`
                                                : '/proyectos';
                                            return (
                                                <tr key={project.id} className={tr}>
                                                    <td className={td}>
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <Link href={targetHref} className={`font-semibold ${link}`}>
                                                                {project.code}
                                                            </Link>
                                                            {project.sap_code && (
                                                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                                                                    SAP {project.sap_code}
                                                                </span>
                                                            )}
                                                            {project.is_locked && (
                                                                <Badge tone="slate">Cerrada</Badge>
                                                            )}
                                                        </div>
                                                        <p className="mt-0.5 font-medium text-slate-900">{project.name}</p>
                                                    </td>
                                                    <td className={`${td} font-medium`}>{project.client_name || '—'}</td>
                                                    <td className={td}>
                                                        <StatusBadge status={project.status?.name} />
                                                    </td>
                                                    <td className={`${td} text-xs text-slate-600`}>
                                                        {project.crews?.length ? (
                                                            <div className="space-y-0.5">
                                                                {project.crews.map((c) => (
                                                                    <p key={c.id} className="font-medium text-slate-800">
                                                                        {c.name}
                                                                        {c.leader && (
                                                                            <span className="font-normal text-slate-500"> · {c.leader.name}</span>
                                                                        )}
                                                                    </p>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <span className="italic text-slate-400">Sin cuadrilla asignada</span>
                                                        )}
                                                    </td>
                                                    <td className={`${td} text-right whitespace-nowrap`}>
                                                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                                            {canAssignTriad && (
                                                                <button
                                                                    type="button"
                                                                    disabled={Boolean(project.is_locked)}
                                                                    onClick={() => openTriadModal(project)}
                                                                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-45 ${focusRing}`}
                                                                >
                                                                    <Icon name="users" className="h-3.5 w-3.5" />
                                                                    Asignar Tríada
                                                                </button>
                                                            )}
                                                            <Link
                                                                href={targetHref}
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#007f72] hover:underline"
                                                            >
                                                                Abrir expediente
                                                                <Icon name="chevronRight" className="h-3.5 w-3.5" />
                                                            </Link>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </TableWrap>
                            </div>

                            {/* Tarjetas apiladas para móvil */}
                            <div className="divide-y divide-slate-100 sm:hidden">
                                {projects.map((project) => {
                                    const targetHref = permissions.onboarding
                                        ? `/incorporacion?project_id=${project.id}`
                                        : '/proyectos';
                                    return (
                                        <div key={project.id} className="space-y-2 p-4">
                                            <div className="flex items-start justify-between gap-2">
                                                <Link href={targetHref} className={`font-bold ${link}`}>
                                                    {project.code}
                                                </Link>
                                                <StatusBadge status={project.status?.name} />
                                            </div>
                                            <p className="text-sm font-medium text-slate-900">{project.name}</p>
                                            <p className="text-xs text-slate-500">
                                                Cliente: <span className="font-semibold text-slate-700">{project.client_name}</span>
                                            </p>
                                            {project.crews?.length > 0 && (
                                                <p className="text-xs text-slate-600">
                                                    Cuadrilla: {project.crews.map((c) => c.name).join(', ')}
                                                </p>
                                            )}
                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                                <Link
                                                    href={targetHref}
                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#007f72]"
                                                >
                                                    Ver expediente <Icon name="chevronRight" className="h-3 w-3" />
                                                </Link>
                                                {canAssignTriad && (
                                                    <button
                                                        type="button"
                                                        disabled={Boolean(project.is_locked)}
                                                        onClick={() => openTriadModal(project)}
                                                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:opacity-45 ${focusRing}`}
                                                    >
                                                        Asignar Tríada
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    ) : (
                        <div className="p-6">
                            <EmptyState
                                icon="folder"
                                title="No hay proyectos registrados"
                                description="Los nuevos proyectos creados o sincronizados desde SAP y HubSpot aparecerán aquí."
                            />
                        </div>
                    )}
                </Section>

                {/* Accesos rápidos según permisos */}
                {quickLinks.length > 0 && (
                    <Section title="Accesos operativos directos" description="Módulos frecuentes asignados a tu rol de usuario.">
                        <div className="dashboard-quick-links grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {quickLinks.map((item) => (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className="group flex items-start gap-3 rounded-xl border border-slate-300/70 bg-[#f3f7f7] p-3.5 shadow-sm transition hover:border-[#00A896] hover:shadow-sm"
                                >
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#007f72] transition group-hover:bg-[#00A896] group-hover:text-white">
                                        <Icon name={item.icon} />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-[#0B192C] group-hover:text-[#007f72]">
                                            {item.label}
                                        </p>
                                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{item.desc}</p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </Section>
                )}
            </div>

            {/* MODAL: ASIGNAR TRÍADA OPERATIVA */}
            <Dialog
                open={Boolean(triadProject)}
                onClose={closeTriadModal}
                closeDisabled={triadForm.processing}
                size="lg"
                title={triadProject ? `Asignar Tríada · ${triadProject.code}` : ''}
                description={
                    triadProject
                        ? `${triadProject.name} · ${triadProject.client_name || 'Sin cliente'}`
                        : ''
                }
            >
                {triadProject && (
                    <form
                        onSubmit={submitTriad}
                        className={`max-h-[70vh] space-y-5 overflow-y-auto pr-1 ${subtleScrollbar}`}
                    >
                        {/* Identificadores SAP / HubSpot */}
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                            <span className="font-mono font-bold text-[#0B192C]">
                                Código: {triadProject.code}
                            </span>
                            <span className="text-slate-300">|</span>
                            <span className="font-mono text-slate-600">
                                SAP: <strong>{triadProject.sap_code || triadProject.sap_id || 'Pendiente'}</strong>
                            </span>
                            {triadProject.hubspot_id && (
                                <>
                                    <span className="text-slate-300">|</span>
                                    <span className="font-mono text-slate-600">
                                        HubSpot: <strong>{triadProject.hubspot_id}</strong>
                                    </span>
                                </>
                            )}
                        </div>

                        {triadErrors.length > 0 && (
                            <Alert tone="error">{triadErrors.join(' ')}</Alert>
                        )}

                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                                label="Encargado de Proyecto"
                                required
                                error={triadForm.errors.encargado_id}
                            >
                                <select
                                    required
                                    disabled={triadForm.processing}
                                    className={input}
                                    value={triadForm.data.encargado_id}
                                    onChange={(e) => triadForm.setData('encargado_id', e.target.value)}
                                >
                                    <option value="">Seleccionar encargado…</option>
                                    {encargados.map((u) => (
                                        <option key={u.id} value={String(u.id)}>
                                            {u.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>

                            <Field
                                label="Auditor del Proyecto"
                                required
                                error={triadForm.errors.auditor_id}
                            >
                                <select
                                    required
                                    disabled={triadForm.processing}
                                    className={input}
                                    value={triadForm.data.auditor_id}
                                    onChange={(e) => triadForm.setData('auditor_id', e.target.value)}
                                >
                                    <option value="">Seleccionar auditor…</option>
                                    {auditores.map((u) => (
                                        <option key={u.id} value={String(u.id)}>
                                            {u.name}
                                        </option>
                                    ))}
                                </select>
                            </Field>

                            <Field
                                label="Área Ejecutora"
                                required
                                error={triadForm.errors.executing_area}
                            >
                                <select
                                    required
                                    disabled={triadForm.processing}
                                    className={input}
                                    value={triadForm.data.executing_area}
                                    onChange={(e) => triadForm.setData('executing_area', e.target.value)}
                                >
                                    {optionsWithCurrent(EXECUTING_AREAS, triadForm.data.executing_area).map(
                                        (area) => (
                                            <option key={area} value={area}>
                                                {area}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </Field>

                            <Field
                                label="Categoría de Proyecto"
                                required
                                error={triadForm.errors.project_category}
                            >
                                <select
                                    required
                                    disabled={triadForm.processing}
                                    className={input}
                                    value={triadForm.data.project_category}
                                    onChange={(e) => triadForm.setData('project_category', e.target.value)}
                                >
                                    {optionsWithCurrent(
                                        PROJECT_CATEGORIES,
                                        triadForm.data.project_category,
                                    ).map((cat) => (
                                        <option key={cat} value={cat}>
                                            {cat}
                                        </option>
                                    ))}
                                </select>
                            </Field>

                            <Field
                                label="Categoría de Cliente"
                                required
                                error={triadForm.errors.client_category}
                            >
                                <select
                                    required
                                    disabled={triadForm.processing}
                                    className={input}
                                    value={triadForm.data.client_category}
                                    onChange={(e) => triadForm.setData('client_category', e.target.value)}
                                >
                                    {optionsWithCurrent(
                                        CLIENT_CATEGORIES,
                                        triadForm.data.client_category,
                                    ).map((cat) => (
                                        <option key={cat} value={cat}>
                                            Categoría {cat}
                                        </option>
                                    ))}
                                </select>
                            </Field>

                            <Field
                                label="Folio SAP"
                                error={triadForm.errors.sap_code}
                                help={
                                    triadProject.sap_code
                                        ? 'El folio SAP ya está vinculado y no puede modificarse.'
                                        : 'Al registrar el folio SAP, la obra avanzará automáticamente a En curso (05).'
                                }
                            >
                                <input
                                    maxLength={100}
                                    placeholder="Ej. SAP-2026-0045"
                                    readOnly={Boolean(triadProject.sap_code)}
                                    disabled={triadForm.processing || Boolean(triadProject.sap_code)}
                                    className={input}
                                    value={triadForm.data.sap_code}
                                    onChange={(e) => triadForm.setData('sap_code', e.target.value)}
                                />
                            </Field>
                        </div>

                        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                disabled={triadForm.processing}
                                onClick={closeTriadModal}
                                className={secondary}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={triadForm.processing}
                                className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#00A896] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#008f80] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                            >
                                {triadForm.processing ? (
                                    <>
                                        <Spinner label="Guardando tríada" />
                                        Guardando…
                                    </>
                                ) : (
                                    <>
                                        <Icon name="checkCircle" className="h-4 w-4" />
                                        Guardar Tríada
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </Dialog>
        </OperationalLayout>
    );
}
