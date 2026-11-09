import ApplicationLogo from '@/Components/ApplicationLogo';
import React from 'react';
import { Link, usePage } from '@inertiajs/react';

/**
 * Función auxiliar para resolver de forma segura las rutas nombradas con Ziggy
 * garantizando compatibilidad y evitando fallos si Ziggy no está inicializado en pruebas
 */
const safeRoute = (name, fallback) => {
    try {
        if (typeof route === 'function') {
            return route(name);
        }
    } catch (e) {
        // En caso de que la ruta nombrada no esté disponible en Ziggy
    }
    return fallback;
};

/**
 * Formateador de etiquetas legibles para los roles
 */
const formatRoleLabel = (slug) => {
    const roleNames = {
        admin_global: 'Admin Global',
        director_operaciones: 'Director Operaciones',
        project_manager: 'Project Manager',
        encargado_proyecto: 'Encargado Proyecto',
        vendedor: 'Vendedor',
        almacen: 'Almacén',
        auditor_proyecto: 'Auditor Calidad',
        lider_cuadrilla: 'Líder Cuadrilla',
        apoyo_tecnico: 'Técnico de Campo',
    };
    return roleNames[slug] || slug.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

/**
 * Componente Reutilizable: Sidebar de Navegación Oscura con Soporte Multi-Rol (UI 1.1 / UI 5.1)
 * Paleta corporativa: Deep Corporate Navy bg-[#0B192C], estado activo Smart Teal bg-[#00A896]
 */
export default function Sidebar({ user = null, isMobileOpen = false, onCloseMobile = () => {} }) {
    const { url, props } = usePage();

    // Usuario activo de sesión o props
    const currentUser = user || props.auth?.user || {
        name: 'Administrador Global',
        email: 'admin@smartcorp.mx',
        roles: ['admin_global'],
    };

    /**
     * Normalización de roles del usuario:
     * El prop `auth.user.roles` ahora puede ser:
     * - Un arreglo de strings: ['vendedor', 'encargado_proyecto']
     * - Un arreglo de objetos: [{ slug: 'admin_global', name: 'Administrador Global' }]
     * - Un string individual o colección en role_slugs
     */
    const rawRoles = currentUser.roles ?? props.auth?.user?.roles ?? props.auth?.user?.role_slugs ?? [];

    const userRoles = (Array.isArray(rawRoles) ? rawRoles : [rawRoles])
        .map((r) => {
            if (typeof r === 'string') return r.trim().toLowerCase();
            if (typeof r === 'object' && r !== null) return (r.slug || r.name || '').trim().toLowerCase();
            return '';
        })
        .filter(Boolean);

    if (Array.isArray(currentUser.role_slugs)) {
        currentUser.role_slugs.forEach((s) => {
            if (typeof s === 'string') userRoles.push(s.trim().toLowerCase());
        });
    }

    if (Array.isArray(props.auth?.user?.role_slugs)) {
        props.auth.user.role_slugs.forEach((s) => {
            if (typeof s === 'string') userRoles.push(s.trim().toLowerCase());
        });
    }

    // Helper para verificar presencia de rol
    const hasRole = (roleKey) => {
        const key = roleKey.trim().toLowerCase();
        return userRoles.includes(key);
    };

    // Administrador Global o fallback de desarrollo
    const isAdminGlobal =
        hasRole('admin_global') ||
        (userRoles.length === 0 && (!props.auth?.user || currentUser.email === 'admin@smartcorp.mx'));

    const hasVendedor = hasRole('vendedor');
    const hasEncargado = hasRole('encargado_proyecto') || hasRole('project_manager');
    const hasAlmacen = hasRole('almacen');

    /**
     * Menú de navegación con visibilidad condicional según roles asignados:
     * - admin_global: Muestra todo.
     * - vendedor: Muestra 'Salpicadero' (Dashboard) y 'Proyectos'.
     * - encargado_proyecto: Muestra 'Proyectos', 'Equipo operativo', 'Documentos' y 'Reportes ejecutivos'.
     * - almacen: Muestra 'Almacén' (Consola Maestra).
     * 
     * Soporta automáticamente usuarios multi-rol (ej. 'vendedor' + 'encargado_proyecto') combinando
     * todos los enlaces correspondientes sin duplicados ni cambio de sesión.
     */
    const menuItems = [
        {
            name: 'Salpicadero',
            label: 'Salpicadero',
            routeName: 'dashboard',
            href: safeRoute('dashboard', '/dashboard'),
            isVisible: isAdminGlobal || hasVendedor,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
            label: 'Proyectos',
            routeName: 'proyectos.index',
            href: safeRoute('proyectos.index', '/proyectos'),
            isVisible: isAdminGlobal || hasVendedor || hasEncargado,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
            label: 'Equipo operativo',
            routeName: 'equipo.index',
            href: safeRoute('equipo.index', '/equipo'),
            isVisible: isAdminGlobal || hasEncargado,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
            label: 'Documentos',
            routeName: 'documentos.index',
            href: safeRoute('documentos.index', '/workspace/documentos'),
            isVisible: isAdminGlobal || hasEncargado,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
            label: 'Reportes ejecutivos',
            routeName: 'reportes.index',
            href: safeRoute('reportes.index', '/reportes'),
            isVisible: isAdminGlobal || hasEncargado,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
            label: 'Configuración',
            routeName: 'configuracion.index',
            href: safeRoute('configuracion.index', '/configuracion'),
            isVisible: isAdminGlobal,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
            ),
        },
        {
            name: 'Consola Maestra',
            label: hasAlmacen && !isAdminGlobal ? 'Almacén' : 'Consola Maestra',
            routeName: 'operaciones.globales',
            href: safeRoute('operaciones.globales', '/operaciones-globales'),
            isVisible: isAdminGlobal || hasAlmacen,
            icon: (
                <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                </svg>
            ),
        },
    ];

    const visibleMenuItems = menuItems.filter((item) => item.isVisible);

    /**
     * Lógica visual isActive para resaltar la ruta actual en Smart Teal (#00A896):
     */
    const isActive = (target) => {
        const currentPath = (url || window.location?.pathname || '').split('?')[0];

        // Si se pasa un string directo de ruta
        if (typeof target === 'string') {
            if (target === '/dashboard') return currentPath === '/dashboard';
            if (target === '/' || target === '') return currentPath === '/' || currentPath === '';
            return currentPath === target || (target.length > 1 && currentPath.startsWith(target));
        }

        const item = target;

        // 1. Verificación directa con Ziggy si está disponible
        try {
            if (typeof route === 'function' && route().current) {
                if (route().current(item.routeName) || route().current(`${item.routeName}.*`)) {
                    return true;
                }
            }
        } catch (e) {
            // Ignorar y continuar con validación por pathname
        }

        if (!item?.href) return false;

        // 2. Verificación por pathname de la URL actual
        let targetPath = item.href;
        try {
            targetPath = new URL(item.href, window.location?.origin || 'http://localhost').pathname;
        } catch (e) {
            targetPath = item.href.split('?')[0];
        }

        if (targetPath === '/dashboard') {
            return currentPath === '/dashboard';
        }
        if (targetPath === '/' || targetPath === '') {
            return currentPath === '/' || currentPath === '';
        }

        return (
            currentPath === targetPath ||
            (targetPath.length > 1 && currentPath.startsWith(targetPath))
        );
    };

    const displayRolesText = userRoles.length > 0
        ? userRoles.map(formatRoleLabel).join(', ')
        : 'Sin roles asignados';

    return (
        <>
            {/* OVERLAY PARA DISPOSITIVOS MÓVILES */}
            {isMobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/50 lg:hidden backdrop-blur-2xs transition-opacity"
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}

            {/* SIDEBAR OSCURO (bg-[#0B192C], ancho 250px) */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 w-[250px] bg-[#0B192C] text-slate-200 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 ${
                    isMobileOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div>
                    {/* Logotipo Oficial Smart.corp */}
                    <div className="h-20 px-6 flex items-center justify-between border-b border-slate-800">
                        <Link href="/" aria-label="Smart.corp: inicio" className="group min-w-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00A896]">
                            <ApplicationLogo variant="dark" tagline className="w-[164px] transition-opacity group-hover:opacity-90" />
                        </Link>

                        {/* Botón cerrar en móvil */}
                        <button
                            type="button"
                            onClick={onCloseMobile}
                            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E293B] lg:hidden cursor-pointer"
                            aria-label="Cerrar menú"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    {/* Menú de Enlaces Condicionales según Roles */}
                    <nav className="p-4 space-y-1.5" aria-label="Navegación principal">
                        {visibleMenuItems.map((item) => {
                            const active = isActive(item);

                            return (
                                <Link
                                    key={item.routeName}
                                    href={item.href}
                                    onClick={onCloseMobile}
                                    className={`group flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                                        active
                                            ? 'bg-[#00A896] text-white shadow-sm'
                                            : 'bg-transparent text-slate-300 hover:text-white hover:bg-[#1E293B]'
                                    }`}
                                >
                                    <span
                                        className={`transition-colors ${
                                            active ? 'text-white' : 'text-slate-400 group-hover:text-white'
                                        }`}
                                    >
                                        {item.icon}
                                    </span>
                                    <span className="truncate">{item.label}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                {/* Pie del Sidebar: Usuario / Roles Asignados */}
                <div className="p-4 border-t border-slate-800 bg-[#091424]">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#6D28D9] text-white flex items-center justify-center font-bold text-xs shadow-inner shrink-0">
                            {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
                            <span
                                className="text-[10px] text-[#00A896] font-medium block truncate"
                                title={displayRolesText}
                            >
                                {displayRolesText}
                            </span>
                        </div>
                    </div>
                </div>
            </aside>
        </>
    );
}
