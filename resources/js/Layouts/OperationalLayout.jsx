import { useCallback, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import Sidebar from '@/Components/Sidebar';
import { Avatar, Icon } from '@/Components/UI';
import { focusRing } from '@/Support/ui';

/**
 * Layout operativo compartido: barra lateral fija en escritorio, menú desplegable
 * en móvil, encabezado con título/acciones y mensajes flash del servidor.
 */
export default function OperationalLayout({
    title,
    description,
    actions,
    children,
    width = 'max-w-7xl',
    eyebrow,
    breadcrumbParent = 'Smart.corp',
    breadcrumbTitle,
    shellClassName = 'bg-[#e7eff1]',
}) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const { auth } = usePage().props;
    const user = auth?.user;
    const closeMobile = useCallback(() => setMobileOpen(false), []);

    return (
        <div className={`operational-shell min-h-screen font-sans text-slate-800 antialiased ${shellClassName}`}>
            <Head title={title} />
            <a href="#contenido" className="sr-only z-[70] rounded-lg bg-white px-4 py-2 text-sm font-semibold text-[#0B192C] shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
                Saltar al contenido
            </a>
            <Sidebar isMobileOpen={mobileOpen} onCloseMobile={closeMobile} />
            <div className="lg:pl-[250px]">
                <header className="sticky top-0 z-30 border-b border-slate-300/70 bg-[#0B192C] backdrop-blur sm:bg-[#f0f5f5]/95">
                    <div aria-hidden="true" className="h-1 bg-gradient-to-r from-[#0B192C] via-[#00A896] to-[#6D28D9]" />
                    <div className={`mx-auto flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-6 lg:px-8 ${width}`}>
                        <div className="flex min-w-0 items-center gap-3">
                            <button
                                type="button"
                                aria-label="Abrir menú"
                                aria-controls="app-sidebar"
                                aria-expanded={mobileOpen}
                                onClick={() => setMobileOpen(true)}
                                className={`-ml-1 rounded-lg p-2 text-white hover:bg-white/10 sm:text-slate-600 sm:hover:bg-slate-100 lg:hidden ${focusRing}`}
                            >
                                <Icon name="menu" />
                            </button>
                            <nav aria-label="Ubicación" className="min-w-0 truncate text-xs text-slate-200 sm:text-sm sm:text-slate-600">
                                <span>{breadcrumbParent} <span aria-hidden="true" className="px-1.5 opacity-60 sm:px-2">/</span></span>
                                <span className="font-medium text-white sm:text-slate-800">{breadcrumbTitle || title}</span>
                            </nav>
                        </div>
                        <div className="flex max-w-full flex-wrap items-center gap-3">
                            {user && (
                                <div className="hidden items-center gap-2.5 md:flex">
                                    <div className="text-right leading-tight">
                                        <p className="text-sm font-medium text-slate-800">{user.name}</p>
                                        <p className="text-xs text-slate-500">{user.email}</p>
                                    </div>
                                    <Avatar name={user.name} />
                                </div>
                            )}
                        </div>
                    </div>
                </header>
                <main id="contenido" tabIndex={-1} className={`mx-auto space-y-6 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8 ${width}`}>
                    <div className="flex flex-col gap-5 pb-2 sm:flex-row sm:items-end sm:justify-between">
                        <div className="min-w-0">
                            {eyebrow && <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#00A896]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#007f72]"><span className="h-1.5 w-1.5 rounded-full bg-[#00A896]" aria-hidden="true" />{eyebrow}</p>}
                            <h1 className="text-3xl font-extrabold tracking-tight text-[#0B192C] sm:text-4xl">{title}</h1>
                            {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">{description}</p>}
                        </div>
                        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
                    </div>
                    {children}
                </main>
            </div>
        </div>
    );
}
