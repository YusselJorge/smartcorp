import React, { useState, useMemo } from 'react';
import { Link, usePage } from '@inertiajs/react';
import Sidebar from './Sidebar';

/**
 * Catálogo de habilidades técnicas y certificaciones operativas
 */
const SKILL_TAGS = [
    'Fibra Óptica Monomodo',
    'Fusión Fujikura',
    'Cableado UTP Cat6A',
    'CCTV Hikvision',
    'Certificación Fluke',
    'Control de Acceso',
    'Canalización Conduit',
    'SITE & Racks 42U',
    'Norma TIA-568',
    'Radioenlaces Microondas',
];

/**
 * Cuadrillas operativas demo en campo para Smart.corp
 */
const DEFAULT_CUADRILLAS = [
    {
        id: 'cuadrilla-alfa',
        name: 'Cuadrilla Alfa (Fibra Óptica & SITE)',
        badgeColor: 'border-teal-500 text-teal-700 bg-teal-50',
        dotColor: 'bg-[#00A896]',
        leaderName: 'Darwin Bernal Martínez',
        leaderRole: 'Project Manager / Supervisor',
        membersCount: 4,
        technicians: [
            'Héctor Delgado Ruvalcaba (Fusión Fibra)',
            'Juan Pablo Hernández (SITE & Racks)',
            'Emilio Soto (Canalización)',
        ],
        currentProject: 'SC-2026-001 · CCTV y Fibra Óptica Querétaro',
        location: 'Parque Industrial Bernardo Quintana, QRO',
        vehicle: 'Camioneta Nissan NP300 (QRO-442-A)',
        status: 'En Obra Activa',
        progress: 68,
    },
    {
        id: 'cuadrilla-beta',
        name: 'Cuadrilla Beta (Cableado Estructurado Panduit)',
        badgeColor: 'border-violet-500 text-violet-700 bg-violet-50',
        dotColor: 'bg-[#6D28D9]',
        leaderName: 'Miguel Ángel Santos',
        leaderRole: 'Líder de Cuadrilla',
        membersCount: 3,
        technicians: [
            'Luis Fernando Torres (Cat6A Panduit)',
            'David Castro Navarro (Pruebas Fluke)',
        ],
        currentProject: 'SC-2026-002 · Cableado Cat6A Torre Insurgentes',
        location: 'Insurgentes Sur 1602, Benito Juárez, CDMX',
        vehicle: 'Van Toyota Hiace (CDMX-889-X)',
        status: 'En Obra Activa',
        progress: 35,
    },
    {
        id: 'cuadrilla-gamma',
        name: 'Cuadrilla Gamma (CCTV & Mantenimiento)',
        badgeColor: 'border-amber-500 text-amber-700 bg-amber-50',
        dotColor: 'bg-amber-500',
        leaderName: 'Carlos Mendoza Silva',
        leaderRole: 'Líder de Cuadrilla',
        membersCount: 3,
        technicians: [
            'Gabriel Ortiz Morales (CCTV IP Hikvision)',
            'Rodrigo Vega (Control de Acceso)',
        ],
        currentProject: 'Mantenimiento Preventivo SITE Central',
        location: 'Base de Operaciones Smart.corp (Taller)',
        vehicle: 'Camioneta Ford Ranger (MEX-120-B)',
        status: 'Disponible en Base',
        progress: 100,
    },
];

/**
 * Personal operativo enriquecido para el directorio
 */
const DEFAULT_OPERATIVE_STAFF = [
    {
        id: 2,
        name: 'Darwin Bernal Martínez',
        email: 'darwin.bernal@smartcorp.mx',
        phone: '+52 55 4102 3381',
        role_name: 'Project Manager / Supervisor',
        cuadrilla: 'Cuadrilla Alfa',
        skills: ['Fibra Óptica Monomodo', 'Fusión Fujikura', 'Certificación Fluke', 'Norma TIA-568'],
        status: 'en_obra',
        project: 'SC-2026-001 (Querétaro)',
    },
    {
        id: 3,
        name: 'Alejandro Morelos Zaragoza',
        email: 'alejandro.morelos@smartcorp.mx',
        phone: '+52 55 7891 0022',
        role_name: 'Encargado de Proyecto / Auditor',
        cuadrilla: 'Auditoría en Campo',
        skills: ['Auditoría Técnica', 'Norma TIA-568', 'Certificación Fluke', 'CCTV Hikvision'],
        status: 'disponible',
        project: 'Auditoría General',
    },
    {
        id: 10,
        name: 'Roberto Morales Fuentes',
        email: 'roberto.morales@smartcorp.mx',
        phone: '+52 55 3321 8890',
        role_name: 'Líder de Cuadrilla',
        cuadrilla: 'Cuadrilla Alfa',
        skills: ['Fusión Fujikura', 'Tendido de Fibra', 'SITE & Racks 42U', 'Canalización Conduit'],
        status: 'en_obra',
        project: 'SC-2026-001 (Querétaro)',
    },
    {
        id: 11,
        name: 'Miguel Ángel Santos',
        email: 'miguel.santos@smartcorp.mx',
        phone: '+52 55 5543 1120',
        role_name: 'Líder de Cuadrilla',
        cuadrilla: 'Cuadrilla Beta',
        skills: ['Cableado UTP Cat6A', 'Peinado de Patch Panels', 'Pruebas OTDR', 'Certificación Fluke'],
        status: 'en_obra',
        project: 'SC-2026-002 (Torre Insurgentes)',
    },
    {
        id: 12,
        name: 'Héctor Delgado Ruvalcaba',
        email: 'hector.delgado@smartcorp.mx',
        phone: '+52 55 6672 9011',
        role_name: 'Apoyo Técnico / Instalador',
        cuadrilla: 'Cuadrilla Alfa',
        skills: ['Fibra Óptica Monomodo', 'Fusión Fujikura', 'Canalización Conduit'],
        status: 'en_obra',
        project: 'SC-2026-001 (Querétaro)',
    },
    {
        id: 13,
        name: 'Luis Fernando Torres',
        email: 'luis.torres@smartcorp.mx',
        phone: '+52 55 8890 2234',
        role_name: 'Apoyo Técnico / Instalador',
        cuadrilla: 'Cuadrilla Beta',
        skills: ['Cableado UTP Cat6A', 'CCTV Hikvision', 'Ponchado Jack RJ45'],
        status: 'en_obra',
        project: 'SC-2026-002 (Torre Insurgentes)',
    },
    {
        id: 14,
        name: 'Gabriel Ortiz Morales',
        email: 'gabriel.ortiz@smartcorp.mx',
        phone: '+52 55 1239 8845',
        role_name: 'Apoyo Técnico / Instalador',
        cuadrilla: 'Cuadrilla Gamma',
        skills: ['CCTV Hikvision', 'Control de Acceso', 'Radioenlaces Microondas'],
        status: 'disponible',
        project: 'Disponible para Asignación',
    },
    {
        id: 15,
        name: 'Juan Pablo Hernández',
        email: 'juanpablo.hernandez@smartcorp.mx',
        phone: '+52 55 9901 3412',
        role_name: 'Apoyo Técnico / Instalador',
        cuadrilla: 'Cuadrilla Alfa',
        skills: ['Canalización Conduit', 'Cableado UTP Cat6A', 'SITE & Racks 42U'],
        status: 'en_obra',
        project: 'SC-2026-001 (Querétaro)',
    },
];

/**
 * Pantalla Principal: UI Equipo Operativo y Cuadrillas de Campo
 * Design System Smart.corp: Surface (#F8FAFC), Navy (#0B192C), Smart Teal (#00A896), Accent Violet (#6D28D9)
 */
export default function EquipoOperativo({ users = [], roles = [], projects = [] }) {
    const { auth } = usePage().props;

    // Control de Sidebar móvil
    const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);

    // Pestañas activas: 'staff' (Directorio) | 'cuadrillas' (Cuadrillas en Obra) | 'skills' (Matriz de Habilidades)
    const [activeTab, setActiveTab] = useState('staff');

    // Filtros de búsqueda
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('todos');
    const [statusFilter, setStatusFilter] = useState('todos');
    const [skillFilter, setSkillFilter] = useState('todos');

    // Modal de Nueva Asignación / Registro
    const [showModal, setShowModal] = useState(false);
    const [modalNotification, setModalNotification] = useState('');

    // Combinar usuarios reales de la base de datos con los datos enriquecidos para la UI
    const staffList = useMemo(() => {
        const rawUsers = Array.isArray(users) && users.length > 0 ? users : DEFAULT_OPERATIVE_STAFF;

        return rawUsers.map((u, idx) => {
            const defaultItem = DEFAULT_OPERATIVE_STAFF.find((d) => d.id === u.id || d.email === u.email) || {};

            return {
                id: u.id || idx + 1,
                name: u.name,
                email: u.email,
                phone: u.phone || defaultItem.phone || '+52 55 4000 ' + (1000 + idx),
                role_name: Array.isArray(u.roles) ? (u.roles.map((role) => role.name).join(', ') || 'Sin roles asignados') : (defaultItem.role_name || 'Técnico Especialista'),
                cuadrilla: defaultItem.cuadrilla || (idx % 2 === 0 ? 'Cuadrilla Alfa' : 'Cuadrilla Beta'),
                skills: defaultItem.skills || [
                    'Cableado UTP Cat6A',
                    'CCTV Hikvision',
                    'Canalización Conduit',
                ],
                status: defaultItem.status || (idx % 3 === 0 ? 'disponible' : 'en_obra'),
                project: defaultItem.project || (idx % 3 === 0 ? 'Disponible en Base' : 'SC-2026-001 (Querétaro)'),
            };
        });
    }, [users]);

    // Filtrado interactivo
    const filteredStaff = useMemo(() => {
        return staffList.filter((item) => {
            const matchesSearch =
                item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.cuadrilla.toLowerCase().includes(searchTerm.toLowerCase());

            const matchesRole =
                roleFilter === 'todos' ||
                item.role_name.toLowerCase().includes(roleFilter.toLowerCase());

            const matchesStatus =
                statusFilter === 'todos' || item.status === statusFilter;

            const matchesSkill =
                skillFilter === 'todos' || item.skills.includes(skillFilter);

            return matchesSearch && matchesRole && matchesStatus && matchesSkill;
        });
    }, [staffList, searchTerm, roleFilter, statusFilter, skillFilter]);

    // Estadísticas / KPIs
    const totalStaff = staffList.length;
    const activeInField = staffList.filter((s) => s.status === 'en_obra').length;
    const availableStaff = staffList.filter((s) => s.status === 'disponible').length;
    const availabilityRate = totalStaff > 0 ? Math.round((availableStaff / totalStaff) * 100) : 0;

    const handleCreateAssignment = (e) => {
        e.preventDefault();
        setModalNotification('Asignación de cuadrilla registrada exitosamente en el sistema.');
        setTimeout(() => {
            setModalNotification('');
            setShowModal(false);
        }, 2000);
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] font-sans flex text-slate-800 antialiased selection:bg-[#00A896] selection:text-white">
            {/* SIDEBAR REUTILIZABLE OFICIAL */}
            <Sidebar
                user={auth?.user}
                isMobileOpen={isSidebarMobileOpen}
                onCloseMobile={() => setIsSidebarMobileOpen(false)}
            />

            {/* ÁREA PRINCIPAL DE CONTENIDO */}
            <div className="flex-1 flex flex-col min-w-0 lg:pl-[250px]">
                {/* BARRA SUPERIOR (TOPBAR) */}
                <header className="h-20 bg-[#FFFFFF] border-b border-slate-200 px-6 sm:px-10 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    <div className="flex items-center gap-4">
                        {/* Botón menú móvil */}
                        <button
                            type="button"
                            onClick={() => setIsSidebarMobileOpen(true)}
                            className="p-2.5 rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
                            aria-label="Abrir menú de navegación"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        {/* Breadcrumbs de navegación */}
                        <nav className="flex items-center text-xs text-slate-500 font-medium">
                            <Link href="/" className="hover:text-[#00A896] transition-colors">
                                Smart.corp
                            </Link>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#0B192C] font-semibold">Equipo Operativo y Cuadrillas</span>
                        </nav>
                    </div>

                    {/* Acciones y Perfil */}
                    <div className="flex items-center gap-4">
                        <button
                            type="button"
                            onClick={() => setShowModal(true)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#00A896] hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            <span>Nueva Cuadrilla</span>
                        </button>

                        <div className="h-8 w-px bg-slate-200 hidden sm:block" />

                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#6D28D9] to-violet-400 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                                {auth?.user?.name ? auth.user.name.charAt(0) : 'U'}
                            </div>
                            <div className="hidden md:block text-left">
                                <div className="text-xs font-bold text-[#0B192C]">
                                    {auth?.user?.name || 'Administrador Global'}
                                </div>
                                <div className="text-[10px] text-[#00A896] font-semibold">
                                    Operación y Cuadrillas
                                </div>
                            </div>
                        </div>
                    </div>
                </header>

                {/* CONTENIDO DEL MÓDULO */}
                <main className="flex-1 p-6 sm:p-10 max-w-7xl w-full mx-auto space-y-8">
                    {/* ENCABEZADO DEL MÓDULO */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-teal-50 text-[#00A896] border border-teal-200 mb-2">
                                <span className="w-2 h-2 rounded-full bg-[#00A896] animate-pulse" />
                                Módulo de Operaciones en Campo (UI 1.1 / UI 3.1)
                            </span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B192C] tracking-tight">
                                Equipo Operativo y Cuadrillas Técnicas
                            </h1>
                            <p className="text-slate-500 text-sm mt-1">
                                Supervisión de técnicos en sitio, asignación de cuadrillas a obras y control de certificaciones.
                            </p>
                        </div>
                    </div>

                    {/* TARJETAS DE MÉTRICAS / KPIS */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        <div className="bg-[#FFFFFF] p-6 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#00A896] flex items-center justify-center shrink-0">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                            </div>
                            <div>
                                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Total Personal</span>
                                <span className="text-2xl font-black text-[#0B192C]">{totalStaff}</span>
                                <span className="text-[11px] text-slate-500 block">Especialistas registrados</span>
                            </div>
                        </div>

                        <div className="bg-[#FFFFFF] p-6 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center shrink-0">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                </svg>
                            </div>
                            <div>
                                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">En Obra Activa</span>
                                <span className="text-2xl font-black text-[#6D28D9]">{activeInField}</span>
                                <span className="text-[11px] text-slate-500 block">Personal desplegado</span>
                            </div>
                        </div>

                        <div className="bg-[#FFFFFF] p-6 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <div>
                                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Disponibles</span>
                                <span className="text-2xl font-black text-amber-600">{availableStaff}</span>
                                <span className="text-[11px] text-slate-500 block">Listos para cuadrilla</span>
                            </div>
                        </div>

                        <div className="bg-[#FFFFFF] p-6 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                </svg>
                            </div>
                            <div>
                                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Cuadrillas</span>
                                <span className="text-2xl font-black text-blue-600">{DEFAULT_CUADRILLAS.length}</span>
                                <span className="text-[11px] text-slate-500 block">Frentes de trabajo</span>
                            </div>
                        </div>
                    </div>

                    {/* BARRA DE NAVEGACIÓN DE PESTAÑAS (TABS) */}
                    <div className="flex border-b border-slate-200 gap-2 sm:gap-6 overflow-x-auto">
                        <button
                            type="button"
                            onClick={() => setActiveTab('staff')}
                            className={`pb-4 px-2 text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                                activeTab === 'staff'
                                    ? 'border-[#00A896] text-[#00A896]'
                                    : 'border-transparent text-slate-400 hover:text-slate-600'
                            }`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                            <span>Directorio de Colaboradores ({filteredStaff.length})</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('cuadrillas')}
                            className={`pb-4 px-2 text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                                activeTab === 'cuadrillas'
                                    ? 'border-[#00A896] text-[#00A896]'
                                    : 'border-transparent text-slate-400 hover:text-slate-600'
                            }`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                            <span>Cuadrillas en Obra ({DEFAULT_CUADRILLAS.length})</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('skills')}
                            className={`pb-4 px-2 text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                                activeTab === 'skills'
                                    ? 'border-[#00A896] text-[#00A896]'
                                    : 'border-transparent text-slate-400 hover:text-slate-600'
                            }`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            <span>Matriz de Certificaciones</span>
                        </button>
                    </div>

                    {/* CONTENIDO DE PESTAÑA 1: DIRECTORIO DE ESPECIALISTAS */}
                    {activeTab === 'staff' && (
                        <div className="space-y-6">
                            {/* BARRA DE FILTROS */}
                            <div className="bg-[#FFFFFF] p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-4 items-center justify-between">
                                {/* Input de búsqueda */}
                                <div className="relative w-full md:w-80">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Buscar por nombre, email o cuadrilla..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all"
                                    />
                                </div>

                                {/* Selectores de filtro */}
                                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                                    {/* Filtro de Disponibilidad */}
                                    <select
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#00A896]"
                                    >
                                        <option value="todos">Disponibilidad: Todos</option>
                                        <option value="disponible">Solo Disponibles</option>
                                        <option value="en_obra">Solo en Obra</option>
                                    </select>

                                    {/* Filtro de Habilidad */}
                                    <select
                                        value={skillFilter}
                                        onChange={(e) => setSkillFilter(e.target.value)}
                                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-[#00A896]"
                                    >
                                        <option value="todos">Habilidad: Todas</option>
                                        {SKILL_TAGS.map((tag) => (
                                            <option key={tag} value={tag}>
                                                {tag}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* GRID DE TARJETAS DE COLABORADORES */}
                            {filteredStaff.length === 0 ? (
                                <div className="bg-[#FFFFFF] p-12 rounded-2xl border border-slate-200 text-center">
                                    <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
                                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                                        </svg>
                                    </div>
                                    <h3 className="text-base font-bold text-[#0B192C]">No se encontraron colaboradores</h3>
                                    <p className="text-xs text-slate-400 mt-1">Prueba cambiando los términos de búsqueda o filtros.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {filteredStaff.map((colaborador) => {
                                        const isAvailable = colaborador.status === 'disponible';

                                        return (
                                            <div
                                                key={colaborador.id}
                                                className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                                            >
                                                <div>
                                                    {/* Encabezado de la Tarjeta */}
                                                    <div className="flex items-start justify-between gap-3 mb-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#6D28D9] to-violet-400 text-white font-extrabold text-base flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                                                                {colaborador.name.charAt(0)}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <h3 className="font-bold text-[#0B192C] text-sm truncate">
                                                                    {colaborador.name}
                                                                </h3>
                                                                <span className="text-xs font-semibold text-[#00A896] block truncate">
                                                                    {colaborador.role_name}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {/* Badge de Disponibilidad */}
                                                        <span
                                                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                                                                isAvailable
                                                                    ? 'bg-teal-50 text-[#00A896] border-teal-200'
                                                                    : 'bg-violet-50 text-[#6D28D9] border-violet-200'
                                                            }`}
                                                        >
                                                            {isAvailable ? 'Disponible' : 'En Obra'}
                                                        </span>
                                                    </div>

                                                    {/* Información de Contacto y Cuadrilla */}
                                                    <div className="space-y-1.5 py-3 border-y border-slate-100 text-xs text-slate-600">
                                                        <div className="flex items-center gap-2 truncate">
                                                            <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                            </svg>
                                                            <span className="truncate">{colaborador.email}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                                            </svg>
                                                            <span>{colaborador.phone}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2 text-slate-500 font-medium">
                                                            <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                                            </svg>
                                                            <span className="truncate">{colaborador.project}</span>
                                                        </div>
                                                    </div>

                                                    {/* Habilidades Técnicas */}
                                                    <div className="mt-4">
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                                                            Especialidades Técnicas
                                                        </span>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {colaborador.skills.map((skill, sIdx) => (
                                                                <span
                                                                    key={sIdx}
                                                                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 hover:border-[#6D28D9]/40 hover:bg-violet-50 hover:text-[#6D28D9] transition-colors"
                                                                >
                                                                    {skill}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Pie de Tarjeta con Cuadrilla Asignada */}
                                                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                                                    <span className="text-slate-400 font-medium">Frente de Trabajo:</span>
                                                    <span className="font-bold text-[#0B192C]">{colaborador.cuadrilla}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* CONTENIDO DE PESTAÑA 2: CUADRILLAS EN OBRA */}
                    {activeTab === 'cuadrillas' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {DEFAULT_CUADRILLAS.map((cuadrilla) => (
                                    <div
                                        key={cuadrilla.id}
                                        className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                                    >
                                        <div>
                                            <div className="flex items-center justify-between mb-4">
                                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${cuadrilla.badgeColor}`}>
                                                    <span className={`w-2 h-2 rounded-full ${cuadrilla.dotColor}`} />
                                                    {cuadrilla.status}
                                                </span>
                                                <span className="text-xs font-bold text-slate-400">
                                                    {cuadrilla.membersCount} Técnicos
                                                </span>
                                            </div>

                                            <h3 className="text-base font-extrabold text-[#0B192C] mb-1">
                                                {cuadrilla.name}
                                            </h3>

                                            <div className="p-3 bg-slate-50 rounded-xl my-3 border border-slate-100">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                    Líder de Cuadrilla
                                                </span>
                                                <p className="text-xs font-bold text-[#0B192C]">{cuadrilla.leaderName}</p>
                                                <span className="text-[11px] text-[#00A896] font-semibold">{cuadrilla.leaderRole}</span>
                                            </div>

                                            <div className="space-y-2 text-xs text-slate-600">
                                                <div>
                                                    <span className="text-slate-400 font-medium block">Proyecto Activo:</span>
                                                    <span className="font-semibold text-slate-800">{cuadrilla.currentProject}</span>
                                                </div>
                                                <div>
                                                    <span className="text-slate-400 font-medium block">Ubicación de Trabajo:</span>
                                                    <span className="text-slate-600">{cuadrilla.location}</span>
                                                </div>
                                                <div>
                                                    <span className="text-slate-400 font-medium block">Unidad de Transporte:</span>
                                                    <span className="text-slate-600 font-mono text-[11px]">{cuadrilla.vehicle}</span>
                                                </div>
                                            </div>

                                            {/* Integrantes */}
                                            <div className="mt-4 pt-3 border-t border-slate-100">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                                                    Personal en Campo
                                                </span>
                                                <ul className="space-y-1">
                                                    {cuadrilla.technicians.map((t, idx) => (
                                                        <li key={idx} className="text-xs text-slate-700 flex items-center gap-2">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-[#00A896]" />
                                                            {t}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>

                                        {/* Barra de Avance */}
                                        <div className="mt-6 pt-4 border-t border-slate-100">
                                            <div className="flex items-center justify-between text-xs font-bold mb-1">
                                                <span className="text-slate-500">Avance de Obra</span>
                                                <span className="text-[#00A896]">{cuadrilla.progress}%</span>
                                            </div>
                                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-gradient-to-r from-[#00A896] to-teal-400 rounded-full"
                                                    style={{ width: `${cuadrilla.progress}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* CONTENIDO DE PESTAÑA 3: MATRIZ DE CERTIFICACIONES */}
                    {activeTab === 'skills' && (
                        <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
                            <h3 className="text-lg font-bold text-[#0B192C] mb-2">
                                Matriz Oficial de Habilidades y Competencias Técnicas
                            </h3>
                            <p className="text-xs text-slate-500 mb-6">
                                Catálogo de validación técnica conforme a los lineamientos de instalación de telecomunicaciones y domótica en Smart.corp.
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {SKILL_TAGS.map((skill, index) => {
                                    const qualifiedCount = staffList.filter((s) => s.skills.includes(skill)).length;

                                    return (
                                        <div
                                            key={index}
                                            className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center justify-between"
                                        >
                                            <div>
                                                <h4 className="text-xs font-bold text-[#0B192C]">{skill}</h4>
                                                <span className="text-[11px] text-slate-400 font-medium">
                                                    {qualifiedCount} especialistas certificados
                                                </span>
                                            </div>
                                            <span className="px-2 py-1 rounded-md text-[10px] font-extrabold bg-teal-50 text-[#00A896] border border-teal-200">
                                                Vigente
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {/* MODAL PARA NUEVA CUADRILLA */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-[#FFFFFF] rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl">
                        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                            <h3 className="font-bold text-[#0B192C] text-base">Registrar Nueva Cuadrilla</h3>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {modalNotification ? (
                            <div className="py-8 text-center text-sm font-semibold text-[#00A896]">
                                {modalNotification}
                            </div>
                        ) : (
                            <form onSubmit={handleCreateAssignment} className="space-y-4 pt-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                        Nombre de la Cuadrilla
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Ej. Cuadrilla Delta (CCTV)"
                                        required
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-[#00A896]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                        Líder de Cuadrilla
                                    </label>
                                    <select className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-[#00A896]">
                                        {staffList.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name} ({s.role_name})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                                        Proyecto u Obra Asignada
                                    </label>
                                    <select className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-[#00A896]">
                                        <option value="1">SC-2026-001 · CCTV y Fibra Querétaro</option>
                                        <option value="2">SC-2026-002 · Cat6A Torre Insurgentes</option>
                                        <option value="none">Sin obra inmediata (En Base)</option>
                                    </select>
                                </div>

                                <div className="pt-4 flex items-center justify-end gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowModal(false)}
                                        className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        className="px-4 py-2 text-xs font-bold text-white bg-[#00A896] hover:bg-teal-700 rounded-xl shadow-xs cursor-pointer"
                                    >
                                        Guardar Cuadrilla
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
