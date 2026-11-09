import ApplicationLogo from '@/Components/ApplicationLogo';
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link, router } from '@inertiajs/react';
import Sidebar from './Sidebar';
/**
 * Roles y usuarios de respaldo por defecto si aún no han sido inyectados por el controlador
 */
const DEFAULT_ROLES = [
    { id: 1, slug: 'admin_global', name: 'Administrador Global' },
    { id: 2, slug: 'director_operaciones', name: 'Director de Operaciones' },
    { id: 3, slug: 'vendedor', name: 'Vendedor / Ejecutivo Comercial' },
    { id: 4, slug: 'project_manager', name: 'Project Manager' },
    { id: 5, slug: 'encargado_proyecto', name: 'Encargado de Proyecto' },
    { id: 6, slug: 'auditor_proyecto', name: 'Auditor del Proyecto' },
    { id: 7, slug: 'lider_cuadrilla', name: 'Líder de Cuadrilla' },
    { id: 8, slug: 'apoyo_tecnico', name: 'Apoyo Técnico / Campo' },
    { id: 9, slug: 'almacen', name: 'Almacén' },
];

const DEFAULT_USERS = [
    {
        id: 1,
        name: 'Jorge Yussel Núñez',
        email: 'admin@smartcorp.mx',
        roles: [{ id: 1, name: 'Administrador Global' }],
        skills: ['Arquitectura Cloud', 'PostgreSQL 16', 'Laravel 12', 'Seguridad RBAC'],
    },
    {
        id: 2,
        name: 'Darwin Bernal Martínez',
        email: 'darwin.bernal@smartcorp.mx',
        roles: [{ id: 5, name: 'Encargado de Proyecto' }],
        skills: ['Fibra Óptica', 'Cableado Panduit', 'Control Documental IMAP', 'Kanban Maestro'],
    },
    {
        id: 3,
        name: 'Alejandro Morelos Zaragoza González',
        email: 'alejandro.morelos@smartcorp.mx',
        roles: [{ id: 6, name: 'Auditor del Proyecto' }],
        skills: ['Auditoría Técnica', 'Norma TIA-568', 'Certificación Fluke', 'CCTV Hikvision'],
    },
    {
        id: 4,
        name: 'Carlos Mendoza Silva',
        email: 'carlos.mendoza@smartcorp.mx',
        roles: [{ id: 4, name: 'Project Manager' }],
        skills: ['Supervisión de Obra', 'Presupuestos BOM', 'Lutron', 'Control de Cuadrillas'],
    },
    {
        id: 5,
        name: 'Mariana Ríos Flores',
        email: 'mariana.rios@smartcorp.mx',
        roles: [{ id: 3, name: 'Vendedor / Ejecutivo Comercial' }],
        skills: ['Preventa', 'HubSpot CRM v3', 'Cotizaciones SAP B1', 'Cierre Comercial'],
    },
];

/**
 * Componente Principal: Panel de Administración Global (UI 5.1)
 */
export default function Welcome({ users = null, roles = null, auth = null }) {
    // Pestaña activa ('connections' | 'rbac' | 'directory')
    const [activeTab, setActiveTab] = useState('connections');

    // Menú lateral colapsable para dispositivos móviles
    const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);

    // Estados para llamadas asíncronas y operaciones en curso
    const [updatingUserId, setUpdatingUserId] = useState(null);
    const [updatedUsers, setUpdatedUsers] = useState({});

    useEffect(() => {
        setUpdatedUsers({});
    }, [users]);
    const [isSyncingIMAP, setIsSyncingIMAP] = useState(false);
    const [isSyncingHubSpot, setIsSyncingHubSpot] = useState(false);

    // Notificación flotante temporal (Toast)
    const [toast, setToast] = useState({
        show: false,
        type: 'success', // 'success' | 'error'
        title: '',
        message: '',
    });

    // Auto-cierre del Toast tras 4.5 segundos
    useEffect(() => {
        if (!toast.show) return;
        const timer = setTimeout(() => {
            setToast((prev) => ({ ...prev, show: false }));
        }, 4500);
        return () => clearTimeout(timer);
    }, [toast.show]);

    const showToast = (type, title, message) => {
        setToast({
            show: true,
            type,
            title,
            message,
        });
    };

    const hideToast = () => {
        setToast((prev) => ({ ...prev, show: false }));
    };

    // Normalizar datos de usuarios y roles
    const roleList = Array.isArray(roles) ? roles : (roles?.data || DEFAULT_ROLES);

    const userList = (Array.isArray(users) ? users : (users?.data || DEFAULT_USERS)).map(
        (u, idx) => ({
            ...u,
            ...updatedUsers[u.id],
            skills: u.skills || (DEFAULT_USERS[idx % DEFAULT_USERS.length]?.skills || ['Cableado Estructurado', 'CCTV']),
        })
    );

    // Usuario logueado en la sesión
    const currentUser = updatedUsers[auth?.user?.id] || auth?.user || {
        name: 'Administrador Global',
        email: 'admin@smartcorp.mx',
        roles: [{ name: 'Dirección de Operaciones' }],
    };

    const canManageRoles = Boolean(currentUser.is_active && currentUser.role_slugs?.includes('admin_global'));

    const handleRoleChange = async (user, roleId, checked) => {
        if (updatingUserId !== null || !canManageRoles) return;
        const currentIds = (user.roles || []).map((role) => role.id);
        const roleIds = checked
            ? [...currentIds, roleId]
            : currentIds.filter((id) => id !== roleId);

        setUpdatingUserId(user.id);

        try {
            const { data } = await axios.patch(`/api/v1/users/${user.id}/role`, { role_ids: roleIds });
            setUpdatedUsers((previous) => ({ ...previous, [user.id]: data.data }));
            showToast('success', 'Roles actualizados', data.message);
        } catch (error) {
            const validationError = Object.values(error.response?.data?.errors || {}).flat()[0];
            showToast(
                'error',
                'Error al actualizar roles',
                validationError || error.response?.data?.message || 'No fue posible actualizar los roles del usuario.'
            );
        } finally {
            setUpdatingUserId(null);
        }
    };

    // Detonación del Worker IMAP vía Inertia router.post
    const handleTriggerIMAP = () => {
        setIsSyncingIMAP(true);

        router.post(
            '/api/v1/integrations/imap/trigger-sync',
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    showToast(
                        'success',
                        'Sincronización IMAP Iniciada (200 OK)',
                        'El proceso de sincronización inició correctamente. El Worker IMAP procesará y clasificará los correos en segundo plano.'
                    );
                },
                onError: (err) => {
                    showToast(
                        'error',
                        'Error al Detonar Worker IMAP',
                        err?.message ||
                            'Verifica que cuentes con permisos de Administrador Global y conexión al servidor IMAP.'
                    );
                },
                onFinish: () => setIsSyncingIMAP(false),
            }
        );
    };

    // Detonación de sincronización HubSpot CRM vía Inertia router.post
    const handleTriggerHubSpot = () => {
        setIsSyncingHubSpot(true);

        router.post(
            '/api/v1/integrations/hubspot/trigger-sync',
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    showToast(
                        'success',
                        'Sincronización HubSpot Iniciada (200 OK)',
                        'El proceso de sincronización inició correctamente. Los negocios comerciales ganados se sincronizarán con el sistema.'
                    );
                },
                onError: (err) => {
                    showToast(
                        'error',
                        'Error al Sincronizar HubSpot',
                        err?.message ||
                            'Verifica que cuentes con permisos de Administrador Global y credenciales de HubSpot.'
                    );
                },
                onFinish: () => setIsSyncingHubSpot(false),
            }
        );
    };

    // Elementos del menú del Sidebar según UI 1.1
    const sidebarNavItems = [
        {
            name: 'Dashboard',
            href: '/dashboard',
            active: true,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
                    />
                </svg>
            ),
        },
        {
            name: 'Proyectos',
            href: '/proyectos',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
                    />
                </svg>
            ),
        },
        {
            name: 'Equipo operativo',
            href: '/equipo',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                </svg>
            ),
        },
        {
            name: 'Documentos',
            href: '/workspace/documentos',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                </svg>
            ),
        },
        {
            name: 'Reportes ejecutivos',
            href: '/reportes',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                    />
                </svg>
            ),
        },
        {
            name: 'Configuración',
            href: '/configuracion',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37.996.608 2.296.07 2.572-1.065z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
            ),
        },
    ];

    return (
        <div className="min-h-screen flex bg-[#F8FAFC] font-sans text-[#0B192C]">
            {/* NOTIFICACIÓN TIPO TOAST (ALERTA VERDE / SMART TEAL EN LA ESQUINA TRAS 200 OK) */}
            {toast.show && (
                <div className="fixed top-6 right-6 z-50 max-w-sm w-full transition-all duration-300 ease-out transform translate-y-0 opacity-100">
                    <div
                        className={`rounded-2xl p-4 shadow-xl border bg-[#FFFFFF] flex items-start gap-3.5 ${
                            toast.type === 'success'
                                ? 'border-[#00A896]/40 shadow-[#00A896]/10 ring-1 ring-[#00A896]/20'
                                : 'border-red-300 shadow-red-950/10'
                        }`}
                    >
                        <div
                            className={`p-2 rounded-xl shrink-0 ${
                                toast.type === 'success'
                                    ? 'bg-[#00A896]/15 text-[#00A896]'
                                    : 'bg-red-50 text-red-600'
                            }`}
                        >
                            {toast.type === 'success' ? (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                            ) : (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            )}
                        </div>

                        <div className="flex-1 min-w-0 pt-0.5">
                            <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="w-2 h-2 rounded-full bg-[#00A896] inline-block animate-pulse" />
                                <h4 className="text-sm font-bold text-[#0B192C]">{toast.title}</h4>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">{toast.message}</p>
                        </div>

                        <button
                            type="button"
                            onClick={hideToast}
                            className="text-slate-400 hover:text-[#0B192C] p-1 rounded-lg transition-colors shrink-0 cursor-pointer"
                            aria-label="Cerrar notificación"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}

            {/* OVERLAY PARA MÓVILES */}
            {isSidebarMobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/50 lg:hidden"
                    onClick={() => setIsSidebarMobileOpen(false)}
                />
            )}

            {/* SIDEBAR FIJO (250px) - Deep Corporate Navy (#0B192C) */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 w-[250px] bg-[#0B192C] text-slate-200 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 ${
                    isSidebarMobileOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div>
                    {/* Logotipo Smart.corp */}
                    <div className="h-20 px-6 flex items-center gap-3 border-b border-slate-800">
                        <Link href="/" aria-label="Smart.corp: inicio" className="rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00A896]">
                            <ApplicationLogo variant="dark" tagline />
                        </Link>
                    </div>

                    {/* Menú de Enlaces UI 1.1 */}
                    <nav className="p-4 space-y-1.5">
                        {sidebarNavItems.map((item) => {
                            const isDashboard = item.name === 'Dashboard';
                            return (
                                <Link
                                    key={item.name}
                                    href={item.href}
                                    onClick={item.onClick}
                                    className={`flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                                        isDashboard
                                            ? 'bg-[#00A896] text-white shadow-sm'
                                            : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                    }`}
                                >
                                    <span className={isDashboard ? 'text-white' : 'text-slate-400'}>
                                        {item.icon}
                                    </span>
                                    <span>{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                {/* Pie del Sidebar: Usuario / Permiso */}
                <div className="p-4 border-t border-slate-800 bg-[#091424]">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#6D28D9] text-white flex items-center justify-center font-bold text-xs shadow-inner">
                            {currentUser.name?.charAt(0) || 'A'}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
                            <span className="text-[10px] text-[#00A896] font-medium block truncate">
                                Admin Global (Nivel 5)
                            </span>
                        </div>
                    </div>
                </div>
            </aside>

            {/* ÁREA PRINCIPAL DE CONTENIDO (bg-[#F8FAFC]) */}
            <div className="flex-1 flex flex-col min-w-0 lg:pl-[250px]">
                {/* BARRA SUPERIOR (TOPBAR) */}
                <header className="h-16 bg-[#FFFFFF] border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    {/* Botón hamburguesa móvil + Breadcrumb */}
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsSidebarMobileOpen(true)}
                            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <nav className="flex items-center text-xs text-slate-500 font-medium">
                            <Link href="/" className="hover:text-[#00A896] transition-colors">
                                Inicio
                            </Link>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#0B192C] font-semibold">Administración Global</span>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#00A896] font-bold">
                                {activeTab === 'connections' && 'Conexiones y Sincronización'}
                                {activeTab === 'rbac' && 'Gestión de Roles (RBAC)'}
                                {activeTab === 'directory' && 'Directorio y Habilidades'}
                            </span>
                        </nav>
                    </div>

                    {/* Notificaciones y Avatar */}
                    <div className="flex items-center gap-4">
                        {/* Ícono de notificaciones con badge */}
                        <button
                            type="button"
                            className="relative p-2 rounded-xl text-slate-500 hover:text-[#0B192C] hover:bg-slate-100 transition-colors"
                            title="Notificaciones"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                                />
                            </svg>
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#00A896] ring-2 ring-white"></span>
                        </button>

                        <div className="h-6 w-px bg-slate-200" />

                        {/* Avatar del Usuario */}
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#6D28D9]/10 text-[#6D28D9] font-bold text-xs flex items-center justify-center border border-[#6D28D9]/20">
                                {currentUser.name?.charAt(0) || 'U'}
                            </div>
                            <span className="text-xs font-bold text-[#0B192C] hidden sm:inline">
                                {currentUser.name}
                            </span>
                        </div>
                    </div>
                </header>

                {/* CONTENIDO PRINCIPAL */}
                <main className="p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
                    {/* Encabezado Principal */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00A896]/10 border border-[#00A896]/20 text-[#00A896] text-xs font-bold uppercase tracking-wider mb-2">
                                <span className="w-2 h-2 rounded-full bg-[#00A896]" />
                                <span>UI 5.1 · Consola Maestra de Operaciones</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                Panel de Administración Global
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">
                                Control de accesos RBAC, integraciones externas automatizadas y directorio de cuadrillas.
                            </p>
                        </div>

                        {/* Atajos rápidos hacia módulos operativos */}
                        <div className="flex items-center gap-2">
                            <Link
                                href="/dashboard"
                                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FFFFFF] border border-slate-200 text-[#0B192C] hover:border-[#00A896] hover:text-[#00A896] shadow-2xs transition-all"
                            >
                                Dashboard Ops →
                            </Link>
                            <Link
                                href="/workspace/documentos"
                                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FFFFFF] border border-slate-200 text-[#0B192C] hover:border-[#6D28D9] hover:text-[#6D28D9] shadow-2xs transition-all"
                            >
                                Ingesta IMAP →
                            </Link>
                        </div>
                    </div>

                    {/* MENÚ DE PESTAÑAS (TABS) CON useState */}
                    <div className="border-b border-slate-200 flex gap-2 sm:gap-4 overflow-x-auto pb-px">
                        <button
                            type="button"
                            onClick={() => setActiveTab('connections')}
                            className={`pb-3 px-3 text-sm font-bold border-b-2 transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                                activeTab === 'connections'
                                    ? 'border-[#00A896] text-[#00A896]'
                                    : 'border-transparent text-slate-500 hover:text-[#0B192C]'
                            }`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                            <span>Conexiones y Sincronización</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('rbac')}
                            className={`pb-3 px-3 text-sm font-bold border-b-2 transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                                activeTab === 'rbac'
                                    ? 'border-[#00A896] text-[#00A896]'
                                    : 'border-transparent text-slate-500 hover:text-[#0B192C]'
                            }`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                                />
                            </svg>
                            <span>Gestión de Roles (RBAC)</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('directory')}
                            className={`pb-3 px-3 text-sm font-bold border-b-2 transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                                activeTab === 'directory'
                                    ? 'border-[#00A896] text-[#00A896]'
                                    : 'border-transparent text-slate-500 hover:text-[#0B192C]'
                            }`}
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                />
                            </svg>
                            <span>Directorio y Habilidades</span>
                        </button>
                    </div>

                    {/* ======================================================== */}
                    {/* PESTAÑA 1: CONEXIONES Y SINCRONIZACIÓN                    */}
                    {/* ======================================================== */}
                    {activeTab === 'connections' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Tarjeta 1: Worker IMAP */}
                            <div className="bg-[#FFFFFF] rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="p-3 rounded-xl bg-violet-50 text-[#6D28D9]">
                                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                                />
                                            </svg>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                                            Worker Activo
                                        </span>
                                    </div>

                                    <h3 className="text-lg font-bold text-[#0B192C]">
                                        Extracción Automática de Correo (IMAP)
                                    </h3>
                                    <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                                        Escanea los correos entrantes del buzón corporativo de proyectos, extrae archivos adjuntos (planos, memorias, presupuestos) e ingesta documentos a la bandeja no clasificada.
                                    </p>

                                    <div className="mt-4 p-3 rounded-xl bg-slate-50 text-xs text-slate-600 space-y-1">
                                        <div className="flex justify-between">
                                            <span>Protocolo:</span>
                                            <span className="font-semibold text-[#0B192C]">IMAP SSL (Puerto 993)</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>Frecuencia cron:</span>
                                            <span className="font-semibold text-[#0B192C]">Cada 5 minutos</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <span className="text-xs text-slate-400 font-mono">
                                        /api/v1/integrations/imap/trigger-sync
                                    </span>
                                    <button
                                        type="button"
                                        disabled={isSyncingIMAP}
                                        onClick={handleTriggerIMAP}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-[#00A896] hover:bg-teal-700 active:bg-teal-800 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        {isSyncingIMAP ? (
                                            <>
                                                <svg
                                                    className="w-4 h-4 animate-spin text-white"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <circle
                                                        className="opacity-25"
                                                        cx="12"
                                                        cy="12"
                                                        r="10"
                                                        stroke="currentColor"
                                                        strokeWidth="4"
                                                    />
                                                    <path
                                                        className="opacity-75"
                                                        fill="currentColor"
                                                        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                                                    />
                                                </svg>
                                                <span>Detonando Worker...</span>
                                            </>
                                        ) : (
                                            <>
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
                                                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                                    />
                                                </svg>
                                                <span>Detonar Worker IMAP</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>

                            {/* Tarjeta 2: Sincronización HubSpot CRM API */}
                            <div className="bg-[#FFFFFF] rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
                                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                                                />
                                            </svg>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                                            API v3 Conectada
                                        </span>
                                    </div>

                                    <h3 className="text-lg font-bold text-[#0B192C]">
                                        Sincronización HubSpot CRM API
                                    </h3>
                                    <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                                        Importa automáticamente negocios comerciales cuando avanzan a la etapa de <strong className="text-[#0B192C]">Ganado Ejecución</strong>, extrayendo folios, montos y propietarios para coordinar con SAP.
                                    </p>

                                    <div className="mt-4 p-3 rounded-xl bg-slate-50 text-xs text-slate-600 space-y-1">
                                        <div className="flex justify-between">
                                            <span>Trigger comercial:</span>
                                            <span className="font-semibold text-[#0B192C]">Ganado Ejecución</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span>Mapeo estricto:</span>
                                            <span className="font-semibold text-[#0B192C]">HubSpot ID + SAP ID</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <span className="text-xs text-slate-400 font-mono">
                                        /api/v1/integrations/hubspot/trigger-sync
                                    </span>
                                    <button
                                        type="button"
                                        disabled={isSyncingHubSpot}
                                        onClick={handleTriggerHubSpot}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-[#00A896] hover:bg-teal-700 active:bg-teal-800 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        {isSyncingHubSpot ? (
                                            <>
                                                <svg
                                                    className="w-4 h-4 animate-spin text-white"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <circle
                                                        className="opacity-25"
                                                        cx="12"
                                                        cy="12"
                                                        r="10"
                                                        stroke="currentColor"
                                                        strokeWidth="4"
                                                    />
                                                    <path
                                                        className="opacity-75"
                                                        fill="currentColor"
                                                        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                                                    />
                                                </svg>
                                                <span>Sincronizando HubSpot...</span>
                                            </>
                                        ) : (
                                            <>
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
                                                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                                    />
                                                </svg>
                                                <span>Sincronizar HubSpot API</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ======================================================== */}
                    {/* PESTAÑA 2: GESTIÓN DE ROLES (RBAC)                       */}
                    {/* ======================================================== */}
                    {activeTab === 'rbac' && (
                        <div className="bg-[#FFFFFF] rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg font-bold text-[#0B192C]">
                                        Control de Acceso Basado en Roles (RBAC)
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Asigna permisos de acuerdo a la jerarquía operativa de Smart.corp.
                                    </p>
                                </div>
                                <span className="text-xs font-semibold px-3 py-1 bg-slate-100 text-[#0B192C] rounded-lg">
                                    {userList.length} usuarios registrados
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                                            <th scope="col" className="py-4 px-6">
                                                Nombre
                                            </th>
                                            <th scope="col" className="py-4 px-6">
                                                Email
                                            </th>
                                            <th scope="col" className="py-4 px-6 min-w-[260px]">
                                                Roles del Sistema
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-sm">
                                        {userList.map((user) => {
                                            const isUpdating = updatingUserId === user.id;
                                            const currentRoleIds = (user.roles || []).map((role) => role.id);

                                            return (
                                                <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                                                    <td className="py-4 px-6">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-9 h-9 rounded-full bg-violet-50 text-[#6D28D9] font-bold text-xs flex items-center justify-center border border-violet-100 shrink-0">
                                                                {user.name?.charAt(0) || 'U'}
                                                            </div>
                                                            <div>
                                                                <span className="font-semibold text-[#0B192C] block">
                                                                    {user.name}
                                                                </span>
                                                                <span className="text-xs text-slate-400">ID #{user.id}</span>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="py-4 px-6 text-slate-600 font-mono text-xs">
                                                        {user.email}
                                                    </td>

                                                    <td className="py-4 px-6">
                                                        <div className="flex items-center gap-2">
                                                            <fieldset
                                                                disabled={updatingUserId !== null || !canManageRoles}
                                                                className="grid gap-2 disabled:opacity-60"
                                                            >
                                                                <legend className="sr-only">Roles de {user.name}</legend>
                                                                {roleList.map((role) => (
                                                                    <label key={role.id} className="flex items-center gap-2 text-sm text-[#0B192C]">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={currentRoleIds.includes(role.id)}
                                                                            onChange={(event) => handleRoleChange(user, role.id, event.target.checked)}
                                                                            className="rounded border-slate-300 text-[#00A896] focus:ring-[#00A896]"
                                                                        />
                                                                        {role.name}
                                                                    </label>
                                                                ))}
                                                            </fieldset>
                                                            {isUpdating && (
                                                                <span className="w-4 h-4 border-2 border-[#00A896] border-t-transparent rounded-full animate-spin shrink-0" />
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ======================================================== */}
                    {/* PESTAÑA 3: DIRECTORIO Y HABILIDADES                     */}
                    {/* ======================================================== */}
                    {activeTab === 'directory' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {userList.map((user) => {
                                const roleName = user.roles?.map((role) => role.name).join(', ') || 'Sin roles asignados';

                                return (
                                    <div
                                        key={user.id}
                                        className="bg-[#FFFFFF] rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                                    >
                                        <div>
                                            {/* Cabecera de Tarjeta de Perfil */}
                                            <div className="flex items-center gap-3.5 mb-4">
                                                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#6D28D9] to-violet-400 text-white font-extrabold text-base flex items-center justify-center shadow-sm shrink-0">
                                                    {user.name?.charAt(0) || 'U'}
                                                </div>
                                                <div className="min-w-0">
                                                    <h4 className="font-bold text-[#0B192C] text-base truncate">
                                                        {user.name}
                                                    </h4>
                                                    <span className="text-xs font-semibold text-[#00A896] block truncate">
                                                        {roleName}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="text-xs text-slate-500 mb-4 pb-3 border-b border-slate-100 flex items-center gap-1.5 truncate">
                                                <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                </svg>
                                                <span className="truncate">{user.email}</span>
                                            </div>

                                            {/* Habilidades Técnicas (Badges) */}
                                            <div>
                                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                                                    Habilidades y Certificaciones
                                                </span>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {user.skills?.map((skill, sIdx) => (
                                                        <span
                                                            key={sIdx}
                                                            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-[#0B192C] border border-slate-200/80 hover:border-[#6D28D9]/40 hover:bg-violet-50 hover:text-[#6D28D9] transition-colors"
                                                        >
                                                            {skill}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Pie de Tarjeta */}
                                        <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                                            <span>Estado: Activo</span>
                                            <span className="text-[#00A896] font-semibold">Disponible</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
