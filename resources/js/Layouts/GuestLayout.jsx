import ApplicationLogo from '@/Components/ApplicationLogo';
import { Link } from '@inertiajs/react';

export default function GuestLayout({ children }) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-[#e7eff1] px-4 py-8 font-sans sm:px-6">
            <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-300/70 bg-[#f3f7f7] shadow-xl shadow-[#0B192C]/10 md:min-h-[590px] md:grid-cols-2">
                <div className="relative flex flex-col justify-between overflow-hidden bg-[#0B192C] px-7 py-8 text-white sm:px-10 md:py-11">
                    <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full border border-[#00A896]/25" />
                    <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-[#00A896]/10 blur-3xl" />
                    <Link href="/" className="relative inline-flex w-fit rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0B192C]">
                        <ApplicationLogo variant="dark" tagline className="w-[190px]" />
                    </Link>
                    <div className="relative mt-10 max-w-sm md:my-auto md:py-16">
                        <span className="inline-flex items-center gap-2 rounded-full border border-teal-300/20 bg-[#00A896]/15 px-3 py-1 text-xs font-semibold tracking-wide text-teal-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#00A896]" aria-hidden="true" />
                            Tu espacio de trabajo
                        </span>
                        <p className="mt-5 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">Proyectos y equipos conectados.</p>
                        <p className="mt-3 max-w-xs text-sm leading-6 text-slate-300">Toda la información que necesitas para dar seguimiento a tus operaciones, en un solo lugar.</p>
                    </div>
                    <p className="relative mt-8 hidden text-xs font-medium text-slate-400 md:block">Smart.corp · Gestión de proyectos e instalaciones</p>
                </div>
                <div className="flex items-center px-6 py-9 sm:px-10 md:px-12">
                    <div className="w-full">{children}</div>
                </div>
            </div>
        </div>
    );
}
