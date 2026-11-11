import { useEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, Avatar, Badge, Dialog, EmptyState, Field, Icon, Section, StatCard } from '@/Components/UI';
import { button, errorMessage, input, link, secondary } from '@/Support/ui';

export default function EquipoOperativo({
    users = [],
    crews: initialCrews = [],
    projects = [],
    departments = [],
}) {
    const [crews, setCrews] = useState(initialCrews);
    useEffect(() => setCrews(initialCrews), [initialCrews]);

    const [tab, setTab] = useState('crews'); // 'crews' | 'staff' | 'departments'
    const [search, setSearch] = useState('');
    const [department, setDepartment] = useState('');
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const emptyForm = { name: '', leader_id: '', project_id: '', member_ids: [] };
    const [form, setForm] = useState(emptyForm);

    const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

    async function save(event) {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.post('/api/v1/crews', {
                ...form,
                project_id: form.project_id || null,
            });
            setCrews((prev) => [data.data, ...prev]);
            setForm(emptyForm);
            setOpen(false);
            setTab('crews');
            setNotice('Cuadrilla registrada con éxito. Sus integrantes pueden acceder al expediente de obra.');
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    async function assign(crew, projectId) {
        setBusy(true);
        setError('');
        try {
            const { data } = await axios.patch(`/api/v1/crews/${crew.id}/project`, {
                project_id: projectId || null,
            });
            setCrews((prev) => prev.map((item) => (item.id === crew.id ? data.data : item)));
            setNotice(`Asignación de la cuadrilla "${crew.name}" actualizada.`);
            setTimeout(() => setNotice(''), 5000);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    const staff = users.filter((user) => {
        const q = search.toLowerCase().trim();
        const matchesSearch = !q || `${user.name} ${user.email}`.toLowerCase().includes(q);
        const matchesDept = !department || String(user.department_id) === department;
        return matchesSearch && matchesDept;
    });

    const assignedCrewsCount = crews.filter((c) => c.project_id).length;

    return (
        <OperationalLayout
            title="Equipo operativo"
            description="Administración de cuadrillas de instalación, personal de campo y distribución por áreas."
            actions={
                <button
                    type="button"
                    onClick={() => {
                        setError('');
                        setOpen(true);
                    }}
                    className={`${button} text-xs`}
                >
                    <Icon name="plus" className="h-3.5 w-3.5" />
                    Nueva cuadrilla
                </button>
            }
        >
            {notice && <Alert tone="success" onDismiss={() => setNotice('')}>{notice}</Alert>}
            {error && !open && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}

            {/* Métricas del personal */}
            <div className="grid gap-4 sm:grid-cols-3">
                <StatCard
                    label="Cuadrillas operativas"
                    value={crews.length}
                    icon="users"
                    tone="teal"
                    helper={`${assignedCrewsCount} activas en obra`}
                />
                <StatCard
                    label="Cuadrillas asignadas"
                    value={assignedCrewsCount}
                    icon="folder"
                    tone="navy"
                    helper={`${crews.length - assignedCrewsCount} disponibles en base`}
                />
                <StatCard
                    label="Personal activo"
                    value={users.length}
                    icon="building"
                    tone="violet"
                    helper={`${departments.length} departamentos registrados`}
                />
            </div>

            {/* Pestañas de navegación interna */}
            <div className="flex border-b border-slate-200">
                <div className="flex gap-4">
                    {[
                        { key: 'crews', label: 'Cuadrillas en obra', count: crews.length },
                        { key: 'staff', label: 'Directorio de personal', count: users.length },
                        { key: 'departments', label: 'Departamentos', count: departments.length },
                    ].map((item) => {
                        const active = tab === item.key;
                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setTab(item.key)}
                                className={`flex items-center gap-2 border-b-2 py-3 px-1 text-sm font-semibold transition ${
                                    active
                                        ? 'border-[#00A896] text-[#007f72]'
                                        : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                                }`}
                            >
                                <span>{item.label}</span>
                                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                    active ? 'bg-teal-50 text-[#007f72]' : 'bg-slate-100 text-slate-600'
                                }`}>
                                    {item.count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* PESTAÑA 1: CUADRILLAS */}
            {tab === 'crews' && (
                <div className="space-y-4">
                    <div className="grid gap-4 lg:grid-cols-2">
                        {crews.map((crew) => (
                            <article
                                key={crew.id}
                                className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm transition hover:border-[#00A896]/60 hover:shadow-sm space-y-4"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#007f72]">
                                                <Icon name="users" className="h-4 w-4" />
                                            </span>
                                            <h3 className="text-base font-bold text-[#0B192C]">{crew.name}</h3>
                                        </div>
                                    </div>
                                    <Badge tone={crew.project ? 'green' : 'slate'} icon={crew.project ? 'folder' : 'box'}>
                                        {crew.project ? 'En obra' : 'En base'}
                                    </Badge>
                                </div>

                                {/* Responsable Líder */}
                                <div className="rounded-lg bg-slate-50 p-3 border border-slate-200/80 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <Avatar name={crew.leader?.name} />
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#007f72]">Líder de Cuadrilla</span>
                                            <p className="text-sm font-bold text-slate-900 truncate">
                                                {crew.leader?.name || 'Sin líder'}
                                                {!crew.leader?.is_active && (
                                                    <span className="ml-1 text-xs font-normal text-rose-600">(inactivo)</span>
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="text-xs text-slate-500 font-medium">
                                        {crew.members?.length || 0} integrantes
                                    </span>
                                </div>

                                {/* Integrantes */}
                                <div>
                                    <p className="text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wide">
                                        Técnicos e Instaladores
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {crew.members?.length ? (
                                            crew.members.map((member) => (
                                                <span
                                                    key={member.id}
                                                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 border border-slate-200/80"
                                                >
                                                    <Avatar name={member.name} size="h-4 w-4 text-[9px]" />
                                                    {member.name}
                                                </span>
                                            ))
                                        ) : (
                                            <span className="text-xs italic text-slate-400">Sin integrantes adicionales</span>
                                        )}
                                    </div>
                                </div>

                                {/* Asignación de Proyecto */}
                                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex-1 min-w-0">
                                        <label htmlFor={`crew-${crew.id}-project`} className="block text-xs font-bold uppercase text-slate-500 mb-1">
                                            Proyecto Asignado
                                        </label>
                                        <select
                                            id={`crew-${crew.id}-project`}
                                            disabled={busy}
                                            className={`${input} text-xs py-1.5`}
                                            value={crew.project_id || ''}
                                            onChange={(e) => assign(crew, e.target.value)}
                                        >
                                            <option value="">Sin proyecto · En base</option>
                                            {projects.map((project) => (
                                                <option key={project.id} value={project.id}>
                                                    {project.code} · {project.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {crew.project && (
                                        <Link
                                            href={`/incorporacion?project_id=${crew.project.id}`}
                                            className={`self-end sm:self-auto shrink-0 ${secondary} text-xs`}
                                        >
                                            <Icon name="document" className="h-3.5 w-3.5 text-[#00A896]" />
                                            Expediente
                                        </Link>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>

                    {!crews.length && (
                        <EmptyState
                            icon="users"
                            title="No hay cuadrillas registradas"
                            description="Organiza al personal en cuadrillas y asígnalas a proyectos activos."
                            action={
                                <button
                                    type="button"
                                    onClick={() => setOpen(true)}
                                    className={button}
                                >
                                    Registrar primera cuadrilla
                                </button>
                            }
                        />
                    )}
                </div>
            )}

            {/* PESTAÑA 2: PERSONAL */}
            {tab === 'staff' && (
                <div className="space-y-4">
                    {/* Filtros de búsqueda */}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <div className="relative sm:col-span-2">
                            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                            <input
                                className={`${input} pl-9`}
                                placeholder="Buscar colaborador por nombre o correo…"
                                aria-label="Buscar personal"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <select
                            className={input}
                            aria-label="Filtrar por departamento"
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                        >
                            <option value="">Todos los departamentos</option>
                            {departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {staff.map((user) => {
                            const userCrews = crews.filter((c) =>
                                c.members?.some((m) => m.id === user.id) || c.leader_id === user.id,
                            );
                            return (
                                <div key={user.id} className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-4 shadow-sm space-y-3">
                                    <div className="flex items-start gap-3">
                                        <Avatar name={user.name} />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-bold text-[#0B192C]">{user.name}</p>
                                            <p className="break-all text-xs text-slate-500">{user.email}</p>
                                        </div>
                                    </div>

                                    <div className="space-y-1 text-xs text-slate-600">
                                        <p><span className="font-semibold text-slate-700">Área:</span> {user.department?.name || 'Sin departamento'}</p>
                                        <p>
                                            <span className="font-semibold text-slate-700">Cuadrilla:</span>{' '}
                                            {userCrews.length
                                                ? userCrews.map((c) => c.name).join(', ')
                                                : <span className="italic text-slate-400">Sin asignar</span>}
                                        </p>
                                    </div>

                                    {user.roles?.length > 0 && (
                                        <div className="flex flex-wrap gap-1 pt-1">
                                            {user.roles.map((role) => (
                                                <span
                                                    key={role.id || role.slug || role.name}
                                                    className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200/80"
                                                >
                                                    {role.name || role.slug}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {user.phone && (
                                        <div className="pt-2 border-t border-slate-100">
                                            <a
                                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007f72] hover:underline"
                                                href={`tel:${user.phone}`}
                                            >
                                                <Icon name="link" className="h-3 w-3" />
                                                {user.phone}
                                            </a>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {!staff.length && (
                        <EmptyState
                            icon="users"
                            title="No se encontraron colaboradores"
                            description="Intenta buscar con otros términos o cambiar el filtro de departamento."
                        />
                    )}
                </div>
            )}

            {/* PESTAÑA 3: DEPARTAMENTOS */}
            {tab === 'departments' && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {departments.map((d) => {
                        const count = users.filter((u) => u.department_id === d.id).length;
                        return (
                            <div key={d.id} className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm space-y-2">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-base font-bold text-[#0B192C]">{d.name}</h3>
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#007f72]">
                                        <Icon name="building" className="h-4 w-4" />
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 font-medium">
                                    {count} colaboradores activos en esta área
                                </p>
                                <div className="pt-3">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDepartment(String(d.id));
                                            setTab('staff');
                                        }}
                                        className="text-xs font-semibold text-[#007f72] hover:underline inline-flex items-center gap-1"
                                    >
                                        Ver personal del departamento
                                        <Icon name="chevronRight" className="h-3 w-3" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* MODAL DE NUEVA CUADRILLA (Dialog accesible) */}
            <Dialog
                open={open}
                onClose={() => setOpen(false)}
                title="Nueva Cuadrilla de Instalación"
                description="Registra el equipo de campo, define a su líder técnico y asigna la obra correspondiente."
                size="md"
                closeDisabled={busy}
            >
                <form onSubmit={save} className="space-y-4">
                    {error && <Alert tone="error">{error}</Alert>}

                    <Field label="Nombre de la cuadrilla" required>
                        <input
                            required
                            placeholder="Ej. Cuadrilla Alpha · Fibra Óptica"
                            className={input}
                            value={form.name}
                            onChange={(e) => update('name', e.target.value)}
                        />
                    </Field>

                    <Field label="Líder responsable" required>
                        <select
                            required
                            className={input}
                            value={form.leader_id}
                            onChange={(e) => update('leader_id', e.target.value)}
                        >
                            <option value="">Selecciona al líder de la cuadrilla</option>
                            {users.map((user) => (
                                <option key={user.id} value={user.id}>
                                    {user.name} ({user.department?.name || 'General'})
                                </option>
                            ))}
                        </select>
                    </Field>

                    <Field label="Proyecto asignado (opcional)">
                        <select
                            className={input}
                            value={form.project_id}
                            onChange={(e) => update('project_id', e.target.value)}
                        >
                            <option value="">Sin asignación inicial (En base)</option>
                            {projects.map((project) => (
                                <option key={project.id} value={project.id}>
                                    {project.code} · {project.name}
                                </option>
                            ))}
                        </select>
                    </Field>

                    <Field
                        label="Integrantes adicionales"
                        help="El líder seleccionado queda incluido automáticamente como responsable de la cuadrilla."
                    >
                        <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                            {users.map((user) => (
                                <label key={user.id} className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer hover:text-slate-900">
                                    <input
                                        type="checkbox"
                                        checked={form.member_ids.includes(user.id)}
                                        onChange={(e) =>
                                            update(
                                                'member_ids',
                                                e.target.checked
                                                    ? [...form.member_ids, user.id]
                                                    : form.member_ids.filter((id) => id !== user.id),
                                            )
                                        }
                                        className="rounded border-slate-300 text-[#00A896] focus:ring-[#00A896]"
                                    />
                                    <span className="font-medium">{user.name}</span>
                                    <span className="text-[11px] text-slate-400">({user.email})</span>
                                </label>
                            ))}
                        </div>
                    </Field>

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
                            {busy ? 'Guardando…' : 'Crear cuadrilla'}
                        </button>
                    </div>
                </form>
            </Dialog>
        </OperationalLayout>
    );
}
