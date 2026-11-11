import { Link, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { EmptyState, Icon, PageHeader, Section, StatCard, StatusBadge, TableWrap } from '@/Components/UI';
import { dark, ghost, link, td, th, thead, tr } from '@/Support/ui';

export default function Dashboard({ projects = [], stats = {} }) {
    const permissions = usePage().props.permissions || {};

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

    return (
        <OperationalLayout
            title="Dirección de Operaciones · Panel global"
            eyebrow="Dirección de Operaciones"
            description="Supervisión de proyectos, cuadrillas y actividad operativa en un solo lugar."
            actions={permissions.projects && <Link href="/proyectos" className={dark}><Icon name="folder" className="h-4 w-4" /> Ver todos los proyectos</Link>}
        >
          <div className="dashboard-content space-y-8">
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
                                                    <Link href={targetHref} className={`font-semibold ${link}`}>
                                                        {project.code}
                                                    </Link>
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
                                                                        <span className="text-slate-500 font-normal"> · {c.leader.name}</span>
                                                                    )}
                                                                </p>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="italic text-slate-400">Sin cuadrilla asignada</span>
                                                    )}
                                                </td>
                                                <td className={`${td} text-right whitespace-nowrap`}>
                                                    <Link
                                                        href={targetHref}
                                                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#007f72] hover:underline"
                                                    >
                                                        Abrir expediente
                                                        <Icon name="chevronRight" className="h-3.5 w-3.5" />
                                                    </Link>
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
                                    <div key={project.id} className="p-4 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <Link href={targetHref} className={`font-bold ${link}`}>
                                                {project.code}
                                            </Link>
                                            <StatusBadge status={project.status?.name} />
                                        </div>
                                        <p className="text-sm font-medium text-slate-900">{project.name}</p>
                                        <p className="text-xs text-slate-500">Cliente: <span className="font-semibold text-slate-700">{project.client_name}</span></p>
                                        {project.crews?.length > 0 && (
                                            <p className="text-xs text-slate-600">
                                                Cuadrilla: {project.crews.map((c) => c.name).join(', ')}
                                            </p>
                                        )}
                                        <div className="pt-1">
                                            <Link
                                                href={targetHref}
                                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#007f72]"
                                            >
                                                Ver expediente <Icon name="chevronRight" className="h-3 w-3" />
                                            </Link>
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
        </OperationalLayout>
    );
}
