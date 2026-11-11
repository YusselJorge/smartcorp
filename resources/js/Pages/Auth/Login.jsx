import Checkbox from '@/Components/Checkbox';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, useForm } from '@inertiajs/react';

export default function Login({ status, canResetPassword }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e) => {
        e.preventDefault();

        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <GuestLayout>
            <Head title="Iniciar sesión" />

            <div className="mb-8">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#007f72]">Bienvenido a Smart.corp</p>
                <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0B192C]">Iniciar sesión</h1>
                <p className="mt-2 text-sm leading-6 text-slate-600">Ingresa tus datos para continuar a tu espacio de trabajo.</p>
            </div>

            {status && (
                <div role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                    {status}
                </div>
            )}

            <form onSubmit={submit} className="space-y-5">
                <div>
                    <InputLabel htmlFor="email" value="Correo electrónico" />

                    <TextInput
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        className="mt-2 block min-h-[48px] w-full bg-white/75"
                        autoComplete="username"
                        aria-invalid={!!errors.email}
                        aria-describedby={errors.email ? 'login-email-error' : undefined}
                        isFocused={true}
                        onChange={(e) => setData('email', e.target.value)}
                    />

                    <InputError id="login-email-error" message={errors.email} className="mt-2" />
                </div>

                <div>
                    <InputLabel htmlFor="password" value="Contraseña" />

                    <TextInput
                        id="password"
                        type="password"
                        name="password"
                        value={data.password}
                        className="mt-2 block min-h-[48px] w-full bg-white/75"
                        autoComplete="current-password"
                        aria-invalid={!!errors.password}
                        aria-describedby={errors.password ? 'login-password-error' : undefined}
                        onChange={(e) => setData('password', e.target.value)}
                    />

                    <InputError id="login-password-error" message={errors.password} className="mt-2" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex min-h-[40px] items-center">
                        <Checkbox
                            name="remember"
                            checked={data.remember}
                            onChange={(e) =>
                                setData('remember', e.target.checked)
                            }
                        />
                        <span className="ms-2 text-sm text-slate-600">
                            Recordarme
                        </span>
                    </label>
                    {canResetPassword && (
                        <Link
                            href={route('password.request')}
                            className="rounded text-sm font-semibold text-[#007f72] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896] focus-visible:ring-offset-2"
                        >
                            ¿Olvidaste tu contraseña?
                        </Link>
                    )}
                </div>
                <PrimaryButton className="!mt-6 min-h-[48px] w-full !bg-[#00A896] !text-[#0B192C] hover:!bg-[#009C8B]" disabled={processing}>
                    {processing ? 'Ingresando…' : 'Ingresar'}
                </PrimaryButton>
            </form>
        </GuestLayout>
    );
}
