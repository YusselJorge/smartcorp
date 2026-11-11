import { Link, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import ProjectSelector from '@/Components/ProjectSelector';
import { Avatar, Badge, DetailList, EmptyState, Icon, Section, StatusBadge } from '@/Components/UI';
import { button, link, secondary } from '@/Support/ui';

export default function Incorporacion({
    projects = [],
    project,
    documents = [],
    crews = [],
    tasks = [],
    reports = [],
    nodes = [],
}) {
    const { permissions = {} } = usePage().props;
    const pendingTasks = tasks.filter((task) => task.status !== 'terminado');
    const urgentTasks = pendingTasks.filter(
        (task) =>
            ['alta', 'urgente'].includes(task.priority) ||
            (task.due_date && new Date(task.due_date) < new Date()),
    );

    // Historial cronológico consolidado (Reportes diarios + Nodos)
    const history = [
        ...reports.map((report) => ({
            key: `report-${report.id}`,
            date: report.report_date,
            type: 'report',
            title: `Reporte diario #${report.id}`,
            detail: report.summary_activities,
            author: report.reporter?.name || 'Técnico de campo',
            status: report.status,
            badge: `${report.progress_increment || 0}% avance`,
        })),
        ...nodes.map((node) => ({
            key: `node-${node.id}`,
            date: node.verified_at || node.created_at,
            type: 'node',
            title: `Verificación Nodo ${node.node_label}`,
            detail: `${node.cable_meters} metros de cable tendido · ${node.observations || 'Sin observaciones'}`,
            author: node.verifier?.name || 'Apoyo técnico',
            status: node.status,
            badge: `${node.cable_meters}m`,
        })),
    ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    return (
        <OperationalLayout
            title="Expediente Técnico del Proyecto"
            description="Información clave para la incorporación y sincronización operativa de cuadrillas en obra."
            actions={
                project && (
                    <div className="flex items-center gap-2">
                        {permissions.projects && <Link
                            href={`/proyectos/${project.id}/kanban`}
                            className={`${secondary} text-xs`}
                        >
                            <Icon name="chart" className="h-3.5 w-3.5 text-[#00A896]" />
                            Tablero Kanban
                        </Link>}
                        {permissions.field && <Link
                            href={`/reporte-diario?project_id=${project.id}`}
                            className={`${button} text-xs`}
                        >
                            <Icon name="clipboard" className="h-3.5 w-3.5" />
                            Nuevo reporte
                        </Link>}
                    </div>
                )
            }
        >
            {/* Selector de proyecto activo */}
            <ProjectSelector
                projects={projects}
                project={project}
                path="/incorporacion"
            />

            {project ? (
                <div className="space-y-6">
                    {/* Ficha Principal de la Obra */}
                    <Section
                        title={`${project.code} · ${project.name}`}
                        description="Datos generales del proyecto y estado administrativo actual."
                        actions={<StatusBadge status={project.status?.name} />}
                    >
                        <DetailList
                            columns={3}
                            items={[
                                ['Cliente', project.client_name],
                                ['Ubicación de obra', project.address || 'Sin dirección registrada'],
                                ['Fecha de inicio', project.start_date || '—'],
                                ['Fecha de término', project.end_date || '—'],
                                ['Avance físico', `${Number(project.progress_percentage || 0).toFixed(1)}%`],
                                ['ID de Integración', project.hubspot_id ? `HubSpot #${project.hubspot_id}` : (project.sap_id ? `SAP #${project.sap_id}` : 'Manual')],
                            ]}
                        />
                    </Section>

                    {/* Cuadrillas Asignadas & Resumen Kanban */}
                    <div className="grid gap-6 lg:grid-cols-2">
                        {/* Cuadrillas Asignadas */}
                        <Section
                            title="Cuadrillas Asignadas"
                            description="Personal técnico responsable de la ejecución en sitio."
                            actions={permissions.team && (
                                <Link href="/equipo" className={`${secondary} text-xs`}>
                                    Gestionar cuadrillas
                                </Link>
                            )}
                        >
                            {crews.length > 0 ? (
                                <div className="space-y-3">
                                    {crews.map((crew) => (
                                        <div
                                            key={crew.id}
                                            className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-2"
                                        >
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-sm font-bold text-[#0B192C]">{crew.name}</h4>
                                                <Badge tone="teal" icon="users">
                                                    {crew.members?.length || 0} integrantes
                                                </Badge>
                                            </div>
                                            <p className="text-xs text-slate-700">
                                                <span className="font-semibold text-slate-900">Líder:</span>{' '}
                                                {crew.leader?.name || 'Sin líder asignado'}
                                            </p>
                                            <div className="flex flex-wrap gap-1 pt-1">
                                                {crew.members?.map((m) => (
                                                    <span
                                                        key={m.id}
                                                        className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 border border-slate-200"
                                                    >
                                                        <Avatar name={m.name} size="h-3.5 w-3.5 text-[8px]" />
                                                        {m.name}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <EmptyState
                                    icon="users"
                                    title="Sin cuadrillas asignadas"
                                    description="Asigna una cuadrilla a este proyecto desde el módulo de Equipo Operativo."
                                />
                            )}
                        </Section>

                        {/* Resumen Kanban y Tareas Urgentes */}
                        <Section
                            title="Resumen Kanban & Tareas Urgentes"
                            description={`${pendingTasks.length} pendientes · ${tasks.filter((t) => t.status === 'terminado').length} terminadas`}
                            actions={permissions.projects && (
                                <Link
                                    href={`/proyectos/${project.id}/kanban`}
                                    className={`${button} text-xs`}
                                >
                                    Abrir tablero
                                </Link>
                            )}
                        >
                            {urgentTasks.length > 0 ? (
                                <div className="space-y-2.5">
                                    {urgentTasks.map((task) => (
                                        <div
                                            key={task.id}
                                            className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="text-sm font-bold text-slate-900">{task.title}</p>
                                                <Badge tone="amber">
                                                    {task.priority || 'Urgente'}
                                                </Badge>
                                            </div>
                                            <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 gap-2">
                                                <span>Responsable: <strong>{task.assignee?.name || 'Sin asignar'}</strong></span>
                                                {task.due_date && (
                                                    <span className="font-semibold text-rose-700">
                                                        Límite: {task.due_date.slice(0, 10)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <EmptyState
                                    icon="checkCircle"
                                    title="Sin tareas urgentes"
                                    description="No hay actividades marcadas como urgentes ni vencidas para esta obra."
                                />
                            )}
                        </Section>
                    </div>

                    {/* Documentación Disponible */}
                    <Section
                        title="Documentación del Expediente"
                        description="Planos, actas, memorias técnicas y archivos asociados a la obra."
                        actions={permissions.deliverables && (
                            <Link
                                href={`/entregables?project_id=${project.id}`}
                                className={`${secondary} text-xs`}
                            >
                                <Icon name="upload" className="h-3.5 w-3.5 text-[#00A896]" />
                                Solicitar / Subir entregable
                            </Link>
                        )}
                    >
                        {documents.length > 0 ? (
                            <div className="divide-y divide-slate-100">
                                {documents.map((doc) => (
                                    <div
                                        key={doc.id}
                                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                    >
                                        <div className="flex items-start gap-3 min-w-0">
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#007f72]">
                                                <Icon name="document" className="h-4 w-4" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 truncate">
                                                    {doc.file_name}
                                                </p>
                                                <p className="text-xs text-slate-500 font-medium">
                                                    {doc.classification ? doc.classification.replace(/_/g, ' ') : 'General'} · Subido el {doc.created_at?.slice(0, 10)}
                                                </p>
                                            </div>
                                        </div>
                                        {permissions.documents && <a
                                            href={`/api/v1/documents/${doc.id}/download`}
                                            className={`${secondary} self-start sm:self-auto text-xs shrink-0`}
                                        >
                                            <Icon name="download" className="h-3.5 w-3.5" />
                                            Descargar
                                        </a>}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyState
                                icon="document"
                                title="No hay documentos adjuntos"
                                description="Los archivos clasificados desde la bandeja IMAP o subidos como entregables aparecerán aquí."
                            />
                        )}
                    </Section>

                    {/* Historial Cronológico de Trabajo */}
                    <Section
                        title="Historial Cronológico de Obra"
                        description="Registro consolidado de reportes diarios de cuadrillas y verificaciones técnicas de nodos."
                    >
                        {history.length > 0 ? (
                            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                                {history.map((event) => (
                                    <div key={event.key} className="relative">
                                        {/* Punto del timeline */}
                                        <span className={`absolute -left-6 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white ring-4 ring-[#F8FAFC] ${
                                            event.type === 'report' ? 'text-[#007f72]' : 'text-violet-600'
                                        }`}>
                                            <Icon name={event.type === 'report' ? 'clipboard' : 'node'} className="h-3.5 w-3.5" />
                                        </span>

                                        <div className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-4 shadow-sm space-y-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <h4 className="text-sm font-bold text-[#0B192C]">{event.title}</h4>
                                                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                                                        {event.badge}
                                                    </span>
                                                </div>
                                                <StatusBadge status={event.status} />
                                            </div>

                                            <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">
                                                {event.detail}
                                            </p>

                                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                                                <span className="font-medium">Responsable: {event.author}</span>
                                                <span>{event.date?.slice(0, 10)}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyState
                                icon="clock"
                                title="Sin historial registrado"
                                description="Aún no se han enviado reportes de avance ni levantamiento de nodos para esta obra."
                            />
                        )}
                    </Section>
                </div>
            ) : (
                <EmptyState
                    icon="folder"
                    title="Selecciona un proyecto"
                    description="Elige un proyecto activo en el selector superior para consultar su expediente técnico completo."
                />
            )}
        </OperationalLayout>
    );
}
