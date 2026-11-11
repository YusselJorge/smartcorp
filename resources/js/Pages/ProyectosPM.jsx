import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Link, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, Dialog, DetailList, EmptyState, Field, Icon, LoadingBlock, Section, StatusBadge, TableWrap } from '@/Components/UI';
import { button, ghost, input, link, secondary, td, th, thead, tr } from '@/Support/ui';

export default function ProyectosPM({ initialProjects = null }) {
    const { permissions = {} } = usePage().props;
    const [selectedProject, setSelectedProject] = useState(null);
    const [projects, setProjects] = useState(initialProjects || []);
    const [loading, setLoading] = useState(!initialProjects);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'

    const fetchProjects = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await axios.get('/api/v1/projects');
            const data = response.data?.data || response.data;
            if (!Array.isArray(data)) throw new Error('La API no devolvió una lista de proyectos.');
            setProjects(data);
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'No se pudieron cargar los proyectos.');
            setProjects([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!initialProjects) {
            fetchProjects();
        }
    }, [initialProjects]);

    const filteredProjects = useMemo(() => {
        const q = searchTerm.toLowerCase().trim();
        return projects.filter((project) => {
            const matchesSearch =
                !q ||
                (project.code && project.code.toLowerCase().includes(q)) ||
                (project.name && project.name.toLowerCase().includes(q)) ||
                (project.client_name && project.client_name.toLowerCase().includes(q));

            const matchesStatus =
                statusFilter === 'ALL' ||
                (project.status && String(project.status.id) === statusFilter) ||
                (project.status && project.status.code === statusFilter);

            return matchesSearch && matchesStatus;
        });
    }, [projects, searchTerm, statusFilter]);

    const availableStatuses = useMemo(() => {
        const map = new Map();
        projects.forEach((p) => {
            if (p.status) {
                map.set(p.status.id || p.status.code, p.status);
            }
        });
        return Array.from(map.values());
    }, [projects]);

    return (
        <OperationalLayout
            title="Proyectos"
            description="Administración de obras, asignación de cuadrillas y seguimiento del avance físico."
            actions={
                <button
                    type="button"
                    onClick={fetchProjects}
                    disabled={loading}
                    className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-semibold text-[#006b60] shadow-sm transition-colors hover:border-teal-300 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                >
                    <Icon name="refresh" className={`h-4 w-4 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                    {loading ? 'Actualizando…' : 'Actualizar proyectos'}
                </button>
            }
        >
            {/* Modal de Detalle de Proyecto (Dialog accesible) */}
            <Dialog
                open={!!selectedProject}
                onClose={() => setSelectedProject(null)}
                title={selectedProject ? `${selectedProject.code} · ${selectedProject.name}` : ''}
                description={selectedProject?.client_name ? `Cliente: ${selectedProject.client_name}` : ''}
                size="lg"
                footer={
                    <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                        <div className="text-xs text-slate-500">
                            Responsable del registro: <span className="font-semibold text-slate-800">{selectedProject?.creator?.name || 'No especificado'}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSelectedProject(null)}
                            className={secondary}
                        >
                            Cerrar detalle
                        </button>
                    </div>
                }
            >
                {selectedProject && (
                    <div className="space-y-6">
                        {/* Estado y Barra de Progreso */}
                        <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Estado de la Obra</span>
                                <StatusBadge status={selectedProject.status?.name} />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex justify-between text-xs font-semibold text-slate-700">
                                    <span>Avance Físico Registrado</span>
                                    <span>{Number(selectedProject.progress_percentage || 0).toFixed(1)}%</span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                    <div
                                        className="h-full bg-[#00A896] transition-all duration-300"
                                        style={{ width: `${Math.min(100, Math.max(0, Number(selectedProject.progress_percentage || 0)))}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Ficha técnica del proyecto */}
                        <DetailList
                            columns={2}
                            items={[
                                ['Código de proyecto', selectedProject.code],
                                ['Cliente principal', selectedProject.client_name],
                                ['Dirección / Ubicación', selectedProject.address || 'Sin dirección registrada'],
                                ['Fecha de inicio', selectedProject.start_date || '—'],
                                ['Fecha estimada de término', selectedProject.end_date || '—'],
                                ['Vendedor asignado', selectedProject.seller?.name || '—'],
                            ]}
                        />

                        {/* Accesos rápidos a los expedientes del proyecto */}
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                                Módulos operativos vinculados
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {[
                                    { path: 'incorporacion', label: 'Expediente Técnico', perm: 'onboarding', icon: 'document' },
                                    { path: 'reporte-diario', label: 'Reporte Diario', perm: 'field', icon: 'clipboard' },
                                    { path: 'verificacion-nodos', label: 'Nodos de Red', perm: 'field', icon: 'node' },
                                    { path: 'entregables', label: 'Entregables', perm: 'deliverables', icon: 'inbox' },
                                    { path: 'cierre-proyecto', label: 'Cierre de Obra', perm: 'close', icon: 'flag' },
                                    { path: `proyectos/${selectedProject.id}/kanban`, label: 'Tablero Kanban', perm: 'projects', icon: 'chart' },
                                ]
                                    .filter((m) => permissions[m.perm])
                                    .map((m) => {
                                        const href = m.path.startsWith('proyectos/')
                                            ? `/${m.path}`
                                            : `/${m.path}?project_id=${selectedProject.id}`;
                                        return (
                                            <Link
                                                key={m.path}
                                                href={href}
                                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:border-[#00A896] hover:text-[#007f72]"
                                            >
                                                <Icon name={m.icon} className="h-3.5 w-3.5 text-[#00A896]" />
                                                {m.label}
                                            </Link>
                                        );
                                    })}
                            </div>
                        </div>
                    </div>
                )}
            </Dialog>

            {/* Barra de Búsqueda y Filtros */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                    {/* Búsqueda por texto */}
                    <div className="relative flex-1 sm:max-w-sm">
                        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                        <input
                            type="search"
                            aria-label="Buscar proyectos por código, nombre o cliente"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Buscar por código, nombre o cliente…"
                            className={`${input} pl-9`}
                        />
                    </div>

                    {/* Filtro de Estado */}
                    <div className="sm:w-60">
                        <select
                            aria-label="Filtrar proyectos por estado"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className={input}
                        >
                            <option value="ALL">Todos los estados ({projects.length})</option>
                            {availableStatuses.map((st) => (
                                <option key={st.id || st.code} value={st.id || st.code}>
                                    {st.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Alternador de vista (Tabla / Tarjetas) */}
                <div className="flex items-center self-end sm:self-auto rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
                    <button
                        type="button"
                        onClick={() => setViewMode('table')}
                        aria-pressed={viewMode === 'table'}
                        aria-label="Vista tabla"
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                            viewMode === 'table' ? 'bg-slate-100 text-[#0B192C]' : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Tabla
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode('grid')}
                        aria-pressed={viewMode === 'grid'}
                        aria-label="Vista tarjetas"
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                            viewMode === 'grid' ? 'bg-slate-100 text-[#0B192C]' : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Tarjetas
                    </button>
                </div>
            </div>

            {error && <Alert tone="error">{error}</Alert>}

            {/* Estado de carga */}
            {loading && <LoadingBlock label="Cargando catálogo de proyectos…" />}

            {/* Listado de Proyectos */}
            {!loading && !error && (
                filteredProjects.length > 0 ? (
                    viewMode === 'table' ? (
                        <Section flush>
                            <TableWrap caption="Catálogo de proyectos">
                                <thead>
                                    <tr className={thead}>
                                        <th scope="col" className={th}>Código y Proyecto</th>
                                        <th scope="col" className={th}>Cliente</th>
                                        <th scope="col" className={th}>Avance Físico</th>
                                        <th scope="col" className={th}>Estado</th>
                                        <th scope="col" className={`${th} text-right`}>Detalle</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredProjects.map((project) => (
                                        <tr
                                            key={project.id}
                                            onClick={() => setSelectedProject(project)}
                                            className={`${tr} cursor-pointer`}
                                        >
                                            <td className={td}>
                                                <span className="font-mono text-xs font-bold text-[#007f72]">
                                                    {project.code}
                                                </span>
                                                <p className="font-semibold text-slate-900 mt-0.5 line-clamp-1">
                                                    {project.name}
                                                </p>
                                                {project.address && (
                                                    <p className="text-xs text-slate-500 line-clamp-1">{project.address}</p>
                                                )}
                                            </td>
                                            <td className={`${td} font-medium text-slate-800`}>
                                                {project.client_name || '—'}
                                            </td>
                                            <td className={td}>
                                                <div className="w-28 space-y-1">
                                                    <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                                                        <span>{Number(project.progress_percentage || 0).toFixed(0)}%</span>
                                                    </div>
                                                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                                        <div
                                                            className="h-full bg-[#00A896]"
                                                            style={{ width: `${Math.min(100, Math.max(0, Number(project.progress_percentage || 0)))}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </td>
                                            <td className={td}>
                                                <StatusBadge status={project.status?.name} />
                                            </td>
                                            <td className={`${td} text-right whitespace-nowrap`}>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedProject(project);
                                                    }}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#00A896] hover:text-[#007f72] shadow-2xs"
                                                >
                                                    <span>Ficha</span>
                                                    <Icon name="chevronRight" className="h-3 w-3" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </TableWrap>
                        </Section>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredProjects.map((project) => (
                                <article
                                    key={project.id}
                                    className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm transition hover:border-[#00A896] hover:shadow-sm flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-3">
                                            <span className="font-mono text-xs font-bold text-[#007f72] bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                                                {project.code}
                                            </span>
                                            <StatusBadge status={project.status?.name} />
                                        </div>
                                        <h3 className="text-sm font-bold text-slate-900 line-clamp-2">
                                            {project.name}
                                        </h3>
                                        <p className="mt-1 text-xs text-slate-500 font-medium line-clamp-1">
                                            Cliente: {project.client_name || 'Sin cliente'}
                                        </p>
                                    </div>
                                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                                        <div className="flex justify-between text-xs font-medium text-slate-600">
                                            <span>Avance</span>
                                            <span>{Number(project.progress_percentage || 0).toFixed(1)}%</span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                            <div
                                                className="h-full bg-[#00A896]"
                                                style={{ width: `${Math.min(100, Math.max(0, Number(project.progress_percentage || 0)))}%` }}
                                            />
                                        </div>
                                        <button type="button" onClick={() => setSelectedProject(project)} className={`${secondary} mt-2 w-full`}>
                                            Ver ficha <Icon name="chevronRight" className="h-4 w-4" />
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )
                ) : (
                    <EmptyState
                        icon="folder"
                        title="No se encontraron proyectos"
                        description={searchTerm || statusFilter !== 'ALL'
                            ? 'Intenta ajustar los criterios de búsqueda o el filtro de estado.'
                            : 'No hay proyectos disponibles en el catálogo.'}
                    />
                )
            )}
        </OperationalLayout>
    );
}
