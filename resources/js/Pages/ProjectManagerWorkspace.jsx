import { useEffect, useMemo, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, EmptyState, Icon, Spinner, StatusBadge } from '@/Components/UI';
import { focusRing, input } from '@/Support/ui';
import DocumentInboxTab from '@/Components/EncargadoWorkspace/DocumentInboxTab';
import PendingDocumentsTab from '@/Components/EncargadoWorkspace/PendingDocumentsTab';
import KanbanMasterTab from '@/Components/EncargadoWorkspace/KanbanMasterTab';
import {
    SUBTLE_SCROLLBAR,
    SURFACE_CARD,
    getDueDateState,
    safeRoute,
} from '@/Components/EncargadoWorkspace/constants';

function KpiCard({ label, value, helper, icon, tone = 'teal' }) {
    const tones = {
        teal: 'bg-[#00A896]/10 text-[#00A896]',
        amber: 'bg-amber-100 text-amber-700',
        rose: 'bg-rose-100 text-rose-700',
        violet: 'bg-[#6D28D9]/10 text-[#6D28D9]',
        navy: 'bg-[#0B192C]/10 text-[#0B192C]',
    };

    return (
        <div className={`${SURFACE_CARD} flex flex-col justify-between p-5 transition-shadow hover:shadow-md`}>
            <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {label}
                </p>
                <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone] || tones.teal}`}
                >
                    <Icon name={icon} className="h-5 w-5" />
                </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold tabular-nums text-[#0B192C]">
                {value ?? 0}
            </p>
            {helper && <p className="mt-2 truncate text-xs text-slate-500">{helper}</p>}
        </div>
    );
}

export default function ProjectManagerWorkspace({
    projects = [],
    selectedProject = null,
    unclassifiedDocuments = [],
    projectDocuments = [],
    pendingDocuments = [],
    tasks = [],
    assignableUsers = [],
}) {
    const { flash = {} } = usePage().props;
    const [flashSuccess, setFlashSuccess] = useState(flash?.success || '');
    const [flashError, setFlashError] = useState(flash?.error || '');

    useEffect(() => {
        setFlashSuccess(flash?.success || '');
        setFlashError(flash?.error || '');
    }, [flash]);

    const [activeTab, setActiveTab] = useState('documents'); // 'documents' | 'pending' | 'kanban'
    const [requestingAudit, setRequestingAudit] = useState(false);
    const [auditError, setAuditError] = useState('');

    // KPIs reales
    const kpis = useMemo(() => {
        const overdueOrDueSoon = pendingDocuments.filter((doc) => {
            const { isOverdue, isDueSoon } = getDueDateState(doc.due_date, doc.status);
            return isOverdue || isDueSoon;
        }).length;

        const overdueCount = pendingDocuments.filter(
            (doc) => getDueDateState(doc.due_date, doc.status).isOverdue,
        ).length;

        const inProgressTasks = tasks.filter((t) => t.status === 'en_progreso').length;
        const completedTasks = tasks.filter((t) => t.status === 'terminado').length;
        const progress =
            selectedProject?.progress_percentage !== null &&
            selectedProject?.progress_percentage !== undefined
                ? Number(selectedProject.progress_percentage)
                : 0;

        return {
            unclassified: unclassifiedDocuments.length,
            overdueOrDueSoon,
            overdueCount,
            inProgressTasks,
            completedTasks,
            progress,
        };
    }, [unclassifiedDocuments, pendingDocuments, tasks, selectedProject]);

    const handleProjectChange = (projectId) => {
        if (!projectId) return;
        router.get(
            '/workspace/encargado',
            { project_id: projectId },
            { preserveScroll: true },
        );
    };

    const handleRequestAudit = () => {
        if (!selectedProject || requestingAudit) return;
        setAuditError('');

        const targetUrl = safeRoute(
            'workspace.projects.request_audit',
            selectedProject.id,
            `/workspace/proyectos/${selectedProject.id}/solicitar-auditoria`,
        );

        router.patch(
            targetUrl,
            {},
            {
                preserveScroll: true,
                onStart: () => setRequestingAudit(true),
                onError: (errors) => {
                    const messages = Object.values(errors || {}).flat().filter(Boolean);
                    setAuditError(
                        messages.length
                            ? messages.join(' ')
                            : 'No se pudo solicitar auditoría para esta obra.',
                    );
                },
                onFinish: () => setRequestingAudit(false),
            },
        );
    };

    const tabs = [
        {
            id: 'documents',
            label: 'Bandeja Documental (IMAP / HubSpot)',
            count: unclassifiedDocuments.length,
        },
        {
            id: 'pending',
            label: 'Documentos Pendientes',
            count: pendingDocuments.filter((d) => d.status === 'pendiente').length,
        },
        {
            id: 'kanban',
            label: 'Tablero Kanban Maestro',
            count: tasks.filter((t) => t.status !== 'terminado').length,
        },
    ];

    const isAlreadyInAudit = selectedProject?.status?.code === '09';

    return (
        <OperationalLayout
            title="Workspace del Encargado de Proyecto"
            breadcrumbParent="Gestión"
            breadcrumbTitle="Workspace del Encargado"
            eyebrow="UI 2.2 · COORDINACIÓN DE ADMIN"
            description="Clasificación documental IMAP/HubSpot, control de entregables pendientes y tablero Kanban maestro por obra."
            shellClassName="bg-[#F8FAFC]"
            actions={
                selectedProject && (
                    <button
                        type="button"
                        disabled={requestingAudit || isAlreadyInAudit}
                        onClick={handleRequestAudit}
                        className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5b21b6] disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
                    >
                        {requestingAudit ? (
                            <>
                                <Spinner label="Solicitando auditoría" />
                                Solicitando auditoría…
                            </>
                        ) : (
                            <>
                                <Icon name="shield" className="h-4 w-4" />
                                {isAlreadyInAudit ? 'En Revisión / Auditoría' : 'Solicitar Auditoría'}
                            </>
                        )}
                    </button>
                )
            }
        >
            {/* Mensajes flash reales */}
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
            {auditError && (
                <Alert tone="error" onDismiss={() => setAuditError('')}>
                    {auditError}
                </Alert>
            )}

            {/* Selector desplegable de Proyecto Activo */}
            <section className={`${SURFACE_CARD} p-4 sm:p-5`}>
                <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div className="flex-1 max-w-2xl">
                        <label
                            htmlFor="encargado-active-project"
                            className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500"
                        >
                            <Icon name="folder" className="h-4 w-4 text-[#00A896]" />
                            Proyecto Activo
                        </label>
                        <select
                            id="encargado-active-project"
                            value={selectedProject?.id || ''}
                            disabled={!projects.length}
                            onChange={(e) => handleProjectChange(e.target.value)}
                            className={`${input} min-h-[44px] font-medium`}
                        >
                            {!projects.length && (
                                <option value="">No tienes proyectos asignados actualmente</option>
                            )}
                            {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.code} · {p.name} ({p.client_name})
                                </option>
                            ))}
                        </select>
                    </div>

                    {selectedProject && (
                        <div className="flex flex-wrap items-center gap-3">
                            <StatusBadge status={selectedProject.status?.name} />
                            <span className="text-xs font-semibold text-slate-500">
                                Cliente:{' '}
                                <strong className="text-[#0B192C]">
                                    {selectedProject.client_name || '—'}
                                </strong>
                            </span>
                        </div>
                    )}
                </div>
            </section>

            {/* 4 Tarjetas KPI reales */}
            <section
                aria-label="Indicadores del Workspace del Encargado"
                className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4"
            >
                <KpiCard
                    label="Archivos sin clasificar"
                    value={kpis.unclassified}
                    icon="inbox"
                    tone={kpis.unclassified > 0 ? 'amber' : 'teal'}
                    helper="Bandeja IMAP / HubSpot"
                />
                <KpiCard
                    label="Pendientes vencidos / por vencer"
                    value={kpis.overdueOrDueSoon}
                    icon="alert"
                    tone={kpis.overdueCount > 0 ? 'rose' : kpis.overdueOrDueSoon > 0 ? 'amber' : 'teal'}
                    helper={
                        kpis.overdueCount > 0
                            ? `${kpis.overdueCount} vencidos · ${pendingDocuments.length} en total`
                            : `${pendingDocuments.length} entregables registrados`
                    }
                />
                <KpiCard
                    label="Tareas en progreso"
                    value={kpis.inProgressTasks}
                    icon="clipboard"
                    tone="violet"
                    helper={`${kpis.completedTasks} terminadas de ${tasks.length} tareas`}
                />
                <KpiCard
                    label="Avance general de la obra"
                    value={`${kpis.progress.toFixed(0)}%`}
                    icon="chart"
                    tone="navy"
                    helper={selectedProject ? selectedProject.code : 'Sin proyecto activo'}
                />
            </section>

            {/* Navegación por 3 Pestañas */}
            {selectedProject || unclassifiedDocuments.length > 0 ? (
                <div className="space-y-6">
                    <div className={`${SURFACE_CARD} px-4 pt-2 sm:px-6`}>
                        <div
                            role="tablist"
                            aria-label="Módulos del Workspace del Encargado"
                            className={`flex gap-2 overflow-x-auto ${SUBTLE_SCROLLBAR}`}
                        >
                            {tabs.map((tab) => {
                                const isActive = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        id={`ws-tab-${tab.id}`}
                                        role="tab"
                                        type="button"
                                        aria-selected={isActive}
                                        aria-controls={`ws-panel-${tab.id}`}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold transition-colors ${focusRing} ${
                                            isActive
                                                ? 'border-[#00A896] text-[#0B192C]'
                                                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                                        }`}
                                    >
                                        <span>{tab.label}</span>
                                        <span
                                            className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                                                isActive
                                                    ? 'bg-[#00A896]/15 text-[#007f72]'
                                                    : 'bg-slate-100 text-slate-600'
                                            }`}
                                        >
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {activeTab === 'documents' && (
                        <div id="ws-panel-documents" role="tabpanel" aria-labelledby="ws-tab-documents">
                            <DocumentInboxTab
                                projects={projects}
                                selectedProject={selectedProject}
                                unclassifiedDocuments={unclassifiedDocuments}
                                projectDocuments={projectDocuments}
                            />
                        </div>
                    )}

                    {activeTab === 'pending' && (
                        <div id="ws-panel-pending" role="tabpanel" aria-labelledby="ws-tab-pending">
                            <PendingDocumentsTab
                                selectedProject={selectedProject}
                                pendingDocuments={pendingDocuments}
                                projectDocuments={projectDocuments}
                                assignableUsers={assignableUsers}
                            />
                        </div>
                    )}

                    {activeTab === 'kanban' && (
                        <div id="ws-panel-kanban" role="tabpanel" aria-labelledby="ws-tab-kanban">
                            <KanbanMasterTab
                                selectedProject={selectedProject}
                                tasks={tasks}
                                assignableUsers={assignableUsers}
                            />
                        </div>
                    )}
                </div>
            ) : (
                <EmptyState
                    icon="folder"
                    title="Sin proyectos asignados"
                    description="Cuando se te asigne un proyecto como Encargado de Proyecto, podrás gestionar su bandeja documental, entregables y tablero Kanban aquí."
                />
            )}
        </OperationalLayout>
    );
}
