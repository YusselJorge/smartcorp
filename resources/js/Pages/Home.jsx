import { Head, Link } from '@inertiajs/react';
import GuestLayout from '@/Layouts/GuestLayout';

export default function Home() {
    return (
        <GuestLayout>
            <Head title="Inicio" />
            <h1 className="text-xl font-bold text-slate-900">Bienvenido a Smart.corp</h1>
            <p className="mt-3 text-sm text-slate-600">Inicia sesión para acceder a tus proyectos y operaciones.</p>
            <Link href={route('login')} className="mt-6 inline-block rounded-lg bg-[#00A896] px-4 py-2 font-semibold text-white">
                Iniciar sesión
            </Link>
        </GuestLayout>
    );
}
