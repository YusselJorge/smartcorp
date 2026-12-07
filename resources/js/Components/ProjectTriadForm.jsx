import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { Alert, Field, Section } from '@/Components/UI';
import { button, input } from '@/Support/ui';

export default function ProjectTriadForm({ projects, encargados, auditores }) {
    const [projectId, setProjectId] = useState('');
    const [saved, setSaved] = useState(false);
    const project = projects.find((entry) => String(entry.id) === String(projectId));
    const form = useForm({
        encargado_id: '', auditor_id: '', executing_area: 'Proyectos',
        project_category: 'Experto', client_category: '2', sap_code: '',
    });

    function select(id) {
        setProjectId(id);
        setSaved(false);
        form.clearErrors();
        const selected = projects.find((entry) => String(entry.id) === id);
        form.setData({
            encargado_id: selected?.assignments?.find((assignment) => assignment.project_role === 'encargado_proyecto')?.user_id ?? '',
            auditor_id: selected?.assignments?.find((assignment) => assignment.project_role === 'auditor_proyecto')?.user_id ?? '',
            executing_area: selected?.executing_area ?? 'Proyectos',
            project_category: selected?.project_category ?? 'Experto',
            client_category: selected?.client_category ?? '2',
            sap_code: selected?.sap_code ?? '',
        });
    }

    function submit(event) {
        event.preventDefault();
        form.post('/dashboard/proyectos/' + project.id + '/asignar-triada', {
            preserveScroll: true, onSuccess: () => setSaved(true),
        });
    }

    return <Section title="Asignación de tríada y categorías" description="Asigna encargado y auditor. El proyecto pasa a En curso cuando tenga folio SAP.">
        {saved && <Alert tone="success">Tríada y categorías guardadas.</Alert>}
        {!!Object.keys(form.errors).length && <Alert tone="error">{Object.values(form.errors).join(' ')}</Alert>}
        <form onSubmit={submit} className="space-y-4">
            <Field label="Proyecto">
                <select className={input} required value={projectId} disabled={form.processing} onChange={(event) => select(event.target.value)}>
                    <option value="">Seleccionar proyecto</option>
                    {projects.filter((entry) => !entry.is_locked).map((entry) =>
                        <option key={entry.id} value={entry.id}>{entry.code} · {entry.name}</option>)}
                </select>
            </Field>
            {project && <div className="grid gap-4 sm:grid-cols-2">
                {[
                    ['encargado_id', 'Encargado de proyecto', encargados],
                    ['auditor_id', 'Auditor de proyecto', auditores],
                ].map(([key, label, users]) => <Field key={key} label={label}>
                    <select className={input} required value={form.data[key]} disabled={form.processing}
                        onChange={(event) => form.setData(key, event.target.value)}>
                        <option value="">Seleccionar responsable</option>
                        {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                    </select>
                </Field>)}
                {[
                    ['executing_area', 'Área ejecutora', 255], ['project_category', 'Categoría de proyecto', 50],
                    ['client_category', 'Categoría de cliente', 20], ['sap_code', 'Folio SAP', 100],
                ].map(([key, label, max]) => <Field key={key} label={label}>
                    <input className={input} maxLength={max} required={key !== 'sap_code'}
                        readOnly={key === 'sap_code' && Boolean(project.sap_code)} disabled={form.processing}
                        value={form.data[key]} onChange={(event) => form.setData(key, event.target.value)} />
                </Field>)}
            </div>}
            <button className={button} disabled={!project || project.is_locked || form.processing}>
                {form.processing ? 'Guardando…' : 'Guardar tríada y categorías'}
            </button>
        </form>
    </Section>;
}
