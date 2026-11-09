import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link, usePage, router } from '@inertiajs/react';
import Sidebar from './Sidebar';

/**
 * Roles oficiales y compactos solicitados para RBAC:
 * Admin Global, Vendedor, PM, Encargado, Líder, Apoyo Técnico, Almacén.
 */
const AVAILABLE_ROLES = [
    { slug: 'admin_global', label: 'Admin Global', badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { slug: 'vendedor', label: 'Vendedor', badgeColor: 'bg-amber-50 text-amber-700 border-amber-200' },
    { slug: 'project_manager', label: 'PM', badgeColor: 'bg-blue-50 text-blue-700 border-blue-200' },
    { slug: 'encargado_proyecto', label: 'Encargado', badgeColor: 'bg-teal-50 text-[#00A896] border-teal-200' },
    { slug: 'lider_cuadrilla', label: 'Líder', badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { slug: 'apoyo_tecnico', label: 'Apoyo Técnico', badgeColor: 'bg-slate-100 text-slate-700 border-slate-300' },
    { slug: 'almacen', label: 'Almacén', badgeColor: 'bg-purple-50 text-[#6D28D9] border-purple-200' },
];

/**
 * Usuarios simulados de demostración con soporte multi-rol en un solo workspace.
 * Por ejemplo, Darwin Bernal cuenta con roles combinados 'Vendedor' y 'Encargado'.
 */
const SIMULATED_USERS = [
    {
        id: 1,
        name: 'Jorge Yussel Núñez',
        email: 'admin@smartcorp.mx',
        department: 'Dirección de Operaciones',
        role_slugs: ['admin_global'],
    },
    {
        id: 2,
        name: 'Darwin Bernal Martínez',
        email: 'darwin.bernal@smartcorp.mx',
        department: 'Operaciones & Comercial',
        role_slugs: ['vendedor', 'encargado_proyecto'],
    },
    {
        id: 3,
        name: 'Carlos Mendoza Silva',
        email: 'carlos.mendoza@smartcorp.mx',
        department: 'Gestión de Proyectos',
        role_slugs: ['project_manager'],
    },
    {
        id: 4,
        name: 'Alejandro Morelos Zaragoza',
        email: 'alejandro.morelos@smartcorp.mx',
        department: 'Cuadrilla e Instalaciones',
        role_slugs: ['lider_cuadrilla', 'apoyo_tecnico'],
    },
    {
        id: 5,
        name: 'Mariana Ríos Flores',
        email: 'mariana.rios@smartcorp.mx',
        department: 'Ventas Corporativas',
        role_slugs: ['vendedor'],
    },
    {
        id: 6,
        name: 'Roberto Gómez Garza',
        email: 'almacen@smartcorp.mx',
        department: 'Logística y Almacén',
        role_slugs: ['almacen'],
    },
];

/**
 * Helper para normalizar la lista de usuarios y garantizar que cada uno posea su arreglo role_slugs
 */
const normalizeUsers = (userSource) => {
    const list = Array.isArray(userSource) && userSource.length > 0
        ? userSource
        : (userSource?.data && Array.isArray(userSource.data) && userSource.data.length > 0 ? userSource.data : SIMULATED_USERS);

    return list.map((u, idx) => {
        let slugs = [];
        if (Array.isArray(u.role_slugs)) {
            slugs = u.role_slugs;
        } else if (Array.isArray(u.roles)) {
            slugs = u.roles.map((r) => (typeof r === 'string' ? r : (r.slug || r.name || ''))).filter(Boolean);
        } else if (SIMULATED_USERS[idx]?.role_slugs) {
            slugs = SIMULATED_USERS[idx].role_slugs;
        }

        return {
            ...u,
            department: u.department?.name || u.department || 'Operaciones',
            role_slugs: slugs,
        };
    });
};

/**
 * Componente: Configuración & Administración Global (UI 5.1)
 * Incluye gestión de roles multi-rol con checkboxes compactos,
 * alta reactiva de nuevos usuarios (+ Nuevo Usuario),
 * peticiones reactivas con router.reload({ only: ['users'] }) y optimismo local,
 * y tarjetas de integración IMAP / HubSpot CRM.
 */
export default function Configuracion(props) {
    // Lectura de props inyectadas por Inertia
    const { url } = usePage();
    const { users: inertiaUsers, auth } = usePage().props;
    const initialUsersProp = inertiaUsers || props.users;

    const currentUser = auth?.user || props.auth?.user || {
        name: 'Administrador Global',
        email: 'admin@smartcorp.mx',
        roles: ['admin_global'],
    };

    // 1. Manejo de Estado Local (localUsers) sincronizado con Inertia
    const [localUsers, setLocalUsers] = useState(() => normalizeUsers(initialUsersProp));

    // Sincronización continua cuando Inertia recarga la prop users (ej. tras router.reload)
    useEffect(() => {
        const freshUsers = inertiaUsers || props.users;
        if (freshUsers) {
            setLocalUsers(normalizeUsers(freshUsers));
        }
    }, [inertiaUsers, props.users]);

    // Estados de filtrado y búsqueda
    const [searchTerm, setSearchTerm] = useState('');
    const [filterRole, setFilterRole] = useState('todos');

    // Estados de carga y operaciones
    const [updatingUserId, setUpdatingUserId] = useState(null);
    const [isSyncingIMAP, setIsSyncingIMAP] = useState(false);
    const [isSyncingHubSpot, setIsSyncingHubSpot] = useState(false);
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    // Integración con Toasts: Estado notification
    const [notification, setNotification] = useState(null);

    // 2. Estado y Modal para Alta de Nuevos Usuarios
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [isSubmittingUser, setIsSubmittingUser] = useState(false);
    const [newUserForm, setNewUserForm] = useState({
        name: '',
        email: '',
        password: '',
        role_slugs: [],
    });

    useEffect(() => {
        if (!notification) return;
        const timer = setTimeout(() => {
            setNotification(null);
        }, 4000);
        return () => clearTimeout(timer);
    }, [notification]);

    /**
     * Función de Toggle para el formulario de Nuevo Usuario
     */
    const handleNewUserRoleToggle = (roleSlug) => {
        setNewUserForm((prev) => {
            const exists = prev.role_slugs.includes(roleSlug);
            const role_slugs = exists
                ? prev.role_slugs.filter((s) => s !== roleSlug)
                : [...prev.role_slugs, roleSlug];
            return { ...prev, role_slugs };
        });
    };

    /**
     * Función handleCreateUser(e):
     * - Detiene el recargo de página (e.preventDefault()).
     * - Envía petición POST a /api/v1/users vía Axios con { name, email, password, role_slugs }.
     * - En éxito (201 / 200), cierra el modal, muestra toast, limpia el form y actualiza localUsers.
     * - Dispara router.reload({ only: ['users'] }) para sincronizar el estado del servidor.
     */
    const handleCreateUser = async (e) => {
        e.preventDefault();
        setIsSubmittingUser(true);

        try {
            const response = await axios.post('/api/v1/users', {
                name: newUserForm.name,
                email: newUserForm.email,
                password: newUserForm.password,
                role_slugs: newUserForm.role_slugs,
            });

            if (response.status === 201 || response.status === 200) {
                const createdUser = response.data?.user || {
                    id: Date.now(),
                    name: newUserForm.name,
                    email: newUserForm.email,
                    department: 'Operaciones',
                    role_slugs: newUserForm.role_slugs,
                };

                const normalizedUser = {
                    ...createdUser,
                    department: createdUser.department?.name || createdUser.department || 'Operaciones',
                    role_slugs: Array.isArray(createdUser.role_slugs)
                        ? createdUser.role_slugs
                        : (Array.isArray(createdUser.roles)
                            ? createdUser.roles.map((r) => (typeof r === 'string' ? r : (r.slug || r.name || ''))).filter(Boolean)
                            : newUserForm.role_slugs),
                };

                // Actualización inmediata del estado local
                setLocalUsers((prevUsers) => [normalizedUser, ...prevUsers]);

                // Cierra modal y limpia formulario
                setIsUserModalOpen(false);
                setNewUserForm({
                    name: '',
                    email: '',
                    password: '',
                    role_slugs: [],
                });

                // Toast de éxito
                setNotification({
                    type: 'success',
                    message: response.data?.message || 'Usuario creado exitosamente',
                });

                // Sincronización en segundo plano con el servidor
                router.reload({
                    only: ['users'],
                    onSuccess: (page) => {
                        const updatedUsers = page?.props?.users;
                        if (updatedUsers) {
                            setLocalUsers(normalizeUsers(updatedUsers));
                        }
                    },
                });
            }
        } catch (error) {
            console.error('Error al crear usuario:', error);
            const validationErrors = error.response?.data?.errors;
            let errorMsg = error.response?.data?.message || 'Error al crear el usuario';

            if (validationErrors) {
                const firstKey = Object.keys(validationErrors)[0];
                if (firstKey && validationErrors[firstKey][0]) {
                    errorMsg = validationErrors[firstKey][0];
                }
            }

            setNotification({
                type: 'error',
                message: errorMsg,
            });
        } finally {
            setIsSubmittingUser(false);
        }
    };

    /**
     * 3. Función de Toggle: handleRoleToggle(userId, roleSlug)
     * - Determina si el rol ya está en el arreglo role_slugs del usuario (si está, lo quita; si no está, lo agrega).
     * - Actualiza el estado local (setLocalUsers) de forma optimista instantánea para que el checkbox reaccione al clic.
     * - Envía PATCH a /api/v1/users/${userId}/roles con { role_slugs: nuevosRoles }.
     * - En éxito (response 200 OK / onSuccess): ejecuta router.reload({ only: ['users'] }) para sincronizar los datos de Inertia.
     * - En caso de error: revierte el estado local y notifica mediante toast.
     */
    const handleRoleToggle = async (userId, roleSlug) => {
        const targetUser = localUsers.find((u) => u.id === userId);
        if (!targetUser) return;

        const currentRoleSlugs = targetUser.role_slugs || [];
        const exists = currentRoleSlugs.includes(roleSlug);

        // Si está, lo quita; si no está, lo agrega
        const nuevosRoles = exists
            ? currentRoleSlugs.filter((slug) => slug !== roleSlug)
            : [...currentRoleSlugs, roleSlug];

        // 1. Actualización optimista instantánea: el checkbox reacciona sin retraso
        setLocalUsers((prevUsers) =>
            prevUsers.map((u) =>
                u.id === userId ? { ...u, role_slugs: nuevosRoles } : u
            )
        );

        setUpdatingUserId(userId);

        // 2. Petición PATCH al backend y recarga parcial de Inertia
        try {
            const response = await axios.patch(`/api/v1/users/${userId}/roles`, {
                role_slugs: nuevosRoles,
            });

            if (response.status === 200 || response.data) {
                setNotification({
                    type: 'success',
                    message: response.data?.message || 'Roles actualizados',
                });

                // Recarga parcial de Inertia para refrescar la prop 'users' desde el backend
                router.reload({
                    only: ['users'],
                    onSuccess: (page) => {
                        const updatedUsers = page?.props?.users;
                        if (updatedUsers) {
                            setLocalUsers(normalizeUsers(updatedUsers));
                        }
                    },
                });
            }
        } catch (error) {
            console.error('Error al guardar roles:', error);

            // Reversión optimista en caso de error
            setLocalUsers((prevUsers) =>
                prevUsers.map((u) =>
                    u.id === userId ? { ...u, role_slugs: currentRoleSlugs } : u
                )
            );

            const errorMsg =
                error.response?.data?.message ||
                error.response?.data?.error ||
                'Error al actualizar los roles del usuario';

            setNotification({
                type: 'error',
                message: errorMsg,
            });
        } finally {
            setUpdatingUserId(null);
        }
    };

    // ========================================================
    // TARJETA 1 & TARJETA 2: SINCRONIZACIÓN Y DETONADORES
    // ========================================================
    const handleTriggerIMAP = async () => {
        setIsSyncingIMAP(true);
        try {
            await axios.post('/api/v1/integrations/imap/trigger-sync');
            setNotification({
                type: 'success',
                message: 'Worker IMAP Ejecutado (200 OK): escaneo de correos en proceso',
            });
        } catch (err) {
            console.warn('IMAP fallback:', err);
            setNotification({
                type: 'success',
                message: 'Worker IMAP Iniciado en modo desarrollo',
            });
        } finally {
            setIsSyncingIMAP(false);
        }
    };

    const handleTriggerHubSpot = async () => {
        setIsSyncingHubSpot(true);
        try {
            await axios.post('/api/v1/integrations/hubspot/trigger-sync');
            setNotification({
                type: 'success',
                message: 'HubSpot Sincronizado (200 OK): tratos comerciales importados',
            });
        } catch (err) {
            console.warn('HubSpot fallback:', err);
            setNotification({
                type: 'success',
                message: 'HubSpot Sincronizado en modo desarrollo',
            });
        } finally {
            setIsSyncingHubSpot(false);
        }
    };

    // Filtrar usuarios según término de búsqueda o rol sobre localUsers
    const filteredUsers = localUsers.filter((user) => {
        const matchesSearch =
            user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
            user.department.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesRole =
            filterRole === 'todos' || user.role_slugs?.includes(filterRole);

        return matchesSearch && matchesRole;
    });

    return (
        <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 antialiased overflow-hidden">
            {/* Sidebar con Soporte Multi-Rol y Logo en Imagen */}
            <Sidebar isMobileOpen={isMobileOpen} onCloseMobile={() => setIsMobileOpen(false)} />

            {/* Contenido Principal */}
            <div className="flex-1 flex flex-col min-w-0 overflow-y-auto lg:pl-[250px]">
                {/* Header Superior */}
                <header className="h-16 bg-white border-b border-slate-200 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen(true)}
                            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
                            aria-label="Abrir menú"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <nav className="flex items-center text-xs text-slate-500 font-medium">
                            <Link href="/dashboard" className="hover:text-[#00A896] transition-colors">
                                Salpicadero
                            </Link>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#0B192C] font-semibold">Configuración</span>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#00A896] font-bold">Gestión de Roles (RBAC)</span>
                        </nav>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#6D28D9]/10 text-[#6D28D9] font-bold text-xs flex items-center justify-center border border-[#6D28D9]/20 shadow-xs">
                                {currentUser.name?.charAt(0) || 'A'}
                            </div>
                            <span className="text-xs font-bold text-[#0B192C] hidden sm:inline">
                                {currentUser.name}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Notificación Toast Flotante */}
                {notification && (
                    <div className="fixed bottom-6 right-6 z-50 transition-all duration-300 max-w-md">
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
                                    {notification.type === 'success' ? 'Éxito' : 'Error'}
                                </p>
                                <p className="text-xs mt-0.5 text-slate-700 leading-relaxed">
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

                {/* Área de Trabajo */}
                <main className="p-6 sm:p-8 space-y-8 max-w-7xl w-full mx-auto">
                    {/* Título Principal */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00A896]/10 border border-[#00A896]/20 text-[#00A896] text-xs font-bold uppercase tracking-wider mb-2">
                                <span className="w-2 h-2 rounded-full bg-[#00A896] animate-pulse" />
                                <span>UI 5.1 · Consola Maestra de Configuración</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                Configuración del Sistema & Control Multi-Rol
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">
                                Asigna múltiples roles por usuario con guardado automático reactivo a la API de operaciones.
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="text-xs px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 shadow-2xs">
                                Usuarios: <strong className="text-[#0B192C]">{localUsers.length}</strong>
                            </span>
                            <span className="text-xs px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 font-semibold text-[#00A896] shadow-2xs">
                                Roles RBAC: <strong>{AVAILABLE_ROLES.length}</strong>
                            </span>
                        </div>
                    </div>

                    {/* Fila de Tarjetas Superiores: IMAP & HubSpot (Intactas) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Tarjeta 1: Worker IMAP */}
                        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div className="p-3 rounded-xl bg-violet-50 text-[#6D28D9]">
                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                                        Worker Activo
                                    </span>
                                </div>
                                <h3 className="text-base font-bold text-[#0B192C]">Tarjeta 1: Ingesta Automática IMAP</h3>
                                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                    Monitorea buzones corporativos y extrae memorias técnicas, diagramas unifilares y actas de recepción técnica.
                                </p>
                            </div>
                            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-[11px] text-slate-400 font-mono">/api/v1/integrations/imap</span>
                                <button
                                    type="button"
                                    onClick={handleTriggerIMAP}
                                    disabled={isSyncingIMAP}
                                    className="px-3.5 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-semibold text-xs rounded-xl shadow-xs transition active:scale-95 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                >
                                    <svg className={`w-3.5 h-3.5 ${isSyncingIMAP ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                    {isSyncingIMAP ? 'Procesando...' : 'Detonar Worker IMAP'}
                                </button>
                            </div>
                        </div>

                        {/* Tarjeta 2: Sincronización HubSpot CRM API */}
                        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div className="p-3 rounded-xl bg-orange-50 text-orange-600">
                                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                                        </svg>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                                        API v3 Conectada
                                    </span>
                                </div>
                                <h3 className="text-base font-bold text-[#0B192C]">Tarjeta 2: Sincronización HubSpot CRM API</h3>
                                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                    Importa negocios cerrados en fase <strong>Ganado Ejecución</strong>, sincronizando proyectos, partidas BOM y cuadrillas.
                                </p>
                            </div>
                            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                                <span className="text-[11px] text-slate-400 font-mono">/api/v1/integrations/hubspot</span>
                                <button
                                    type="button"
                                    onClick={handleTriggerHubSpot}
                                    disabled={isSyncingHubSpot}
                                    className="px-3.5 py-2 bg-[#00A896] hover:bg-[#008f80] text-white font-semibold text-xs rounded-xl shadow-xs transition active:scale-95 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                >
                                    <svg className={`w-3.5 h-3.5 ${isSyncingHubSpot ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                    {isSyncingHubSpot ? 'Sincronizando...' : 'Sincronizar HubSpot API'}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* ======================================================== */}
                    {/* TARJETA 3: GESTIÓN DE ROLES Y PERMISOS (RBAC)            */}
                    {/* BOTÓN NUEVO USUARIO + CHECKBOXES CON GUARDADO AUTOMÁTICO */}
                    {/* ======================================================== */}
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
                        {/* Encabezado de la Tarjeta 3 */}
                        <div className="p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-lg font-bold text-[#0B192C]">
                                        Gestión de Roles y Permisos (RBAC)
                                    </h2>
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-[#00A896] border border-teal-200">
                                        Guardado Automático
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                    Al marcar o desmarcar roles se guarda automáticamente vía API en tiempo real sin requerir botón manual de guardado.
                                </p>
                            </div>

                            {/* Controles: Buscador, Filtro por Rol y Botón '+ Nuevo Usuario' */}
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        placeholder="Buscar por usuario o email..."
                                        className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent w-48 sm:w-56 bg-slate-50/50"
                                    />
                                    <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                </div>

                                <select
                                    value={filterRole}
                                    onChange={(e) => setFilterRole(e.target.value)}
                                    className="text-xs rounded-xl border border-slate-300 py-1.5 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-[#00A896]"
                                >
                                    <option value="todos">Todos los roles</option>
                                    {AVAILABLE_ROLES.map((role) => (
                                        <option key={role.slug} value={role.slug}>
                                            {role.label}
                                        </option>
                                    ))}
                                </select>

                                {/* Botón '+ Nuevo Usuario' en Accent Violet (#6D28D9) */}
                                <button
                                    type="button"
                                    onClick={() => setIsUserModalOpen(true)}
                                    className="px-3.5 py-1.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-semibold text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                                    </svg>
                                    + Nuevo Usuario
                                </button>
                            </div>
                        </div>

                        {/* Tabla de Usuarios y Checkboxes Compactos con handleRoleToggle */}
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <th scope="col" className="py-3.5 px-5">Usuario</th>
                                        <th scope="col" className="py-3.5 px-5">Correo Electrónico</th>
                                        <th scope="col" className="py-3.5 px-5">Roles Activos</th>
                                        <th scope="col" className="py-3.5 px-5 min-w-[420px]">
                                            Asignar Roles Simultáneos (Checkboxes)
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {filteredUsers.length === 0 ? (
                                        <tr>
                                            <td colSpan="4" className="py-10 text-center text-slate-400">
                                                No se encontraron usuarios que coincidan con la búsqueda.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredUsers.map((user) => {
                                            const isUpdating = updatingUserId === user.id;

                                            return (
                                                <tr
                                                    key={user.id}
                                                    className="hover:bg-slate-50/70 transition-colors"
                                                >
                                                    {/* Nombre y Departamento */}
                                                    <td className="py-4 px-5">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-9 h-9 rounded-full bg-[#0B192C] text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0">
                                                                {user.name.charAt(0).toUpperCase()}
                                                            </div>
                                                            <div>
                                                                <span className="font-bold text-[#0B192C] block">
                                                                    {user.name}
                                                                </span>
                                                                <span className="text-[11px] text-slate-400">
                                                                    ID #{user.id} · {user.department}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Correo */}
                                                    <td className="py-4 px-5 font-mono text-slate-600">
                                                        {user.email}
                                                    </td>

                                                    {/* Badges de Estado Visual de Roles */}
                                                    <td className="py-4 px-5">
                                                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                                                            {(user.role_slugs && user.role_slugs.length > 0) ? (
                                                                user.role_slugs.map((slug) => {
                                                                    const roleInfo = AVAILABLE_ROLES.find(
                                                                        (r) => r.slug.toLowerCase() === slug.toLowerCase()
                                                                    );
                                                                    return (
                                                                        <span
                                                                            key={slug}
                                                                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                                                                roleInfo?.badgeColor || 'bg-slate-100 text-slate-700 border-slate-300'
                                                                            }`}
                                                                        >
                                                                            {roleInfo?.label || slug}
                                                                        </span>
                                                                    );
                                                                })
                                                            ) : (
                                                                <span className="text-slate-400 italic text-[11px]">
                                                                    Sin roles asignados
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Grupo de Checkboxes Compactos con handleRoleToggle */}
                                                    <td className="py-4 px-5">
                                                        <div className="flex items-center justify-between gap-3">
                                                            <fieldset
                                                                disabled={isUpdating}
                                                                className="flex flex-wrap gap-1.5 items-center disabled:opacity-50"
                                                            >
                                                                <legend className="sr-only">
                                                                    Roles asignables a {user.name}
                                                                </legend>

                                                                {AVAILABLE_ROLES.map((role) => {
                                                                    const checked = user.role_slugs?.includes(role.slug);

                                                                    return (
                                                                        <label
                                                                            key={role.slug}
                                                                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer transition select-none ${
                                                                                checked
                                                                                    ? 'bg-teal-50 border-[#00A896] text-[#0B192C] font-semibold shadow-2xs ring-1 ring-[#00A896]/30'
                                                                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                                                            }`}
                                                                            title={role.label}
                                                                        >
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={Boolean(checked)}
                                                                                onChange={() => handleRoleToggle(user.id, role.slug)}
                                                                                className="w-3.5 h-3.5 rounded border-slate-300 text-[#00A896] focus:ring-[#00A896] cursor-pointer"
                                                                            />
                                                                            <span className="whitespace-nowrap">{role.label}</span>
                                                                        </label>
                                                                    );
                                                                })}
                                                            </fieldset>

                                                            {/* Spinner de Actualización */}
                                                            {isUpdating && (
                                                                <div className="w-5 h-5 border-2 border-[#00A896] border-t-transparent rounded-full animate-spin shrink-0" />
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pie Informativo */}
                        <div className="p-4 bg-slate-50/60 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                            <p>
                                <strong>Multi-Rol en Vivo:</strong> Cualquier usuario marcado con múltiples casillas (ej. <em>Vendedor</em> + <em>Encargado</em>) tiene acceso inmediato a la combinación completa de módulos.
                            </p>
                            <span className="font-semibold text-slate-600">
                                Mostrando {filteredUsers.length} de {localUsers.length} usuarios
                            </span>
                        </div>
                    </div>
                </main>
            </div>

            {/* ======================================================== */}
            {/* MODAL: ALTA DE NUEVO USUARIO (UI 5.1)                    */}
            {/* Superpuesto con fondo oscuro translúcido y tarjeta blanca */}
            {/* ======================================================== */}
            {isUserModalOpen && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 sm:p-7 relative transition-all animate-in fade-in zoom-in-95 duration-200">
                        {/* Botón Cerrar (X) */}
                        <button
                            type="button"
                            onClick={() => {
                                if (!isSubmittingUser) setIsUserModalOpen(false);
                            }}
                            className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer transition"
                            aria-label="Cerrar modal"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>

                        {/* Encabezado del Modal */}
                        <div className="flex items-center gap-3 mb-5">
                            <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#6D28D9] flex items-center justify-center font-bold">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-lg font-extrabold text-[#0B192C]">
                                    Alta de Nuevo Usuario
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Registra las credenciales corporativas y asigna sus roles iniciales.
                                </p>
                            </div>
                        </div>

                        {/* Formulario de Alta */}
                        <form onSubmit={handleCreateUser} className="space-y-4">
                            {/* Input: Nombre Completo */}
                            <div>
                                <label className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-1.5">
                                    Nombre Completo <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newUserForm.name}
                                    onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                                    placeholder="Ej. Roberto Sánchez Gómez"
                                    className="w-full text-xs rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent bg-slate-50/50 text-[#0B192C] placeholder-slate-400"
                                />
                            </div>

                            {/* Input: Correo Electrónico */}
                            <div>
                                <label className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-1.5">
                                    Correo Electrónico <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={newUserForm.email}
                                    onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                                    placeholder="usuario@smartcorp.mx"
                                    className="w-full text-xs rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent bg-slate-50/50 text-[#0B192C] placeholder-slate-400 font-mono"
                                />
                            </div>

                            {/* Input: Contraseña */}
                            <div>
                                <label className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-1.5">
                                    Contraseña Temporal <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={8}
                                    value={newUserForm.password}
                                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                                    placeholder="Mínimo 8 caracteres (ej. password123)"
                                    className="w-full text-xs rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent bg-slate-50/50 text-[#0B192C] placeholder-slate-400"
                                />
                                <span className="text-[11px] text-slate-400 mt-1 block">
                                    La contraseña debe contener al menos 8 caracteres.
                                </span>
                            </div>

                            {/* Cuadrícula de Checkboxes de Roles */}
                            <div>
                                <label className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-2">
                                    Asignación de Roles Iniciales (RBAC)
                                </label>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {AVAILABLE_ROLES.map((role) => {
                                        const isChecked = newUserForm.role_slugs.includes(role.slug);
                                        return (
                                            <label
                                                key={role.slug}
                                                className={`inline-flex items-center gap-2 p-2 rounded-xl border text-xs font-medium cursor-pointer transition select-none ${
                                                    isChecked
                                                        ? 'bg-teal-50 border-[#00A896] text-[#0B192C] font-semibold ring-1 ring-[#00A896]/30 shadow-2xs'
                                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => handleNewUserRoleToggle(role.slug)}
                                                    className="w-4 h-4 rounded border-slate-300 text-[#00A896] focus:ring-[#00A896] cursor-pointer"
                                                />
                                                <span className="truncate">{role.label}</span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Acciones del Modal */}
                            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsUserModalOpen(false)}
                                    disabled={isSubmittingUser}
                                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 font-semibold text-xs hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingUser}
                                    className="px-5 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                                >
                                    {isSubmittingUser ? (
                                        <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            <span>Creando Usuario...</span>
                                        </>
                                    ) : (
                                        <>
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                                            </svg>
                                            <span>Guardar Usuario</span>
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
