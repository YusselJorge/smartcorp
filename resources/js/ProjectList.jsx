import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';

/**
 * Datos simulados por defecto basados en CONTEXT.md (Fuente de Verdad)
 * Se utilizan como respaldo si el endpoint /api/v1/projects no está disponible o durante pruebas.
 */
const MOCK_PROJECTS = [
    {
        id: 1,
        code: 'SC-2026-001',
        name: 'Instalación Red de Fibra y CCTV Nave Industrial',
        client_name: 'Logística Monterrey S.A. de C.V.',
        client_email: 'contacto@logisticamty.com',
        progress_percentage: 65.5,
        project_category: 'Experto',
        client_category: '2',
        status: {
            id: 5,
            code: '05',
            name: 'En curso',
            color_hex: '#00A896'
        },
        start_date: '2026-09-15',
        end_date: '2026-11-30'
    },
    {
        id: 2,
        code: 'SC-2026-002',
        name: 'Cableado Estructurado y Control de Acceso Corporativo',
        client_name: 'Torre Alestra Centro',
        client_email: 'operaciones@alestratorre.mx',
        progress_percentage: 92.0,
        project_category: 'Experto',
        client_category: '1',
        status: {
            id: 10,
            code: '10',
            name: 'Listo para entregar',
            color_hex: '#6D28D9'
        },
        start_date: '2026-08-01',
        end_date: '2026-10-31'
    },
    {
        id: 3,
        code: 'SC-2026-003',
        name: 'Automatización y Domótica Salas de Juntas',
        client_name: 'Grupo Financiero del Norte',
        client_email: 'proyectos@gfinorte.com',
        progress_percentage: 20.0,
        project_category: 'Estándar',
        client_category: '2',
        status: {
            id: 1,
            code: '01',
            name: 'Por autorizar',
            color_hex: '#F59E0B'
        },
        start_date: '2026-10-20',
        end_date: '2026-12-15'
    },
    {
        id: 4,
        code: 'SC-2026-004',
        name: 'Mantenimiento y Certificación de Nodos de Red',
        client_name: 'Hospital San Jerónimo',
        client_email: 'sistemas@hsanjeronimo.org',
        progress_percentage: 100.0,
        project_category: 'Experto',
        client_category: '3',
        status: {
            id: 12,
            code: '12',
            name: 'Terminado',
            color_hex: '#10B981'
        },
        start_date: '2026-07-10',
        end_date: '2026-09-30'
    },
    {
        id: 5,
        code: 'SC-2026-005',
        name: 'Migración Enlaces Inalámbricos y Cámaras PTZ',
        client_name: 'Parque Logístico Apodaca',
        client_email: 'seguridad@parqueapodaca.com',
        progress_percentage: 45.0,
        project_category: 'Experto',
        client_category: '2',
        status: {
            id: 7,
            code: '07',
            name: 'Pausado / cliente',
            color_hex: '#EF4444'
        },
        start_date: '2026-10-01',
        end_date: '2026-11-20'
    }
];

/**
 * Componente: Badge de Estado
 */
function StatusBadge({ status }) {
    if (!status) return null;

    const name = status.name || 'Sin Estado';
    const color = status.color_hex || '#0B192C';

    return (
        <span
            className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide border shadow-sm"
            style={{
                backgroundColor: `${color}15`,
                color: color,
                borderColor: `${color}35`
            }}
        >
            <span
                className="w-1.5 h-1.5 rounded-full mr-1.5 animate-pulse"
                style={{ backgroundColor: color }}
            />
            {status.code ? `${status.code}. ${name.replace(/^\d+\.\s*/, '')}` : name}
        </span>
    );
}

/**
 * Componente: Barra de Progreso
 */
function ProgressBar({ percentage }) {
    const safePercentage = Math.min(100, Math.max(0, Number(percentage) || 0));

    return (
        <div className="w-full">
            <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-[#0B192C]">
                    {safePercentage.toFixed(1)}%
                </span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                <div
                    className="h-2 rounded-full transition-all duration-500 ease-out bg-[#00A896]"
                    style={{ width: `${safePercentage}%` }}
                />
            </div>
        </div>
    );
}

/**
 * Componente Principal: ProjectList
 */
export default function ProjectList({ initialProjects = null, onSelectProject }) {
    const [projects, setProjects] = useState(initialProjects || []);
    const [loading, setLoading] = useState(!initialProjects);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [viewMode, setViewMode] = useState('table'); // 'table' | 'grid'

    // Llamada asíncrona al endpoint GET /api/v1/projects
    const fetchProjects = async () => {
        setLoading(true);
        setError(null);
        try {
            // Intentar llamada HTTP con axios
            const response = await axios.get('/api/v1/projects');
            // Adaptar respuesta según formato REST (data directo o response.data.data)
            const data = response.data?.data || response.data;
            if (Array.isArray(data) && data.length > 0) {
                setProjects(data);
            } else {
                // Fallback a datos simulados si la BD está vacía en fase de desarrollo
                setProjects(MOCK_PROJECTS);
            }
        } catch (err) {
            console.warn(
                'Aviso: No se pudo conectar a /api/v1/projects. Cargando datos simulados de Smart.corp para la interfaz.',
                err
            );
            // Fallback con datos simulados del proyecto
            setProjects(MOCK_PROJECTS);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!initialProjects) {
            fetchProjects();
        }
    }, [initialProjects]);

    // Filtros de búsqueda por código, nombre o cliente
    const filteredProjects = useMemo(() => {
        return projects.filter((project) => {
            const matchesSearch =
                (project.code && project.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (project.name && project.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (project.client_name && project.client_name.toLowerCase().includes(searchTerm.toLowerCase()));

            const matchesStatus =
                statusFilter === 'ALL' ||
                (project.status && String(project.status.id) === statusFilter) ||
                (project.status && project.status.code === statusFilter);

            return matchesSearch && matchesStatus;
        });
    }, [projects, searchTerm, statusFilter]);

    // Opciones únicas de estado para el filtro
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
        <div className="w-full min-h-screen bg-[#F8FAFC] font-sans text-[#0B192C] p-4 sm:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto space-y-6">

                {/* Encabezado Principal */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                        <div className="flex items-center gap-2">
                            {/* Icono de Carpeta Smart.corp (Accent Violet) */}
                            <svg
                                className="w-7 h-7 text-[#6D28D9]"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                                />
                            </svg>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                Proyectos en Ejecución
                            </h1>
                        </div>
                        <p className="mt-1 text-sm text-slate-500">
                            Gestión centralizada de obras, estatus en tiempo real y porcentaje de avance
                        </p>
                    </div>

                    {/* Botón de Acción Principal (Smart Teal) */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={fetchProjects}
                            disabled={loading}
                            title="Recargar proyectos"
                            className="p-2.5 rounded-lg border border-slate-300 bg-white text-slate-600 hover:text-[#00A896] hover:border-[#00A896] transition-all disabled:opacity-50"
                        >
                            <svg
                                className={`w-5 h-5 ${loading ? 'animate-spin text-[#00A896]' : ''}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                />
                            </svg>
                        </button>

                        <button
                            type="button"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm text-white bg-[#00A896] hover:bg-teal-700 active:bg-teal-800 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:ring-offset-2"
                            onClick={() => alert('Acción de exportar o registrar proyecto')}
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            <span>Nueva Solicitud</span>
                        </button>
                    </div>
                </div>

                {/* Barra de Filtros, Búsqueda y Alternador de Vista */}
                <div className="bg-[#FFFFFF] rounded-xl p-4 shadow-sm border border-slate-200/80 flex flex-col md:flex-row items-center justify-between gap-4">
                    {/* Input de Búsqueda */}
                    <div className="relative w-full md:w-96">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <svg
                                className="h-5 w-5 text-[#6D28D9]"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                                />
                            </svg>
                        </div>
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Buscar por código, obra o cliente..."
                            className="block w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-[#00A896] transition-all"
                        />
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                        {/* Selector de Estado */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider hidden sm:inline">
                                Estado:
                            </span>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="border border-slate-300 rounded-lg py-2 px-3 text-sm bg-white text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-[#00A896]"
                            >
                                <option value="ALL">Todos los Estados ({projects.length})</option>
                                {availableStatuses.map((st) => (
                                    <option key={st.id || st.code} value={st.id || st.code}>
                                        {st.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Botones de alternancia Tabla / Tarjetas */}
                        <div className="flex items-center border border-slate-300 rounded-lg p-0.5 bg-slate-50">
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                className={`p-1.5 rounded-md text-sm font-medium transition-all ${
                                    viewMode === 'table'
                                        ? 'bg-white shadow text-[#00A896]'
                                        : 'text-slate-500 hover:text-[#0B192C]'
                                }`}
                                title="Vista de Tabla"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                    />
                                </svg>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 rounded-md text-sm font-medium transition-all ${
                                    viewMode === 'grid'
                                        ? 'bg-white shadow text-[#00A896]'
                                        : 'text-slate-500 hover:text-[#0B192C]'
                                }`}
                                title="Vista de Cuadrícula"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
                                    />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Estado de Carga (Loading Skeleton) */}
                {loading && (
                    <div className="bg-[#FFFFFF] rounded-xl p-8 border border-slate-200 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                            <div className="h-5 bg-slate-200 rounded w-1/4 animate-pulse" />
                            <div className="h-5 bg-slate-200 rounded w-1/6 animate-pulse" />
                        </div>
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="flex items-center space-x-4 py-3 animate-pulse">
                                <div className="h-4 bg-slate-200 rounded w-20" />
                                <div className="h-4 bg-slate-200 rounded w-48 flex-1" />
                                <div className="h-4 bg-slate-200 rounded w-32" />
                                <div className="h-4 bg-slate-200 rounded w-24" />
                                <div className="h-6 bg-slate-200 rounded-full w-28" />
                            </div>
                        ))}
                    </div>
                )}

                {/* Estado de Lista Vacía */}
                {!loading && filteredProjects.length === 0 && (
                    <div className="bg-[#FFFFFF] rounded-xl p-12 text-center border border-slate-200 shadow-sm">
                        <svg
                            className="mx-auto h-12 w-12 text-[#6D28D9] mb-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                        </svg>
                        <h3 className="text-lg font-bold text-[#0B192C]">No se encontraron proyectos</h3>
                        <p className="mt-1 text-sm text-slate-500">
                            {searchTerm || statusFilter !== 'ALL'
                                ? 'Prueba ajustando los criterios de búsqueda o filtros.'
                                : 'No hay proyectos registrados en este momento.'}
                        </p>
                        {(searchTerm || statusFilter !== 'ALL') && (
                            <button
                                onClick={() => {
                                    setSearchTerm('');
                                    setStatusFilter('ALL');
                                }}
                                className="mt-4 inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold text-[#00A896] hover:bg-teal-50 border border-[#00A896] transition-all"
                            >
                                Limpiar filtros
                            </button>
                        )}
                    </div>
                )}

                {/* VISTA 1: TABLA MODERNA */}
                {!loading && filteredProjects.length > 0 && viewMode === 'table' && (
                    <div className="bg-[#FFFFFF] rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                                        <th scope="col" className="py-4 px-6">
                                            Código
                                        </th>
                                        <th scope="col" className="py-4 px-6">
                                            Nombre del Proyecto
                                        </th>
                                        <th scope="col" className="py-4 px-6">
                                            Cliente
                                        </th>
                                        <th scope="col" className="py-4 px-6 w-48">
                                            Avance
                                        </th>
                                        <th scope="col" className="py-4 px-6 text-center">
                                            Estado
                                        </th>
                                        <th scope="col" className="py-4 px-6 text-right">
                                            Acciones
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {filteredProjects.map((project) => (
                                        <tr
                                            key={project.id}
                                            className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                                            onClick={() => onSelectProject && onSelectProject(project)}
                                        >
                                            {/* Código (code) */}
                                            <td className="py-4 px-6 font-mono font-semibold text-xs text-[#6D28D9] whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-violet-50 border border-violet-100">
                                                    {project.code}
                                                </div>
                                            </td>

                                            {/* Nombre del Proyecto (name) */}
                                            <td className="py-4 px-6 font-semibold text-[#0B192C]">
                                                <div className="line-clamp-1 max-w-md group-hover:text-[#00A896] transition-colors">
                                                    {project.name}
                                                </div>
                                                {project.project_category && (
                                                    <span className="text-[11px] text-slate-400 font-normal">
                                                        Cat: {project.project_category}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Cliente (client_name) */}
                                            <td className="py-4 px-6 text-slate-600 whitespace-nowrap">
                                                <div className="font-medium text-[#0B192C]">
                                                    {project.client_name}
                                                </div>
                                                {project.client_email && (
                                                    <div className="text-xs text-slate-400">
                                                        {project.client_email}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Porcentaje de Avance (progress_percentage) */}
                                            <td className="py-4 px-6">
                                                <ProgressBar percentage={project.progress_percentage} />
                                            </td>

                                            {/* Badge de Estado (status.name) */}
                                            <td className="py-4 px-6 text-center whitespace-nowrap">
                                                <StatusBadge status={project.status} />
                                            </td>

                                            {/* Botón de Acción */}
                                            <td className="py-4 px-6 text-right whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (onSelectProject) onSelectProject(project);
                                                        else alert(`Ver detalles de obra: ${project.code}`);
                                                    }}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#00A896] hover:bg-teal-700 active:bg-teal-800 transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:ring-offset-1"
                                                >
                                                    <span>Detalle</span>
                                                    <svg
                                                        className="w-3.5 h-3.5"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        viewBox="0 0 24 24"
                                                    >
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M9 5l7 7-7 7"
                                                        />
                                                    </svg>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* VISTA 2: CUADRÍCULA DE TARJETAS (GRID) */}
                {!loading && filteredProjects.length > 0 && viewMode === 'grid' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filteredProjects.map((project) => (
                            <div
                                key={project.id}
                                className="bg-[#FFFFFF] rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all hover:border-[#00A896]/50 flex flex-col justify-between group"
                            >
                                <div>
                                    {/* Cabecera de la Tarjeta: Código + Badge de Estado */}
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <span className="px-2.5 py-1 rounded bg-violet-50 text-[#6D28D9] font-mono text-xs font-bold border border-violet-100">
                                            {project.code}
                                        </span>
                                        <StatusBadge status={project.status} />
                                    </div>

                                    {/* Nombre de la Obra */}
                                    <h3 className="text-base font-bold text-[#0B192C] group-hover:text-[#00A896] transition-colors line-clamp-2 mb-2">
                                        {project.name}
                                    </h3>

                                    {/* Datos del Cliente */}
                                    <div className="space-y-1 mb-4 text-xs text-slate-500">
                                        <div className="flex items-center gap-1.5">
                                            {/* Icono de Usuario/Empresa */}
                                            <svg
                                                className="w-4 h-4 text-[#6D28D9]"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                                                />
                                            </svg>
                                            <span className="font-medium text-[#0B192C]">
                                                {project.client_name}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-slate-100 space-y-3">
                                    {/* Barra de Progreso */}
                                    <ProgressBar percentage={project.progress_percentage} />

                                    {/* Botón de Acción en Tarjeta */}
                                    <div className="flex justify-end pt-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (onSelectProject) onSelectProject(project);
                                                else alert(`Ver detalles de obra: ${project.code}`);
                                            }}
                                            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#00A896] hover:bg-teal-700 active:bg-teal-800 transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:ring-offset-1"
                                        >
                                            <span>Ver Expediente de Obra</span>
                                            <svg
                                                className="w-4 h-4"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M14 5l7 7m0 0l-7 7m7-7H3"
                                                />
                                            </svg>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Pie con Resumen de Registros */}
                {!loading && filteredProjects.length > 0 && (
                    <div className="text-xs text-slate-500 text-right pr-2">
                        Mostrando <span className="font-semibold text-[#0B192C]">{filteredProjects.length}</span> de{' '}
                        <span className="font-semibold text-[#0B192C]">{projects.length}</span> proyectos registrados.
                    </div>
                )}
            </div>
        </div>
    );
}

