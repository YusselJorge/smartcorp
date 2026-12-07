import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { Link, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { formatUserRoles } from '@/Components/SessionControls';
import { Alert, Badge, EmptyState, Field, Icon, LoadingBlock, Section, StatusBadge } from '@/Components/UI';
import { button, errorMessage, formatDate, input, secondary } from '@/Support/ui';
import { ownReports, reportSummary, whatsAppReportUrl } from '@/Support/dailyReport';

const ACTIVITY_OPTIONS = [
    { id: 'Canalización', label: 'Canalización', icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10' },
    { id: 'Cableado', label: 'Cableado', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
    { id: 'Obra Civil', label: 'Obra Civil', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
    { id: 'Instalación', label: 'Instalación', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z' },
    { id: 'Pruebas', label: 'Pruebas', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: 'Configuración', label: 'Configuración', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: 'Instalación de equipo', label: 'Instalación de equipo', icon: 'M4 5h16v10H4zM8 19h8m-4-4v4' },
    { id: 'Peinado/remates', label: 'Peinado/remates', icon: 'M4 6h16M4 12h16M4 18h16' },
    { id: 'Verificación de cableado', label: 'Verificación de cableado', icon: 'M5 13l4 4L19 7' },
    { id: 'Pruebas generales', label: 'Pruebas generales', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: 'Mantenimiento', label: 'Mantenimiento', icon: 'M12 3v18M3 12h18' },
    { id: 'Levantamiento/revisión en campo', label: 'Levantamiento/revisión en campo', icon: 'M12 21s7-5 7-11a7 7 0 10-14 0c0 6 7 11 7 11zm0-8a3 3 0 100-6 3 3 0 000 6z' },
];

export default function ReporteDiario(props) {
    const { props: { auth }, version } = usePage();
    const currentUser = auth?.user || { name: 'Sin sesión', email: '', roles: [] };
    const roleLabel = formatUserRoles(currentUser.roles);

    const projectId = props.project?.id || props.proyecto_id;
    const projectCode = props.project?.code || 'Proyecto';
    const projectName = props.project?.name || '';
    const clientName = props.project?.client_name || '';

    const todayFormatted = useMemo(() => {
        try {
            return new Intl.DateTimeFormat('es-MX', {
                weekday: 'short',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
            }).format(new Date());
        } catch {
            return new Date().toISOString().split('T')[0];
        }
    }, []);

    // Estados del formulario
    const [startTime, setStartTime] = useState('08:00');
    const [endTime, setEndTime] = useState('17:00');
    const [progress, setProgress] = useState(10);
    const [selectedActivities, setSelectedActivities] = useState(['Canalización', 'Cableado']);
    const [activityDescription, setActivityDescription] = useState('');
    const [hasIssues, setHasIssues] = useState(false);
    const [issueDescription, setIssueDescription] = useState('');
    const [externalSupport, setExternalSupport] = useState(false);
    const [overtime, setOvertime] = useState(false);
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [reportedProjectStatus, setReportedProjectStatus] = useState('');
    const [estimatedDays, setEstimatedDays] = useState('');
    const [estimatedTechnicians, setEstimatedTechnicians] = useState('');
    const [members, setMembers] = useState([]);
    const [history, setHistory] = useState([]);
    const [membersLoading, setMembersLoading] = useState(true);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [membersError, setMembersError] = useState('');
    const [historyError, setHistoryError] = useState('');
    const [contextAttempt, setContextAttempt] = useState(0);
    const [evidences, setEvidences] = useState([]);
    const fileInputRef = useRef(null);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [reportId, setReportId] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [sharingId, setSharingId] = useState(null);
    const [shareError, setShareError] = useState(null);

    useEffect(() => {
        setMembers([]);
        setSelectedMembers([]);
        setHistory([]);
    }, [projectId]);

    useEffect(() => {
        if (!projectId) return undefined;
        const controller = new AbortController();
        setMembersLoading(true);
        setHistoryLoading(true);
        setMembersError('');
        setHistoryError('');
        axios.get('/incorporacion', {
            params: { project_id: projectId },
            headers: { 'X-Inertia': 'true', 'X-Inertia-Version': version || '', 'X-Inertia-Partial-Component': 'OnboardingExpress', 'X-Inertia-Partial-Data': 'project' },
            signal: controller.signal,
        }).then(({ data }) => {
            if (!Array.isArray(data?.props?.project?.assignments)) throw new Error('No se recibieron los integrantes del proyecto.');
            const members = data.props.project.assignments
                .filter(a => ['lider_cuadrilla', 'apoyo_tecnico', 'tecnico'].includes(a.project_role))
                .map(a => a.user).filter(Boolean);
            const available = [...new Map(members.map(user => [user.id, user])).values()];
            setMembers(available);
            setSelectedMembers((previous) => previous.filter((selected) => available.some((member) => member.id === selected.id)));
        }).catch((error) => {
            if (!axios.isCancel(error)) setMembersError(error.response?.status === 409
                ? 'La aplicación se actualizó. Recarga la página para consultar los integrantes.'
                : 'No se pudieron cargar los integrantes del proyecto.');
        }).finally(() => { if (!controller.signal.aborted) setMembersLoading(false); });

        axios.get(`/api/v1/projects/${projectId}/daily-reports`, { signal: controller.signal })
            .then(({ data }) => {
                if (!Array.isArray(data)) throw new Error('No se recibió el historial.');
                setHistory(ownReports(data, currentUser.id));
            }).catch((error) => {
                if (!axios.isCancel(error)) setHistoryError('No se pudo cargar tu historial de reportes.');
            }).finally(() => { if (!controller.signal.aborted) setHistoryLoading(false); });
        return () => controller.abort();
    }, [projectId, currentUser.id, contextAttempt, version]);

    const toggleActivity = (activityId) => {
        setSelectedActivities((prev) =>
            prev.includes(activityId)
                ? prev.filter((id) => id !== activityId)
                : [...prev, activityId],
        );
    };

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;

        const newItems = files.map((file) => ({
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            file,
            previewUrl: URL.createObjectURL(file),
            caption: '',
            name: file.name,
            size: file.size,
            type: file.type.startsWith('video/') ? 'video' : 'image',
        }));

        setEvidences((prev) => [...prev, ...newItems]);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleRemoveEvidence = (idToRemove) => {
        setEvidences((prev) => {
            const item = prev.find((e) => e.id === idToRemove);
            if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
            return prev.filter((e) => e.id !== idToRemove);
        });
    };

    const handleCaptionChange = (id, newCaption) => {
        setEvidences((prev) =>
            prev.map((e) => (e.id === id ? { ...e, caption: newCaption } : e)),
        );
    };

    const handleSubmit = async (e) => {
        if (e?.preventDefault) e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');

        if (!projectId) {
            setErrorMsg('Selecciona un proyecto antes de enviar el reporte.');
            return;
        }

        if (selectedActivities.length === 0) {
            setErrorMsg('Selecciona al menos una actividad realizada en campo.');
            return;
        }

        setIsSubmitting(true);
        const formData = new FormData();
        const dateString = new Date().toISOString().split('T')[0];

        const minutes = (time) => time.split(':').reduce((hours, part) => hours * 60 + Number(part), 0);
        const duration = (minutes(endTime) - minutes(startTime) + 1440) % 1440;
        formData.append('work_hours', String(Math.round(duration / 60 * 100) / 100));
        formData.append('progress_increment', String(progress));
        const reportDetails = reportSummary({
            activities: selectedActivities, description: activityDescription, members: selectedMembers,
            startTime, endTime, overtime, externalSupport, projectStatus: reportedProjectStatus,
            days: estimatedDays, technicians: estimatedTechnicians,
        });
        formData.append('summary_activities', reportDetails);
        formData.append('report_date', dateString);
        if (hasIssues && issueDescription) {
            formData.append('issues_encountered', issueDescription);
        }
        formData.append('external_support', externalSupport ? '1' : '0');
        formData.append('overtime', overtime ? '1' : '0');
        formData.append('start_time', startTime);
        formData.append('end_time', endTime);

        let fileIndex = 0;
        evidences.forEach((item) => {
            if (item.file) {
                formData.append(`evidences[${fileIndex}][file]`, item.file);
                formData.append(`evidences[${fileIndex}][caption]`, item.caption || '');
                fileIndex++;
            }
        });

        try {
            const response = await axios.post(`/api/v1/projects/${projectId}/daily-reports`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const createdId = response.data?.data?.id;
            if (!createdId) throw new Error('El servidor no confirmó el registro del reporte.');
            setReportId(createdId);
            setHistory((previous) => [response.data.data, ...previous]);
            setContextAttempt((value) => value + 1);
            setIsSubmitted(true);
            setSuccessMsg('Reporte de avance diario enviado a auditoría.');
        } catch (error) {
            const errors = error.response?.data?.errors;
            setErrorMsg(errors ? Object.values(errors).flat().join(' ') : (error.response?.data?.message || error.message || 'No se pudo guardar el reporte.'));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleWhatsAppShare = async (id) => {
        if (!id || sharingId !== null) return;
        setSharingId(id);
        setShareError(null);
        const popup = window.open('about:blank', '_blank');
        if (popup) popup.opener = null;
        try {
            const { data } = await axios.post(`/api/v1/daily-reports/${id}/share-link`);
            if (!data?.pdf_url) throw new Error('El servidor no devolvió un enlace para compartir.');
            const url = whatsAppReportUrl(projectCode, id, data.pdf_url);
            if (popup) popup.location.href = url;
            else window.location.assign(url);
        } catch (error) {
            popup?.close();
            setShareError({ id, message: error.response?.data?.message || error.message || 'No se pudo generar el enlace para compartir.' });
        } finally {
            setSharingId(null);
        }
    };

    return (
        <div className="max-w-xl mx-auto space-y-6 pb-20 sm:pb-8">
            {errorMsg && <Alert tone="error" onDismiss={() => setErrorMsg('')}>{errorMsg}</Alert>}
            {successMsg && <Alert tone="success" onDismiss={() => setSuccessMsg('')}>{successMsg}</Alert>}

            {/* Cabecera de Contexto del Proyecto */}
            <div className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs font-bold text-[#007f72] bg-teal-50 px-2.5 py-0.5 rounded border border-teal-100">
                        {projectCode}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                        {todayFormatted}
                    </span>
                </div>
                <h2 className="text-base font-bold text-[#0B192C]">
                    {projectName || 'Proyecto seleccionado'}
                </h2>
                {clientName && (
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">Cliente: {clientName}</p>
                )}
                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Responsable: <strong className="text-slate-800">{currentUser.name}</strong></span>
                    <span className="text-[#007f72] font-semibold">{roleLabel}</span>
                </div>
                <a href="#historial-reportes" className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg text-sm font-semibold text-[#007f72] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896]">
                    <Icon name="clock" className="h-4 w-4" /> Ver mis reportes
                </a>
            </div>

            {/* VISTA POST-ENVÍO EXITOSO */}
            {isSubmitted ? (
                <Section
                    title="Reporte Enviado Exitosamente"
                    description="El reporte fue registrado en el sistema y se encuentra listo para auditoría técnica."
                    actions={<Badge tone="green" icon="checkCircle">Enviado</Badge>}
                >
                    <div className="space-y-4">
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-950 space-y-1.5">
                            <p className="font-bold text-sm">Folio de reporte #{reportId}</p>
                            <p>Actividades: {selectedActivities.join(', ')}</p>
                            {activityDescription.trim() && <p className="whitespace-pre-wrap">Descripción: {activityDescription.trim()}</p>}
                            {selectedMembers.length > 0 && <p>Integrantes: {selectedMembers.map((member) => member.name).join(', ')}</p>}
                            <p>Horas extra: {overtime ? 'Sí' : 'No'}</p>
                            {reportedProjectStatus && <p>Estado reportado: {reportedProjectStatus}</p>}
                            {estimatedDays !== '' && <p>Días estimados para terminar: {estimatedDays}</p>}
                            {estimatedTechnicians !== '' && <p>Técnicos estimados para terminar: {estimatedTechnicians}</p>}
                            <p>Incremento de avance: +{progress}%</p>
                            <p>Evidencias adjuntas: {evidences.length} archivo(s)</p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 pt-2">
                            <a
                                href={`/api/v1/daily-reports/${reportId}/export/pdf`}
                                target="_blank"
                                rel="noreferrer"
                                className={`${secondary} text-xs justify-center flex-1 min-h-[44px]`}
                            >
                                <Icon name="download" className="h-4 w-4" />
                                Ver PDF firmado
                            </a>
                            <a
                                href={`/api/v1/daily-reports/${reportId}/export/word`}
                                target="_blank"
                                rel="noreferrer"
                                className={`${secondary} text-xs justify-center flex-1 min-h-[44px]`}
                            >
                                <Icon name="download" className="h-4 w-4" />
                                Descargar Word
                            </a>
                        </div>

                        {shareError?.id === reportId && <Alert tone="error" onDismiss={() => setShareError(null)}>{shareError.message}</Alert>}
                        <button
                            type="button"
                            onClick={() => handleWhatsAppShare(reportId)}
                            disabled={sharingId !== null}
                            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#168148] px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-[#126b3c] transition disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#168148] focus-visible:ring-offset-2"
                        >
                            <Icon name="link" className="h-4 w-4" />
                            {sharingId === reportId ? 'Preparando enlace…' : 'Compartir reporte por WhatsApp'}
                        </button>

                        <div className="pt-2 text-center">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsSubmitted(false);
                                    setReportId(null);
                                    setEvidences([]);
                                    setSelectedActivities(['Canalización']);
                                    setActivityDescription('');
                                    setSelectedMembers([]);
                                    setReportedProjectStatus('');
                                    setEstimatedDays('');
                                    setEstimatedTechnicians('');
                                    setOvertime(false);
                                    setExternalSupport(false);
                                    setHasIssues(false);
                                    setIssueDescription('');
                                }}
                                className="text-xs text-[#007f72] font-semibold hover:underline"
                            >
                                Capturar otro reporte
                            </button>
                        </div>
                    </div>
                </Section>
            ) : (
                /* FORMULARIO DE REPORTE DIARIO (MOBILE-FIRST) */
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* SECCIÓN 1: TIEMPO Y AVANCE */}
                    <Section title="1. Tiempo y Avance Físico">
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Hora de inicio" required>
                                    <input
                                        type="time"
                                        required
                                        className={`${input} min-h-[44px] text-center font-semibold`}
                                        value={startTime}
                                        onChange={(e) => setStartTime(e.target.value)}
                                    />
                                </Field>
                                <Field label="Hora de fin" required>
                                    <input
                                        type="time"
                                        required
                                        className={`${input} min-h-[44px] text-center font-semibold`}
                                        value={endTime}
                                        onChange={(e) => setEndTime(e.target.value)}
                                    />
                                </Field>
                            </div>

                            <Field label="Porcentaje de avance hoy (%)" required help="Incremento porcentual atribuible a la jornada">
                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setProgress((p) => Math.max(0, p - 5))}
                                        className="h-11 w-11 rounded-xl border border-slate-300 bg-white text-lg font-bold text-slate-700 shadow-2xs hover:bg-slate-50 flex items-center justify-center"
                                    >
                                        -
                                    </button>
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        required
                                        className={`${input} min-h-[44px] text-center text-lg font-bold`}
                                        value={progress}
                                        onChange={(e) => setProgress(Number(e.target.value) || 0)}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setProgress((p) => Math.min(100, p + 5))}
                                        className="h-11 w-11 rounded-xl border border-slate-300 bg-white text-lg font-bold text-slate-700 shadow-2xs hover:bg-slate-50 flex items-center justify-center"
                                    >
                                        +
                                    </button>
                                </div>
                            </Field>
                        </div>
                    </Section>

                    <Section title="2. Integrantes" description="Selecciona al personal que participó en la jornada.">
                        {membersLoading ? <LoadingBlock label="Cargando integrantes…" /> : membersError ? (
                            <Alert tone="error">{membersError} <button type="button" className="font-semibold underline" onClick={() => setContextAttempt((value) => value + 1)}>Reintentar</button></Alert>
                        ) : members.length ? (
                            <fieldset className="space-y-2">
                                <legend className="sr-only">Integrantes de las cuadrillas asignadas</legend>
                                {members.map((member) => (
                                    <label key={member.id} className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-sm font-medium text-slate-800">
                                        <input
                                            type="checkbox"
                                            checked={selectedMembers.some((selected) => selected.id === member.id)}
                                            onChange={(event) => setSelectedMembers((previous) => event.target.checked
                                                ? [...previous, { id: member.id, name: member.name }]
                                                : previous.filter((selected) => selected.id !== member.id))}
                                            className="h-5 w-5 rounded border-slate-300 text-[#007f72] focus:ring-[#00A896]"
                                        />
                                        {member.name}
                                    </label>
                                ))}
                            </fieldset>
                        ) : <EmptyState icon="users" title="Sin integrantes asignados" description="No hay integrantes activos en las cuadrillas asignadas a este proyecto." />}
                    </Section>

                    {/* SECCIÓN 2: ACTIVIDADES REALIZADAS (CHIPS) */}
                    <Section title="3. Actividades Realizadas" description="Selecciona las actividades ejecutadas en la jornada.">
                        <div className="flex flex-wrap gap-2">
                            {ACTIVITY_OPTIONS.map((item) => {
                                const selected = selectedActivities.includes(item.id);
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => toggleActivity(item.id)}
                                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 border ${
                                            selected
                                                ? 'bg-[#00A896] text-white border-[#00A896] shadow-xs'
                                                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                                        </svg>
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="mt-5 border-t border-slate-100 pt-5">
                            <Field label="Descripción de actividades" help="Describe lo realizado, el lugar y cualquier detalle relevante para el seguimiento.">
                                <textarea
                                    rows={4}
                                    placeholder="Por ejemplo: se instaló cableado en el segundo piso y se realizaron pruebas de conexión."
                                    className={`${input} min-h-[120px] resize-y`}
                                    value={activityDescription}
                                    onChange={(e) => setActivityDescription(e.target.value)}
                                />
                            </Field>
                        </div>
                    </Section>

                    {/* SECCIÓN 3: INCIDENCIAS Y EXTRAS */}
                    <Section title="4. Incidencias y Condiciones Especiales">
                        <div className="space-y-3">
                            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white cursor-pointer min-h-[44px]">
                                <span className="text-sm font-semibold text-slate-800">¿Se presentaron incidencias u obstáculos?</span>
                                <input
                                    type="checkbox"
                                    checked={hasIssues}
                                    onChange={(e) => setHasIssues(e.target.checked)}
                                    className="h-5 w-5 rounded border-slate-300 text-[#00A896] focus:ring-[#00A896]"
                                />
                            </label>

                            {hasIssues && (
                                <Field label="Descripción de la incidencia" required>
                                    <textarea
                                        rows={2}
                                        required
                                        placeholder="Detalla el problema (lluvia, corte eléctrico, falta de acceso)…"
                                        className={input}
                                        value={issueDescription}
                                        onChange={(e) => setIssueDescription(e.target.value)}
                                    />
                                </Field>
                            )}

                            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white cursor-pointer min-h-[44px]">
                                <span className="text-sm font-semibold text-slate-800">Se requirió apoyo técnico externo</span>
                                <input
                                    type="checkbox"
                                    checked={externalSupport}
                                    onChange={(e) => setExternalSupport(e.target.checked)}
                                    className="h-5 w-5 rounded border-slate-300 text-[#00A896] focus:ring-[#00A896]"
                                />
                            </label>

                            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white cursor-pointer min-h-[44px]">
                                <span className="text-sm font-semibold text-slate-800">¿Hubo horas extra?</span>
                                <input
                                    type="checkbox"
                                    checked={overtime}
                                    onChange={(e) => setOvertime(e.target.checked)}
                                    className="h-5 w-5 rounded border-slate-300 text-[#00A896] focus:ring-[#00A896]"
                                />
                            </label>
                        </div>
                    </Section>

                    <Section title="5. Estado y estimación" description="Registra cómo se encuentra el proyecto al finalizar la jornada.">
                        <div className="space-y-4">
                            <Field label="Estado del proyecto en este reporte" help="Este dato es informativo y no cambia el estado general del proyecto.">
                                <select className={`${input} min-h-[44px]`} value={reportedProjectStatus} onChange={(event) => setReportedProjectStatus(event.target.value)}>
                                    <option value="">Selecciona un estado</option>
                                    <option value="En curso">En curso</option>
                                    <option value="Pausado">Pausado</option>
                                    <option value="Terminado">Terminado</option>
                                </select>
                            </Field>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Días estimados para terminar">
                                    <input type="number" min="0" step="1" inputMode="numeric" className={`${input} min-h-[44px]`} value={estimatedDays} onChange={(event) => setEstimatedDays(event.target.value)} />
                                </Field>
                                <Field label="Técnicos estimados para terminar">
                                    <input type="number" min="0" step="1" inputMode="numeric" className={`${input} min-h-[44px]`} value={estimatedTechnicians} onChange={(event) => setEstimatedTechnicians(event.target.value)} />
                                </Field>
                            </div>
                        </div>
                    </Section>

                    {/* SECCIÓN 4: EVIDENCIAS FOTOGRÁFICAS Y VIDEOS */}
                    <Section title="6. Fotografías y Evidencias" description="Carga fotos o videos con notas explicativas.">
                        <div className="space-y-4">
                            <input
                                ref={fileInputRef}
                                id="evidence-input"
                                type="file"
                                multiple
                                accept="image/*,video/*"
                                className="sr-only"
                                onChange={handleFileChange}
                            />
                            <label
                                htmlFor="evidence-input"
                                className="flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white p-4 text-xs font-bold text-slate-700 hover:border-[#00A896] hover:text-[#007f72] transition"
                            >
                                <Icon name="camera" className="h-5 w-5 text-[#00A896]" />
                                <span>Tomar fotografía o añadir archivos</span>
                            </label>

                            {evidences.length > 0 && (
                                <div className="space-y-3">
                                    {evidences.map((item) => (
                                        <div
                                            key={item.id}
                                            className="flex gap-3 items-start p-3 rounded-xl border border-slate-200 bg-white"
                                        >
                                            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-900 flex items-center justify-center">
                                                {item.type === 'video' ? (
                                                    <video src={item.previewUrl} className="h-full w-full object-cover" />
                                                ) : (
                                                    <img src={item.previewUrl} alt="Evidencia" className="h-full w-full object-cover" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0 space-y-1.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] font-semibold text-slate-700 truncate">{item.name}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveEvidence(item.id)}
                                                        className="text-slate-400 hover:text-rose-600 p-1"
                                                        aria-label="Quitar evidencia"
                                                    >
                                                        <Icon name="x" className="h-4 w-4" />
                                                    </button>
                                                </div>
                                                <input
                                                    type="text"
                                                    placeholder="Añadir descripción (opcional)..."
                                                    className={`${input} text-xs py-1 px-2.5`}
                                                    value={item.caption}
                                                    onChange={(e) => handleCaptionChange(item.id, e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </Section>

                    {/* BOTÓN FLOTANTE INFERIOR FIJO EN MÓVIL */}
                    <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 p-3 sm:static sm:bg-transparent sm:border-0 sm:p-0">
                        <div className="max-w-xl mx-auto">
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className={`${button} w-full min-h-[48px] text-base font-bold shadow-md`}
                            >
                                <Icon name="checkCircle" className="h-5 w-5" />
                                {isSubmitting ? 'Enviando reporte…' : 'Enviar Reporte a Auditoría'}
                            </button>
                        </div>
                    </div>
                </form>
            )}
            <Section id="historial-reportes" title="Mis reportes" description="Historial de tus reportes diarios en este proyecto." actions={
                <button type="button" onClick={() => setContextAttempt((value) => value + 1)} disabled={historyLoading} className={`${secondary} text-xs`}>
                    <Icon name="refresh" className="h-4 w-4" /> Actualizar historial
                </button>
            }>
                {historyLoading ? <LoadingBlock label="Cargando historial…" /> : historyError ? (
                    <Alert tone="error">{historyError} <button type="button" className="font-semibold underline" onClick={() => setContextAttempt((value) => value + 1)}>Reintentar</button></Alert>
                ) : history.length ? (
                    <div className="space-y-3">
                        {history.map((report) => (
                            <article key={report.id} className="space-y-3 rounded-xl border border-slate-200 bg-white/70 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div><h3 className="text-sm font-bold text-[#0B192C]">Reporte #{report.id}</h3><p className="mt-1 text-xs text-slate-600">{formatDate(report.report_date)} · Avance: {report.progress_increment}%</p></div>
                                    <StatusBadge status={report.status} />
                                </div>
                                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{report.summary_activities}</p>
                                {report.issues_encountered && <p className="whitespace-pre-wrap text-sm text-slate-600"><strong>Incidencias:</strong> {report.issues_encountered}</p>}
                                {report.auditor_comments && <p className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><strong>Auditoría:</strong> {report.auditor_comments}</p>}
                                {shareError?.id === report.id && <Alert tone="error" onDismiss={() => setShareError(null)}>{shareError.message}</Alert>}
                                <div className="flex flex-wrap gap-2">
                                    <a href={`/api/v1/daily-reports/${report.id}/export/pdf`} target="_blank" rel="noreferrer" className={`${secondary} text-xs`}><Icon name="download" className="h-4 w-4" /> Ver PDF</a>
                                    <a href={`/api/v1/daily-reports/${report.id}/export/word`} target="_blank" rel="noreferrer" className={`${secondary} text-xs`}><Icon name="download" className="h-4 w-4" /> Descargar Word</a>
                                    <button
                                        type="button"
                                        onClick={() => handleWhatsAppShare(report.id)}
                                        disabled={sharingId !== null}
                                        className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A896] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                                    >
                                        <Icon name="link" className="h-4 w-4" />
                                        {sharingId === report.id ? 'Preparando enlace…' : 'Compartir por WhatsApp'}
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                ) : <EmptyState icon="clipboard" title="Aún no tienes reportes" description="Los reportes que envíes para este proyecto aparecerán aquí." />}
            </Section>
        </div>
    );
}

ReporteDiario.layout = (page) => (
    <OperationalLayout title="Reporte Diario · Instaladores">{page}</OperationalLayout>
);
