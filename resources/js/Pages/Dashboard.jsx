import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link, usePage, router } from '@inertiajs/react';
import Sidebar from './Sidebar';

/**
 * Encargados de proyecto disponibles para asignación (con Darwin Bernal como principal)
 */
const AVAILABLE_MANAGERS = [
    { id: 2, name: 'Darwin Bernal Martínez', role: 'Encargado de Proyecto · Senior' },
    { id: 3, name: 'Carlos Mendoza Silva', role: 'Project Manager · Operaciones' },
    { id: 4, name: 'Alejandro Morelos Zaragoza', role: 'Líder Técnico & Cuadrilla' },
    { id: 6, name: 'Roberto Gómez Garza', role: 'Coordinador de Obra y Suministros' },
];

/**
 * Obras simuladas de reciente ingesta automática vía SAP / HubSpot
 */
const DEFAULT_SAP_PROJECTS = [
    {
        id: 1,
        numeric_id: 1,
        sap_id: 'SAP-98214',
        client: 'Grupo Alfa S.A. de C.V.',
        project: 'Instalación CCTV y Control de Acceso Torre A',
        sales_rep: 'Mariana Ríos Flores',
        status: '05. Pendiente de asignación',
        assigned_manager: null,
        created_at: 'Hoy, 09:30',
        priority: 'Alta',
    },
    {
        id: 2,
        numeric_id: 2,
        sap_id: 'SAP-98215',
        client: 'Corporativo Nova Telecom',
        project: 'Tendido de Fibra Óptica 10G Campus Sur',
        sales_rep: 'Darwin Bernal Martínez',
        status: '05. Pendiente de asignación',
        assigned_manager: null,
        created_at: 'Hoy, 11:15',
        priority: 'Crítica',
    },
    {
        id: 3,
        numeric_id: 3,
        sap_id: 'SAP-98218',
        client: 'Manufacturas del Norte S.A.',
        project: 'Canalización y Puntos de Red Naves 2 y 3',
        sales_rep: 'Jorge Yussel Núñez',
        status: '03. Pendiente de alta en SAP',
        assigned_manager: null,
        created_at: 'Ayer, 16:45',
        priority: 'Media',
    },
    {
        id: 4,
        numeric_id: 4,
        sap_id: 'SAP-98220',
        client: 'Logística & Enlaces Metropolitanos',
        project: 'Cableado Estructurado y Rack Site Principal',
        sales_rep: 'Mariana Ríos Flores',
        status: '06. Responsables asignados',
        assigned_manager: 'Darwin Bernal Martínez',
        created_at: '06 Nov, 14:20',
        priority: 'Alta',
    },
    {
        id: 5,
        numeric_id: 5,
        sap_id: 'SAP-98224',
        client: 'Retail Express de México',
        project: 'Automatización de Nodos y Domótica Sucursal Insurgentes',
        sales_rep: 'Darwin Bernal Martínez',
        status: '05. Pendiente de asignación',
        assigned_manager: null,
        created_at: 'Hoy, 08:10',
        priority: 'Media',
    },
];

/**
 * Componente: Dashboard del Director de Operaciones (UI 1.1)
 * Incluye KPIs corporativos, tabla de obras de reciente ingesta SAP,
 * modal exclusivo de asignación de encargados y notificaciones toast.
 */
export default function Dashboard(props) {
    const { auth } = usePage().props;
    const currentUser = auth?.user || props.auth?.user || {
        name: 'Jorge Yussel Núñez',
        email: 'admin@smartcorp.mx',
        roles: ['admin_global'],
    };

    // Estado para navegación móvil
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    // Estado local de proyectos simulados
    const [projects, setProjects] = useState(DEFAULT_SAP_PROJECTS);

    // Métricas de KPIs
    const stats = props.stats || {
        total_obras: 28,
        en_curso: 14,
        sin_encargado: projects.filter((p) => p.status === '05. Pendiente de asignación').length,
        pausadas: 2,
        nuevos_sap: 8,
    };

    // Estados para el Modal de Asignación Exclusivo
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [selectedProject, setSelectedProject] = useState(null);
    const [selectedManagerId, setSelectedManagerId] = useState(AVAILABLE_MANAGERS[0].id);
    const [assignmentNotes, setAssignmentNotes] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Estado para notificaciones Toast
    const [notification, setNotification] = useState(null);

    // Filtros de tabla
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('todos');

    // Auto-cierre de notificación a los 4 segundos
    useEffect(() => {
        if (!notification) return;
        const timer = setTimeout(() => {
            setNotification(null);
        }, 4000);
        return () => clearTimeout(timer);
    }, [notification]);

    /**
     * Abrir modal de asignación para un proyecto específico
     */
    const handleOpenAssignModal = (project) => {
        setSelectedProject(project);
        setSelectedManagerId(AVAILABLE_MANAGERS[0].id);
        setAssignmentNotes('');
        setIsAssignModalOpen(true);
    };

    /**
     * Cerrar modal de asignación
     */
    const handleCloseAssignModal = () => {
        if (isSubmitting) return;
        setIsAssignModalOpen(false);
        setSelectedProject(null);
    };

    /**
     * Guardar asignación de Encargado de Proyecto:
     * - Cierra el modal
     * - Muestra notificación toast verde 'Encargado asignado correctamente'
     * - Actualiza el estado simulado en la tabla a '06. Responsables asignados'
     */
    const handleSaveAssignment = async (e) => {
        e.preventDefault();
        if (!selectedProject) return;

        setIsSubmitting(true);
        const assignedManagerObj = AVAILABLE_MANAGERS.find(
            (m) => m.id === Number(selectedManagerId)
        ) || AVAILABLE_MANAGERS[0];

        try {
            // Intento de guardado en la API si el ID numérico es válido
            if (selectedProject.numeric_id) {
                await axios.post(`/api/v1/projects/${selectedProject.numeric_id}/assignments`, {
                    user_id: Number(assignedManagerObj.id),
                    project_role: 'encargado_proyecto',
                }).catch(() => {
                    // Fallback transparente para prototipo sin interrumpir flujo visual
                });
            }

            // Actualización inmediata del estado simulado en la tabla a '06. Responsables asignados'
            setProjects((prevProjects) =>
                prevProjects.map((p) =>
                    p.id === selectedProject.id
                        ? {
                              ...p,
                              status: '06. Responsables asignados',
                              assigned_manager: assignedManagerObj.name,
                          }
                        : p
                )
            );

            // Cerrar el modal
            setIsAssignModalOpen(false);
            setSelectedProject(null);

            // Mostrar notificación Toast de éxito
            setNotification({
                type: 'success',
                message: 'Encargado asignado correctamente',
            });
        } catch (error) {
            console.error('Error al guardar asignación:', error);
            setNotification({
                type: 'error',
                message: 'Error al procesar la asignación del proyecto.',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    // Proyectos filtrados
    const filteredProjects = projects.filter((item) => {
        const matchesSearch =
            item.sap_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.client.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.project.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.sales_rep.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesStatus =
            filterStatus === 'todos' || item.status === filterStatus;

        return matchesSearch && matchesStatus;
    });

    return (
        <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 antialiased overflow-hidden">
            {/* Sidebar Corporativo con paleta Deep Corporate Navy (#0B192C) */}
            <Sidebar isMobileOpen={isMobileOpen} onCloseMobile={() => setIsMobileOpen(false)} />

            {/* Contenido Principal */}
            <div className="flex-1 flex flex-col min-w-0 overflow-y-auto lg:pl-[250px]">
                {/* Header Superior Sticky */}
                <header className="h-16 bg-white border-b border-slate-200 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen(true)}
                            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
                            aria-label="Abrir menú de navegación"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <nav className="flex items-center text-xs text-slate-500 font-medium">
                            <span className="text-[#0B192C] font-semibold">Salpicadero</span>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#00A896] font-bold">Dirección de Operaciones</span>
                        </nav>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span>SAP Sync Activo</span>
                        </div>

                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#00A896]/10 text-[#00A896] font-bold text-xs flex items-center justify-center border border-[#00A896]/20 shadow-xs">
                                {currentUser.name?.charAt(0) || 'D'}
                            </div>
                            <span className="text-xs font-bold text-[#0B192C] hidden md:inline">
                                {currentUser.name}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Notificación Toast Flotante */}
                {notification && (
                    <div className="fixed bottom-6 right-6 z-50 transition-all duration-300 max-w-md animate-in slide-in-from-bottom-5">
                        <div
                            className={`p-4 rounded-xl border shadow-lg flex items-start gap-3 ${
                                notification.type === 'success'
                                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                                    : 'bg-rose-50 border-rose-200 text-rose-900'
                            }`}
                        >
                            <span
                                className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                                    notification.type === 'success' ? 'bg-[#00A896]' : 'bg-rose-600'
                                }`}
                            />
                            <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold uppercase tracking-wider">
                                    {notification.type === 'success' ? 'Operación Exitosa' : 'Aviso'}
                                </p>
                                <p className="text-xs mt-0.5 text-slate-700 leading-relaxed font-medium">
                                    {notification.message}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setNotification(null)}
                                className="text-slate-400 hover:text-slate-600 font-bold text-base leading-none cursor-pointer"
                            >
                                &times;
                            </button>
                        </div>
                    </div>
                )}

                {/* Contenedor Principal de la Vista */}
                <main className="p-6 sm:p-8 space-y-8 max-w-7xl w-full mx-auto">
                    {/* Encabezado Principal */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00A896]/10 border border-[#00A896]/20 text-[#00A896] text-xs font-bold uppercase tracking-wider mb-2">
                                <span className="w-2 h-2 rounded-full bg-[#00A896]" />
                                <span>UI 1.1 · Dirección de Operaciones</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                Dirección de Operaciones - Panel Global
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">
                                Control maestro de ingesta automática SAP, monitoreo de obras en curso y asignación ágil de responsables técnicos.
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <Link
                                href="/operaciones-globales"
                                className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl shadow-2xs transition flex items-center gap-2"
                            >
                                <svg className="w-4 h-4 text-[#00A896]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                </svg>
                                <span>Consola Maestra</span>
                            </Link>

                            <Link
                                href="/proyectos"
                                className="px-4 py-2 bg-[#0B192C] hover:bg-[#152338] text-white font-semibold text-xs rounded-xl shadow-xs transition flex items-center gap-2"
                            >
                                <svg className="w-4 h-4 text-[#00A896]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                                </svg>
                                <span>Ver Todos los Proyectos</span>
                            </Link>
                        </div>
                    </div>

                    {/* Grid de KPIs Corporativos */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {/* KPI 1: Nuevos Proyectos (SAP) - Accent Violet (#6D28D9) */}
                        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 relative overflow-hidden flex flex-col justify-between group hover:border-[#6D28D9]/40 transition">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Nuevos Proyectos (SAP)
                                </span>
                                <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center font-bold">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                    </svg>
                                </div>
                            </div>
                            <div>
                                <div className="text-3xl font-extrabold text-[#0B192C]">
                                    {stats.nuevos_sap || 8}
                                </div>
                                <div className="flex items-center gap-1.5 mt-2 text-xs font-semibold text-[#6D28D9]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#6D28D9]" />
                                    <span>Ingesta automatizada en 24h</span>
                                </div>
                            </div>
                        </div>

                        {/* KPI 2: Proyectos en Curso - Smart Teal (#00A896) */}
                        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 relative overflow-hidden flex flex-col justify-between group hover:border-[#00A896]/40 transition">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Proyectos en Curso
                                </span>
                                <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00A896] flex items-center justify-center font-bold">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                </div>
                            </div>
                            <div>
                                <div className="text-3xl font-extrabold text-[#0B192C]">
                                    {stats.en_curso || 14}
                                </div>
                                <div className="flex items-center gap-1.5 mt-2 text-xs font-semibold text-[#00A896]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#00A896]" />
                                    <span>50% del portafolio activo</span>
                                </div>
                            </div>
                        </div>

                        {/* KPI 3: Obras Detenidas - Deep Corporate Navy / Amber Alert */}
                        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 relative overflow-hidden flex flex-col justify-between group hover:border-amber-300 transition">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Obras Detenidas
                                </span>
                                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                </div>
                            </div>
                            <div>
                                <div className="text-3xl font-extrabold text-[#0B192C]">
                                    {stats.pausadas || 2}
                                </div>
                                <div className="flex items-center gap-1.5 mt-2 text-xs font-semibold text-amber-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    <span>-1 resuelta esta semana</span>
                                </div>
                            </div>
                        </div>

                        {/* KPI 4: Pendientes de Asignación - Deep Corporate Navy (#0B192C) */}
                        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 relative overflow-hidden flex flex-col justify-between group hover:border-[#0B192C]/40 transition">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Sin Encargado
                                </span>
                                <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0B192C] flex items-center justify-center font-bold">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                                    </svg>
                                </div>
                            </div>
                            <div>
                                <div className="text-3xl font-extrabold text-[#0B192C]">
                                    {projects.filter((p) => p.status === '05. Pendiente de asignación').length}
                                </div>
                                <div className="flex items-center gap-1.5 mt-2 text-xs font-semibold text-slate-600">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#6D28D9]" />
                                    <span>Requieren atención inmediata</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ======================================================== */}
                    {/* TABLA DE OBRAS DE RECIENTE INGESTA (SAP)                 */}
                    {/* ======================================================== */}
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
                        {/* Cabecera y Barra de Filtros */}
                        <div className="p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2.5">
                                    <h2 className="text-lg font-bold text-[#0B192C]">
                                        Obras de Reciente Ingesta (SAP)
                                    </h2>
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-violet-50 text-[#6D28D9] border border-violet-200">
                                        Auto-Sync SAP
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                    Proyectos creados automáticamente tras la sincronización del ERP. Asigna un Encargado de Proyecto para habilitar el flujo operativo.
                                </p>
                            </div>

                            {/* Buscador y Selector de Filtro */}
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        placeholder="Buscar por ID SAP, cliente u obra..."
                                        className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent w-52 sm:w-64 bg-slate-50/50"
                                    />
                                    <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                </div>

                                <select
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value)}
                                    className="text-xs rounded-xl border border-slate-300 py-1.5 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-[#00A896]"
                                >
                                    <option value="todos">Todos los estados</option>
                                    <option value="05. Pendiente de asignación">05. Pendiente de asignación</option>
                                    <option value="03. Pendiente de alta en SAP">03. Pendiente de alta en SAP</option>
                                    <option value="06. Responsables asignados">06. Responsables asignados</option>
                                </select>
                            </div>
                        </div>

                        {/* Tabla Responsiva */}
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <th scope="col" className="py-3.5 px-5">ID SAP</th>
                                        <th scope="col" className="py-3.5 px-5">Cliente</th>
                                        <th scope="col" className="py-3.5 px-5">Proyecto</th>
                                        <th scope="col" className="py-3.5 px-5">Vendedor</th>
                                        <th scope="col" className="py-3.5 px-5">Estado</th>
                                        <th scope="col" className="py-3.5 px-5 text-right">Acción Operativa</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {filteredProjects.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="py-10 text-center text-slate-400">
                                                No se encontraron proyectos que coincidan con la búsqueda.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredProjects.map((item) => {
                                            const isPendingAssignment = item.status === '05. Pendiente de asignación';
                                            const isAssigned = item.status === '06. Responsables asignados';
                                            const isPendingSap = item.status === '03. Pendiente de alta en SAP';

                                            return (
                                                <tr
                                                    key={item.id}
                                                    className="hover:bg-slate-50/70 transition-colors"
                                                >
                                                    {/* ID SAP */}
                                                    <td className="py-4 px-5">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono font-bold text-xs text-[#0B192C] px-2 py-1 rounded-md bg-slate-100 border border-slate-200">
                                                                {item.sap_id}
                                                            </span>
                                                            <span className="text-[10px] text-slate-400 hidden sm:inline">
                                                                {item.created_at}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    {/* Cliente */}
                                                    <td className="py-4 px-5">
                                                        <span className="font-bold text-[#0B192C] block">
                                                            {item.client}
                                                        </span>
                                                        <span className="text-[11px] text-slate-400">
                                                            Prioridad: {item.priority}
                                                        </span>
                                                    </td>

                                                    {/* Proyecto */}
                                                    <td className="py-4 px-5 max-w-xs">
                                                        <span className="font-medium text-slate-800 line-clamp-2" title={item.project}>
                                                            {item.project}
                                                        </span>
                                                    </td>

                                                    {/* Vendedor */}
                                                    <td className="py-4 px-5 text-slate-600">
                                                        <div className="flex items-center gap-1.5">
                                                            <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-600 font-bold text-[10px] flex items-center justify-center shrink-0">
                                                                {item.sales_rep.charAt(0)}
                                                            </div>
                                                            <span className="truncate">{item.sales_rep}</span>
                                                        </div>
                                                    </td>

                                                    {/* Estado */}
                                                    <td className="py-4 px-5">
                                                        {isPendingAssignment && (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                                                05. Pendiente de asignación
                                                            </span>
                                                        )}

                                                        {isPendingSap && (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                                                03. Pendiente de alta en SAP
                                                            </span>
                                                        )}

                                                        {isAssigned && (
                                                            <div>
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                    <svg className="w-3 h-3 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
                                                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                                                    </svg>
                                                                    06. Responsables asignados
                                                                </span>
                                                                {item.assigned_manager && (
                                                                    <span className="block text-[11px] text-[#00A896] font-semibold mt-1">
                                                                        Resp: {item.assigned_manager}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Acción Operativa: Botón Accent Violet (#6D28D9) */}
                                                    <td className="py-4 px-5 text-right">
                                                        {isPendingAssignment ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenAssignModal(item)}
                                                                className="px-3.5 py-1.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-semibold text-xs rounded-xl shadow-xs transition active:scale-95 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                            >
                                                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                                </svg>
                                                                Asignar Encargado
                                                            </button>
                                                        ) : isAssigned ? (
                                                            <span className="text-xs font-semibold text-emerald-600 inline-flex items-center gap-1">
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                                                                </svg>
                                                                Asignado
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-slate-400 italic">
                                                                En proceso SAP
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pie Informativo de la Tabla */}
                        <div className="p-4 bg-slate-50/60 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                            <p>
                                <strong>Flujo Automatizado:</strong> Los proyectos pasan de <em>05. Pendiente de asignación</em> a <em>06. Responsables asignados</em> inmediatamente al vincular un encargado.
                            </p>
                            <span className="font-semibold text-slate-600">
                                Mostrando {filteredProjects.length} de {projects.length} registros
                            </span>
                        </div>
                    </div>
                </main>
            </div>

            {/* ======================================================== */}
            {/* MODAL EXCLUSIVO DE ASIGNACIÓN                            */}
            {/* Superpuesto con fondo oscuro translúcido y tarjeta blanca */}
            {/* ======================================================== */}
            {isAssignModalOpen && selectedProject && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 relative transition-all animate-in fade-in zoom-in-95 duration-200">
                        {/* Botón Cerrar (X) */}
                        <button
                            type="button"
                            onClick={handleCloseAssignModal}
                            disabled={isSubmitting}
                            className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer transition disabled:opacity-50"
                            aria-label="Cerrar modal"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>

                        {/* Encabezado del Modal */}
                        <div className="flex items-center gap-3 mb-5">
                            <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center font-bold">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-lg font-extrabold text-[#0B192C]">
                                    Asignar Encargado de Proyecto
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Dirección de Operaciones · Asignación de responsabilidad técnica
                                </p>
                            </div>
                        </div>

                        {/* Tarjeta de Resumen del Proyecto */}
                        <div className="mb-5 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                            <div className="flex items-center justify-between text-xs mb-1">
                                <span className="font-mono font-bold text-[#6D28D9]">
                                    {selectedProject.sap_id}
                                </span>
                                <span className="font-semibold text-slate-500">
                                    {selectedProject.client}
                                </span>
                            </div>
                            <p className="text-xs font-bold text-[#0B192C] leading-snug">
                                {selectedProject.project}
                            </p>
                            <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-3">
                                <span>Vendedor: <strong>{selectedProject.sales_rep}</strong></span>
                                <span>·</span>
                                <span>Prioridad: <strong>{selectedProject.priority}</strong></span>
                            </div>
                        </div>

                        {/* Formulario de Asignación */}
                        <form onSubmit={handleSaveAssignment} className="space-y-4">
                            {/* Selector de Encargado de Proyecto */}
                            <div>
                                <label
                                    htmlFor="select-encargado"
                                    className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-1.5"
                                >
                                    Encargado de Proyecto <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    id="select-encargado"
                                    required
                                    value={selectedManagerId}
                                    onChange={(e) => setSelectedManagerId(e.target.value)}
                                    className="w-full text-xs rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent bg-white text-[#0B192C] font-medium"
                                >
                                    {AVAILABLE_MANAGERS.map((manager) => (
                                        <option key={manager.id} value={manager.id}>
                                            {manager.name} ({manager.role})
                                        </option>
                                    ))}
                                </select>
                                <span className="text-[11px] text-slate-400 mt-1 block">
                                    El usuario seleccionado obtendrá acceso directo al expediente, bitácoras y Kanban de la obra.
                                </span>
                            </div>

                            {/* Campo opcional de observaciones */}
                            <div>
                                <label
                                    htmlFor="notas-asignacion"
                                    className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-1.5"
                                >
                                    Instrucciones de Arranque (Opcional)
                                </label>
                                <textarea
                                    id="notas-asignacion"
                                    rows="2"
                                    value={assignmentNotes}
                                    onChange={(e) => setAssignmentNotes(e.target.value)}
                                    placeholder="Ej. Revisar memoria técnica en expediente y coordinar cuadrilla de canalización."
                                    className="w-full text-xs rounded-xl border border-slate-300 p-3 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent bg-slate-50/50 text-[#0B192C] placeholder-slate-400"
                                />
                            </div>

                            {/* Botones de Acción */}
                            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={handleCloseAssignModal}
                                    disabled={isSubmitting}
                                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 font-semibold text-xs hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                                >
                                    Cancelar
                                </button>

                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="px-5 py-2 bg-[#00A896] hover:bg-[#008f80] text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            <span>Guardando...</span>
                                        </>
                                    ) : (
                                        <>
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                                            </svg>
                                            <span>Guardar Asignación</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
