import { router } from '@inertiajs/react';
import { Icon } from '@/Components/UI';
import { input } from '@/Support/ui';

export default function ProjectSelector({ projects = [], project, path }) {
    return (
        <div className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm">
            <label htmlFor="workspace-project" className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-700">
                <Icon name="folder" className="h-4 w-4 text-[#00A896]" />
                Proyecto activo
            </label>
            <select
                id="workspace-project"
                value={project?.id || ''}
                disabled={!projects.length}
                onChange={(event) => router.get(path, { project_id: event.target.value }, { preserveScroll: true })}
                className={`${input} min-h-[44px]`}
            >
                {!projects.length && <option value="">No hay proyectos registrados</option>}
                {projects.map((item) => (
                    <option key={item.id} value={item.id}>
                        {item.code} · {item.name}
                    </option>
                ))}
            </select>
        </div>
    );
}
