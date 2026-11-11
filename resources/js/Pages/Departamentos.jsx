import OperationalLayout from '@/Layouts/OperationalLayout';
import { Avatar, Badge, EmptyState, Icon, Section } from '@/Components/UI';

export default function Departamentos({ departments = [] }) {
    return (
        <OperationalLayout
            title="Departamentos"
            description="Estructura organizacional y directorio de colaboradores activos por área operativa."
        >
            <div className="grid gap-6 lg:grid-cols-2">
                {departments.map((department) => (
                    <Section
                        key={department.id}
                        title={department.name}
                        description={`${department.users?.length || 0} colaboradores asignados`}
                        actions={
                            <Badge tone="teal" icon="building">
                                Área
                            </Badge>
                        }
                    >
                        {department.users?.length > 0 ? (
                            <ul className="divide-y divide-slate-100">
                                {department.users.map((user) => (
                                    <li key={user.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                                        <Avatar name={user.name} />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-[#0B192C]">{user.name}</p>
                                            <p className="break-all text-xs text-slate-500">{user.email}</p>
                                            {user.roles?.length > 0 && (
                                                <div className="mt-1.5 flex flex-wrap gap-1">
                                                    {user.roles.map((role) => (
                                                        <span
                                                            key={role.id || role.slug || role.name}
                                                            className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200"
                                                        >
                                                            {role.name || role.slug}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <EmptyState
                                icon="users"
                                title="Sin colaboradores asignados"
                                description="Actualmente no hay usuarios registrados en este departamento."
                            />
                        )}
                    </Section>
                ))}
            </div>

            {!departments.length && (
                <EmptyState
                    icon="building"
                    title="No hay departamentos registrados"
                    description="Los departamentos creados en el sistema se mostrarán aquí."
                />
            )}
        </OperationalLayout>
    );
}
