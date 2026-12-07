import { useEffect, useRef } from 'react';
import { Link, usePage } from '@inertiajs/react';
import ApplicationLogo from '@/Components/ApplicationLogo';
import SessionControls from '@/Components/SessionControls';
import { Icon } from '@/Components/UI';

/**
 * Navegación principal. Cada entrada: [etiqueta, ruta, permiso, icono].
 * La visibilidad depende exclusivamente de `props.permissions` compartido por el backend.
 */
const groups = [
    {
        title: 'Gestión',
        items: [
            ['Salpicadero', '/dashboard', 'dashboard', 'dashboard'],
            ['Portal del Vendedor', '/portal-vendedor', 'sales', 'currency'],
            ['Proyectos', '/proyectos', 'projects', 'folder'],
            ['Equipo operativo', '/equipo', 'team', 'users'],
            ['Departamentos', '/departamentos', 'departments', 'building'],
            ['Workspace Encargado', '/workspace/encargado', 'document_workspace', 'document'],
            ['Reportes ejecutivos', '/reportes', 'reports', 'chart'],
        ],
    },
    {
        title: 'Almacén',
        items: [['Materiales y solicitudes', '/almacen', 'warehouse', 'box']],
    },
    {
        title: 'App móvil · Instaladores',
        items: [
            ['Nodos', '/verificacion-nodos', 'field', 'node'],
            ['Reporte diario', '/reporte-diario', 'field', 'clipboard'],
            ['Entregables', '/entregables', 'deliverables', 'inbox'],
        ],
    },
    {
        title: 'Seguimiento del proyecto',
        items: [
            ['Incorporación', '/incorporacion', 'onboarding', 'document'],
            ['Auditoría', '/auditoria', 'audit', 'shield'],
            ['Cierre de proyecto', '/cierre-proyecto', 'close', 'flag'],
        ],
    },
    {
        title: 'Administración',
        items: [['Configuración', '/configuracion', 'configuration', 'settings']],
    },
];

export default function Sidebar({ isMobileOpen = false, onCloseMobile = () => {} }) {
    const { props, url } = usePage();
    const path = url.split('?')[0];
    const permissions = props.permissions || {};
    const closeButtonRef = useRef(null);
    const sidebarRef = useRef(null);

    const active = (href) =>
        path === href ||
        (href === '/proyectos' && /^\/proyectos\/\d+\/kanban$/.test(path)) ||
        (href === '/incorporacion' && /^\/proyectos\/\d+\/onboarding$/.test(path)) ||
        (href === '/configuracion' && path === '/configuracion-global') ||
        (href === '/verificacion-nodos' && /^\/proyectos\/\d+\/nodos$/.test(path)) ||
        (href === '/reporte-diario' && /^\/proyectos\/\d+\/reporte-diario$/.test(path));

    useEffect(() => {
        if (!isMobileOpen) return undefined;
        const previouslyFocused = document.activeElement;
        closeButtonRef.current?.focus();
        const onKey = (event) => {
            if (event.key === 'Escape') onCloseMobile();
            if (event.key !== 'Tab') return;
            const focusable = sidebarRef.current?.querySelectorAll('a[href], button:not([disabled])');
            if (!focusable?.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            previouslyFocused?.focus();
        };
    }, [isMobileOpen, onCloseMobile]);

    return (
        <>
            {isMobileOpen && (
                <div aria-hidden="true" onClick={onCloseMobile} className="fixed inset-0 z-40 bg-[#0B192C]/60 lg:hidden" />
            )}
            <aside
                ref={sidebarRef}
                id="app-sidebar"
                aria-label="Menú lateral"
                className={`fixed inset-y-0 left-0 z-50 flex w-[250px] max-w-[85vw] flex-col bg-[#0B192C] text-slate-300 shadow-xl transition-transform duration-200 lg:visible lg:translate-x-0 lg:shadow-none ${isMobileOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}
            >
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
                    <Link href="/dashboard" aria-label="Smart.corp: ir al salpicadero" className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896]">
                        <ApplicationLogo variant="dark" tagline className="w-[160px]" />
                    </Link>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        aria-label="Cerrar menú"
                        onClick={onCloseMobile}
                        className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896] lg:hidden"
                    >
                        <Icon name="x" />
                    </button>
                </div>
                <nav aria-label="Navegación principal" className="smart-scroll smart-scroll-dark min-h-0 flex-1 space-y-6 overflow-y-auto px-3 py-5">
                    {groups.map((group) => {
                        const items = group.items.filter(([, , permission]) => permissions[permission]);
                        if (!items.length) return null;
                        return (
                            <div key={group.title}>
                                <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{group.title}</p>
                                <ul className="space-y-0.5">
                                    {items.map(([label, href, , icon]) => {
                                        const isActive = active(href);
                                        return (
                                            <li key={href}>
                                                <Link
                                                    href={href}
                                                    onClick={onCloseMobile}
                                                    aria-current={isActive ? 'page' : undefined}
                                                    className={`group relative flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                                                        isActive ? 'bg-[#00A896] text-[#071b26] shadow-sm' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                                    }`}
                                                >
                                                    <Icon name={icon} className={`h-[18px] w-[18px] ${isActive ? 'text-[#071b26]' : 'text-slate-400 group-hover:text-slate-200'}`} />
                                                    <span className="truncate">{label}</span>
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        );
                    })}
                </nav>
                <div className="shrink-0 border-t border-white/10 bg-[#081322] p-4">
                    <SessionControls />
                </div>
            </aside>
        </>
    );
}
