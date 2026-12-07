import { useState } from 'react';
import { router, usePage, Link } from '@inertiajs/react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, Avatar, Badge, Dialog, EmptyState, Field, Icon, Section, TableWrap } from '@/Components/UI';
import { button, danger, dangerOutline, errorMessage, focusRing, input, secondary, td, th, thead, tr } from '@/Support/ui';

export default function Configuracion({
    users = [],
    roles = [],
    departments = [],
}) {
    const me = usePage().props.auth?.user || {};
    const [search, setSearch] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('');
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(null);

    const empty = {
        name: '',
        email: '',
        password: '',
        phone: '',
        department_id: '',
        role_slugs: [],
    };
    const [form, setForm] = useState(empty);

    const update = (key, value) =>
        setForm((prev) => ({ ...prev, [key]: value }));

    const openCreate = () => {
        setError('');
        setOpen(true);
    };

    async function create(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await axios.post('/api/v1/users', {
                ...form,
                department_id: form.department_id || null,
            });
            setOpen(false);
            setForm(empty);
            setNotice('Usuario registrado exitosamente. Ya se encuentra activo en el sistema.');
            router.reload({ only: ['users'] });
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    async function changeRole(user, slug, checked) {
        setBusy(true);
        setError('');
        const current = user.role_slugs || (user.roles ? user.roles.map((r) => r.slug) : []);
        try {
            await axios.patch(`/api/v1/users/${user.id}/roles`, {
                role_slugs: checked
                    ? [...current, slug]
                    : current.filter((item) => item !== slug),
            });
            router.reload({ only: ['users', 'auth', 'permissions'] });
            setNotice(`Roles de ${user.name} actualizados.`);
            setTimeout(() => setNotice(''), 4000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    async function remove() {
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.delete(`/api/v1/users/${deleting.id}`);
            setDeleting(null);
            setNotice(data.message || 'Usuario desactivado del sistema.');
            router.reload({ only: ['users'] });
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    const filteredUsers = users.filter((user) => {
        const q = search.toLowerCase().trim();
        const matchesSearch = !q || `${user.name} ${user.email}`.toLowerCase().includes(q);
        const matchesDept = !departmentFilter || String(user.department_id) === departmentFilter;
        return matchesSearch && matchesDept;
    });

    return (
        <OperationalLayout
            title="Administración · Usuarios y Permisos"
            description="Control de acceso, directorio de personal, asignación de roles y conexiones empresariales."
            actions={
                <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
                    <Link
                        className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B192C] shadow-sm transition-all duration-150 hover:border-[#00A896]/50 hover:bg-teal-50/50 hover:text-[#007f72] active:scale-[0.99] ${focusRing}`}
                        href="/configuracion-global"
                    >
                        <Icon name="settings" className="h-4 w-4 text-[#00A896]" />
                        Conexiones API
                    </Link>
                    <button
                        type="button"
                        className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#6D28D9] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-900/15 transition-all duration-150 hover:bg-[#5b21b6] hover:shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2"
                        onClick={openCreate}
                    >
                        <Icon name="plus" className="h-4 w-4" />
                        Nuevo usuario
                    </button>
                </div>
            }
        >
            {notice && <Alert tone="success" onDismiss={() => setNotice('')}>{notice}</Alert>}
            {error && !open && !deleting && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}

            {/* Barra de Búsqueda y Filtro de Departamento */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-3">
                    <div className="relative flex-1 sm:max-w-md">
                        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                        <input
                            aria-label="Buscar usuario"
                            placeholder="Buscar por nombre o correo electrónico…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className={`${input} pl-9`}
                        />
                    </div>
                    <select
                        aria-label="Filtrar usuarios por departamento"
                        value={departmentFilter}
                        onChange={(e) => setDepartmentFilter(e.target.value)}
                        className={`${input} sm:w-60`}
                    >
                        <option value="">Todos los departamentos</option>
                        {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                                {d.name}
                            </option>
                        ))}
                    </select>
                </div>
                <span className="text-xs text-slate-500 font-medium">
                    {filteredUsers.length} usuarios activos
                </span>
            </div>

            {/* Directorio de Usuarios */}
            <Section
                flush
                title="Directorio de usuarios y permisos"
                description="Administra el acceso, los departamentos y los roles del equipo."
                actions={
                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-900/15 transition-all duration-150 hover:bg-[#5b21b6] hover:shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2"
                    >
                        <Icon name="plus" className="h-4 w-4" />
                        Nuevo usuario
                    </button>
                }
            >
                <TableWrap caption="Directorio de usuarios del sistema">
                    <thead>
                        <tr className={thead}>
                            <th scope="col" className={th}>Usuario / Correo</th>
                            <th scope="col" className={th}>Departamento</th>
                            <th scope="col" className={th}>Roles Asignados (RBAC)</th>
                            <th scope="col" className={`${th} text-right`}>Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {filteredUsers.map((user) => {
                            const userRoles = user.role_slugs || (user.roles ? user.roles.map((r) => r.slug) : []);
                            const isCurrentUser = user.id === me?.id;

                            return (
                                <tr key={user.id} className={tr}>
                                    <td className={td}>
                                        <div className="flex items-center gap-3">
                                            <Avatar name={user.name} />
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <p className="font-bold text-[#0B192C] truncate">{user.name}</p>
                                                    {isCurrentUser && (
                                                        <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-[#007f72] border border-teal-200">
                                                            Tú
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-slate-500 truncate">{user.email}</p>
                                                {user.phone && (
                                                    <p className="text-[11px] text-slate-400 mt-0.5">Tel: {user.phone}</p>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                    <td className={`${td} font-medium text-slate-700`}>
                                        {user.department?.name || <span className="italic text-slate-400">Sin departamento</span>}
                                    </td>
                                    <td className={td}>
                                        <div className="grid grid-cols-2 gap-1.5 max-w-sm">
                                            {roles.map((role) => {
                                                const checked = userRoles.includes(role.slug);
                                                return (
                                                    <label
                                                        key={role.id}
                                                        className={`flex items-center gap-2 p-1.5 rounded-lg border text-xs cursor-pointer select-none transition ${
                                                            checked
                                                                ? 'border-teal-200 bg-teal-50/60 font-semibold text-[#006b60]'
                                                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            disabled={busy}
                                                            checked={checked}
                                                            onChange={(e) => changeRole(user, role.slug, e.target.checked)}
                                                            className="rounded border-slate-300 text-[#00A896] focus:ring-[#00A896]"
                                                        />
                                                        <span className="truncate">{role.name}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </td>
                                    <td className={`${td} text-right whitespace-nowrap`}>
                                        <button
                                            type="button"
                                            disabled={busy || isCurrentUser}
                                            onClick={() => setDeleting(user)}
                                            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 shadow-2xs transition disabled:opacity-30 disabled:pointer-events-none"
                                        >
                                            Desactivar
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </TableWrap>

                {!filteredUsers.length && (
                    <div className="p-8">
                        <EmptyState
                            icon="users"
                            title="No se encontraron usuarios"
                            description="Verifica los términos de búsqueda o el departamento seleccionado."
                        />
                    </div>
                )}
            </Section>

            {/* MODAL PARA CREAR USUARIO (Dialog accesible) */}
            <Dialog
                open={open}
                onClose={() => setOpen(false)}
                title="Registrar Nuevo Usuario"
                description="Crea la cuenta de acceso y asigna sus departamentos y roles iniciales."
                size="md"
                closeDisabled={busy}
            >
                <form onSubmit={create} className="space-y-4">
                    {error && <Alert tone="error">{error}</Alert>}

                    <Field label="Nombre completo" required>
                        <input
                            required
                            placeholder="Ej. Roberto Morales"
                            className={input}
                            value={form.name}
                            onChange={(e) => update('name', e.target.value)}
                        />
                    </Field>

                    <Field label="Correo electrónico institucional" required>
                        <input
                            type="email"
                            required
                            placeholder="usuario@smartcorp.mx"
                            className={input}
                            value={form.email}
                            onChange={(e) => update('email', e.target.value)}
                        />
                    </Field>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Contraseña de acceso" required help="Mínimo 8 caracteres">
                            <input
                                type="password"
                                required
                                minLength={8}
                                autoComplete="new-password"
                                className={input}
                                value={form.password}
                                onChange={(e) => update('password', e.target.value)}
                            />
                        </Field>
                        <Field label="Teléfono de contacto">
                            <input
                                type="tel"
                                placeholder="+52 55 ..."
                                className={input}
                                value={form.phone}
                                onChange={(e) => update('phone', e.target.value)}
                            />
                        </Field>
                    </div>

                    <Field label="Departamento asignado">
                        <select
                            className={input}
                            value={form.department_id}
                            onChange={(e) => update('department_id', e.target.value)}
                        >
                            <option value="">Sin departamento</option>
                            {departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.name}
                                </option>
                            ))}
                        </select>
                    </Field>

                    <fieldset>
                        <legend className="mb-1.5 text-sm font-medium text-slate-700">Roles y permisos del sistema</legend>
                        <p className="mb-2 text-xs text-slate-500">Determinan la visibilidad de módulos en la barra lateral.</p>
                        <div className="grid gap-2 sm:grid-cols-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3 max-h-48 overflow-y-auto">
                            {roles.map((role) => (
                                <label key={role.id} className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.role_slugs.includes(role.slug)}
                                        onChange={(e) =>
                                            update(
                                                'role_slugs',
                                                e.target.checked
                                                    ? [...form.role_slugs, role.slug]
                                                    : form.role_slugs.filter((s) => s !== role.slug),
                                            )
                                        }
                                        className="rounded border-slate-300 text-[#00A896] focus:ring-[#00A896]"
                                    />
                                    <span>{role.name}</span>
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => setOpen(false)}
                            className={secondary}
                        >
                            Cancelar
                        </button>
                        <button type="submit" disabled={busy} className={button}>
                            {busy ? 'Guardando…' : 'Crear usuario'}
                        </button>
                    </div>
                </form>
            </Dialog>

            {/* MODAL DE CONFIRMACIÓN DE ELIMINACIÓN/DESACTIVACIÓN */}
            <Dialog
                open={!!deleting}
                onClose={() => setDeleting(null)}
                title={deleting ? `Desactivar acceso de ${deleting.name}` : ''}
                description="Confirmación de baja administrativa"
                size="sm"
                closeDisabled={busy}
            >
                {deleting && (
                    <div className="space-y-4">
                        <p className="text-sm text-slate-600 leading-relaxed">
                            Al confirmar, se <strong className="text-slate-900">desactivará el acceso al sistema</strong> y el usuario no podrá iniciar sesión ni aparecerá en el directorio activo.
                        </p>
                        <p className="text-xs text-slate-500 rounded-lg bg-slate-50 p-3 border border-slate-200">
                            <strong>Integridad histórica:</strong> Los reportes diarios, verificaciones de nodos y documentos elaborados por {deleting.name} conservarán su autoría y registro de auditoría intactos.
                        </p>
                        {error && <Alert tone="error">{error}</Alert>}
                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => setDeleting(null)}
                                className={secondary}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={remove}
                                className={danger}
                            >
                                {busy ? 'Desactivando…' : 'Desactivar usuario'}
                            </button>
                        </div>
                    </div>
                )}
            </Dialog>
        </OperationalLayout>
    );
}
