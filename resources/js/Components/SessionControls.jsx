import { Link, useForm, usePage } from '@inertiajs/react';
import { Avatar, Icon } from '@/Components/UI';

export function formatUserRoles(roles = []) {
    const labels = {
        admin_global: 'Administrador Global',
        director_operaciones: 'Director de Operaciones',
        vendedor: 'Vendedor',
        project_manager: 'Project Manager',
        encargado_proyecto: 'Encargado de Proyecto',
        lider_cuadrilla: 'Líder de Cuadrilla',
        apoyo_tecnico: 'Apoyo Técnico',
        auditor_proyecto: 'Auditor de Proyecto',
        almacen: 'Almacén',
        tecnico: 'Técnico',
    };

    return roles.map((role) => labels[role] || role.replace(/_/g, ' ')).join(', ') || 'Sin roles asignados';
}

export default function SessionControls() {
    const user = usePage().props.auth?.user;
    const { post, processing } = useForm({});

    if (!user) {
        return (
            <Link href={route('login')} className="block rounded-lg bg-[#00A896] px-4 py-2 text-center text-sm font-semibold text-white hover:bg-[#008f80] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Iniciar sesión
            </Link>
        );
    }

    return (
        <div className="space-y-3">
            <div className="flex items-start gap-3">
                <Avatar name={user.name} colors="bg-[#6D28D9] text-white" />
                <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                    <p className="truncate text-xs text-slate-400" title={user.email}>{user.email}</p>
                    <p className="mt-1 text-[11px] font-medium leading-snug text-[#5eead4]">{formatUserRoles(user.roles)}</p>
                </div>
            </div>
            <button
                type="button"
                disabled={processing}
                onClick={() => post(route('logout'))}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896] disabled:opacity-50"
            >
                <Icon name="logout" className="h-4 w-4" />
                {processing ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </button>
        </div>
    );
}
