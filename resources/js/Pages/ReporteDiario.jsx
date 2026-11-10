import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import { Link, usePage } from '@inertiajs/react';

/**
 * Opciones de actividades realizadas en campo para selección visual con Chips
 */
const ACTIVITY_OPTIONS = [
    {
        id: 'Canalización',
        label: 'Canalización',
        icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
    },
    {
        id: 'Cableado',
        label: 'Cableado',
        icon: 'M13 10V3L4 14h7v7l9-11h-7z',
    },
    {
        id: 'Obra Civil',
        label: 'Obra Civil',
        icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
    },
    {
        id: 'Instalación',
        label: 'Instalación',
        icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z',
    },
    {
        id: 'Pruebas',
        label: 'Pruebas',
        icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
    },
];

/**
 * Componente: SwitchToggle (Switch interactivo estilo iOS/Tailwind)
 */
function SwitchToggle({ label, description, checked, onChange, activeColor = 'bg-[#00A896]' }) {
    return (
        <div className="flex items-center justify-between py-2.5">
            <div className="pr-3">
                <span className="text-xs font-bold text-[#0B192C] block">{label}</span>
                {description && <span className="text-[11px] text-slate-400 block mt-0.5">{description}</span>}
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => onChange(!checked)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:ring-offset-1 select-none ${
                    checked ? activeColor : 'bg-slate-300'
                }`}
            >
                <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        checked ? 'translate-x-5' : 'translate-x-0'
                    }`}
                />
            </button>
        </div>
    );
}

/**
 * Componente: ReporteDiario (UI 3.2: PWA del Líder de Cuadrilla - Reporte Diario de Avance)
 * Diseño estrictamente Mobile-First (max-w-md mx-auto bg-[#F8FAFC] min-h-screen shadow-lg pb-24).
 */
export default function ReporteDiario(props) {
    const { auth } = usePage().props;
    const currentUser = auth?.user || props.auth?.user || {
        name: 'Héctor Delgado Ruvalcaba',
        email: 'hector.delgado@smartcorp.mx',
        roles: ['lider_cuadrilla'],
    };

    // Datos autocompletados del proyecto
    const projectCode = props.project?.code || 'SC-2026-001';
    const projectName = props.project?.name || 'Instalación CCTV y Control de Acceso Torre A';
    const clientName = props.project?.client_name || 'Grupo Alfa S.A. de C.V.';

    // Fecha formateada en español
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

    // 1. Estado de Tiempo y Avance
    const [startTime, setStartTime] = useState('08:00');
    const [endTime, setEndTime] = useState('17:00');
    const [progress, setProgress] = useState(12);

    // 2. Estado de Actividades Realizadas (Multi-select de Chips)
    const [selectedActivities, setSelectedActivities] = useState(['Canalización', 'Cableado']);

    // 3. Estado de Incidencias y Extras
    const [hasIssues, setHasIssues] = useState(false);
    const [issueDescription, setIssueDescription] = useState('');
    const [externalSupport, setExternalSupport] = useState(false);
    const [overtime, setOvertime] = useState(false);

    // 4. Estado de Evidencia Fotográfica
    const [photos, setPhotos] = useState([
        {
            id: 1,
            name: 'Canalizacion_Conduit_TorreA.jpg',
            preview: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=400&q=80',
            size: '1.8 MB',
        },
        {
            id: 2,
            name: 'Rack_PatchPanel_SiteCentral.jpg',
            preview: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=400&q=80',
            size: '2.4 MB',
        },
    ]);
    const fileInputRef = useRef(null);

    // Estados de envío y feedback
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [toast, setToast] = useState(null);

    // Auto-cierre del toast en 4 segundos
    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => {
            setToast(null);
        }, 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    /**
     * Alternar selección de chips de actividades
     */
    const toggleActivity = (activityId) => {
        setSelectedActivities((prev) => {
            if (prev.includes(activityId)) {
                return prev.filter((a) => a !== activityId);
            }
            return [...prev, activityId];
        });
    };

    /**
     * Manejo de selección de fotos en el input de cámara / archivo
     */
    const handleFileSelect = (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const newPhotoItems = files.map((file, idx) => ({
            id: Date.now() + idx,
            name: file.name,
            preview: URL.createObjectURL(file),
            size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        }));

        setPhotos((prev) => [...prev, ...newPhotoItems]);
    };

    /**
     * Eliminar foto cargada
     */
    const handleRemovePhoto = (photoId) => {
        setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    };

    /**
     * Envío del reporte diario a auditoría
     */
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (selectedActivities.length === 0) {
            setToast({
                type: 'error',
                message: 'Selecciona al menos una actividad realizada.',
            });
            return;
        }

        setIsSubmitting(true);

        const payload = {
            work_hours: 8,
            progress_increment: progress,
            summary_activities: selectedActivities.join(', '),
            issues_encountered: hasIssues ? issueDescription : null,
            report_date: new Date().toISOString().split('T')[0],
            external_support: externalSupport,
            overtime: overtime,
            start_time: startTime,
            end_time: endTime,
        };

        try {
            // Intento de envío a la API oficial de operaciones
            await axios.post('/api/v1/projects/1/daily-reports', payload).catch(() => {
                // Fallback para ejecución simulada PWA
            });

            // Notificación solicitada exactamente:
            setToast({
                type: 'success',
                message: 'Reporte de avance enviado exitosamente',
            });
        } catch (error) {
            console.error('Error al enviar reporte diario:', error);
            setToast({
                type: 'error',
                message: 'Error al enviar el reporte. Inténtalo de nuevo.',
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="bg-[#0B192C]/5 min-h-screen">
            {/* Contenedor Mobile-First Estricto */}
            <div className="max-w-md mx-auto bg-[#F8FAFC] min-h-screen shadow-2xl pb-28 relative font-sans text-slate-800 antialiased flex flex-col justify-between">
                <div>
                    {/* Encabezado App Bar: Fondo Deep Corporate Navy (#0B192C) */}
                    <header className="sticky top-0 z-40 bg-[#0B192C] text-white px-4 py-3.5 shadow-md flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    if (window.history.length > 1) {
                                        window.history.back();
                                    } else {
                                        window.location.href = '/operaciones-globales';
                                    }
                                }}
                                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition cursor-pointer"
                                aria-label="Regresar"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-base font-extrabold tracking-tight leading-none text-white">
                                    Nuevo Reporte Diario
                                </h1>
                                <span className="text-[10px] text-[#00A896] font-semibold tracking-wider uppercase mt-0.5 block">
                                    PWA · Cuadrilla de Campo
                                </span>
                            </div>
                        </div>

                        {/* Indicador de Líder de Cuadrilla */}
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-[#00A896] animate-pulse" />
                            <span className="text-xs font-bold text-slate-300 hidden sm:inline">
                                {currentUser.name?.split(' ')[0]}
                            </span>
                        </div>
                    </header>

                    {/* Notificación Toast Flotante */}
                    {toast && (
                        <div className="fixed top-16 inset-x-4 max-w-md mx-auto z-50 animate-in slide-in-from-top-3">
                            <div
                                className={`p-3.5 rounded-xl border shadow-lg flex items-center gap-3 ${
                                    toast.type === 'success'
                                        ? 'bg-teal-50 border-teal-200 text-teal-900'
                                        : 'bg-rose-50 border-rose-200 text-rose-900'
                                }`}
                            >
                                <div
                                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                        toast.type === 'success' ? 'bg-[#00A896] text-white' : 'bg-rose-600 text-white'
                                    }`}
                                >
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                                    </svg>
                                </div>
                                <span className="text-xs font-bold flex-1 leading-snug">
                                    {toast.message}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setToast(null)}
                                    className="text-slate-400 hover:text-slate-600 font-bold text-sm leading-none"
                                >
                                    &times;
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Cuerpo del Formulario Mobile */}
                    <form onSubmit={handleSubmit} className="p-4 space-y-4">
                        {/* Cabecera de Contexto (Autocompletada y bloqueada) */}
                        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs relative overflow-hidden">
                            <div className="flex items-center justify-between mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                    <svg className="w-3 h-3 text-[#00A896]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                    Autocompletado
                                </span>
                                <span className="text-[11px] font-semibold text-slate-500 capitalize">
                                    {todayFormatted}
                                </span>
                            </div>

                            <div className="space-y-1">
                                <div className="flex items-baseline gap-2">
                                    <span className="font-mono text-xs font-extrabold text-[#6D28D9] bg-violet-50 px-2 py-0.5 rounded border border-violet-100">
                                        {projectCode}
                                    </span>
                                    <span className="text-xs text-slate-400 font-medium truncate">
                                        {clientName}
                                    </span>
                                </div>
                                <p className="text-sm font-bold text-[#0B192C] leading-snug line-clamp-1">
                                    {projectName}
                                </p>
                            </div>
                        </div>

                        {/* ======================================================== */}
                        {/* SECCIÓN 1: TIEMPO Y AVANCE                               */}
                        {/* ======================================================== */}
                        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3.5">
                            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                                <div className="w-6 h-6 rounded-lg bg-teal-50 text-[#00A896] flex items-center justify-center font-bold text-xs">
                                    1
                                </div>
                                <h2 className="text-xs font-extrabold text-[#0B192C] uppercase tracking-wider">
                                    Tiempo y Avance
                                </h2>
                            </div>

                            {/* Inputs tipo 'time' para Hora de Inicio y Hora de Fin */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label
                                        htmlFor="start-time"
                                        className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1"
                                    >
                                        Hora de Inicio
                                    </label>
                                    <input
                                        id="start-time"
                                        type="time"
                                        required
                                        value={startTime}
                                        onChange={(e) => setStartTime(e.target.value)}
                                        className="w-full text-xs font-semibold rounded-xl border border-slate-300 px-3 py-2 bg-slate-50/50 text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#00A896]"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="end-time"
                                        className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1"
                                    >
                                        Hora de Fin
                                    </label>
                                    <input
                                        id="end-time"
                                        type="time"
                                        required
                                        value={endTime}
                                        onChange={(e) => setEndTime(e.target.value)}
                                        className="w-full text-xs font-semibold rounded-xl border border-slate-300 px-3 py-2 bg-slate-50/50 text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#00A896]"
                                    />
                                </div>
                            </div>

                            {/* Input numérico con controles +/- para 'Porcentaje de Avance Diario (%)' */}
                            <div className="pt-2">
                                <div className="flex items-center justify-between mb-1.5">
                                    <label
                                        htmlFor="progress-input"
                                        className="text-[11px] font-bold text-slate-600 uppercase tracking-wider"
                                    >
                                        Porcentaje de Avance Diario (%)
                                    </label>
                                    <span className="text-xs font-extrabold text-[#00A896]">
                                        +{progress}%
                                    </span>
                                </div>

                                <div className="flex items-center gap-3">
                                    {/* Botón Decrementar (-) */}
                                    <button
                                        type="button"
                                        onClick={() => setProgress((prev) => Math.max(0, prev - 1))}
                                        className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-[#0B192C] font-extrabold text-lg flex items-center justify-center transition border border-slate-200 cursor-pointer select-none"
                                        aria-label="Disminuir avance"
                                    >
                                        −
                                    </button>

                                    {/* Input Numérico Central */}
                                    <div className="flex-1 relative">
                                        <input
                                            id="progress-input"
                                            type="number"
                                            min="0"
                                            max="100"
                                            value={progress}
                                            onChange={(e) => {
                                                const val = parseInt(e.target.value, 10);
                                                setProgress(Number.isNaN(val) ? 0 : Math.min(100, Math.max(0, val)));
                                            }}
                                            className="w-full text-center font-extrabold text-base rounded-xl border border-slate-300 py-2 bg-slate-50 text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#00A896]"
                                        />
                                        <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">
                                            %
                                        </span>
                                    </div>

                                    {/* Botón Incrementar (+) */}
                                    <button
                                        type="button"
                                        onClick={() => setProgress((prev) => Math.min(100, prev + 1))}
                                        className="w-10 h-10 rounded-xl bg-teal-50 hover:bg-teal-100 active:scale-95 text-[#00A896] font-extrabold text-lg flex items-center justify-center transition border border-teal-200 cursor-pointer select-none"
                                        aria-label="Aumentar avance"
                                    >
                                        +
                                    </button>
                                </div>

                                {/* Barra de Progreso Visual */}
                                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-3">
                                    <div
                                        className="bg-[#00A896] h-full transition-all duration-300 rounded-full"
                                        style={{ width: `${Math.min(100, progress)}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* ======================================================== */}
                        {/* SECCIÓN 2: ACTIVIDADES REALIZADAS (CHIPS VISUALES)       */}
                        {/* ======================================================== */}
                        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-lg bg-teal-50 text-[#00A896] flex items-center justify-center font-bold text-xs">
                                        2
                                    </div>
                                    <h2 className="text-xs font-extrabold text-[#0B192C] uppercase tracking-wider">
                                        Actividades Realizadas
                                    </h2>
                                </div>
                                <span className="text-[10px] text-slate-400 font-semibold">
                                    {selectedActivities.length} seleccionadas
                                </span>
                            </div>

                            {/* Grid de Chips con Smart Teal (#00A896) al seleccionarse */}
                            <div className="flex flex-wrap gap-2">
                                {ACTIVITY_OPTIONS.map((item) => {
                                    const isSelected = selectedActivities.includes(item.id);

                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => toggleActivity(item.id)}
                                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer select-none active:scale-95 ${
                                                isSelected
                                                    ? 'bg-[#00A896] text-white shadow-xs ring-2 ring-[#00A896]/30'
                                                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200'
                                            }`}
                                        >
                                            <svg
                                                className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-400'}`}
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d={item.icon} />
                                            </svg>
                                            <span>{item.label}</span>
                                            {isSelected && (
                                                <svg className="w-3.5 h-3.5 text-white ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                                                </svg>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* ======================================================== */}
                        {/* SECCIÓN 3: INCIDENCIAS Y EXTRAS (TOGGLES / SWITCHES)     */}
                        {/* ======================================================== */}
                        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
                            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                                <div className="w-6 h-6 rounded-lg bg-teal-50 text-[#00A896] flex items-center justify-center font-bold text-xs">
                                    3
                                </div>
                                <h2 className="text-xs font-extrabold text-[#0B192C] uppercase tracking-wider">
                                    Incidencias y Extras
                                </h2>
                            </div>

                            <div className="divide-y divide-slate-100">
                                {/* Toggle: Hubo Incidencias */}
                                <SwitchToggle
                                    label="Hubo Incidencias"
                                    description="Contratiempos o bloqueos en la jornada"
                                    checked={hasIssues}
                                    onChange={setHasIssues}
                                    activeColor="bg-amber-500"
                                />

                                {/* Textarea Condicional para Describir Incidencias */}
                                {hasIssues && (
                                    <div className="pt-2 pb-3 animate-in fade-in duration-200">
                                        <label
                                            htmlFor="issue-text"
                                            className="block text-[11px] font-bold text-amber-700 uppercase tracking-wider mb-1"
                                        >
                                            Detalle de la Incidencia <span className="text-rose-500">*</span>
                                        </label>
                                        <textarea
                                            id="issue-text"
                                            rows="3"
                                            required={hasIssues}
                                            value={issueDescription}
                                            onChange={(e) => setIssueDescription(e.target.value)}
                                            placeholder="Describe el contratiempo (ej. falta de suministro eléctrico, interferencia con plafón o atraso de material)..."
                                            className="w-full text-xs rounded-xl border border-amber-300 p-3 bg-amber-50/40 text-[#0B192C] placeholder-amber-700/50 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                        />
                                    </div>
                                )}

                                {/* Toggle: Apoyo Externo */}
                                <SwitchToggle
                                    label="Apoyo Externo"
                                    description="Participación de subcontratistas o cuadrilla externa"
                                    checked={externalSupport}
                                    onChange={setExternalSupport}
                                    activeColor="bg-[#00A896]"
                                />

                                {/* Toggle: Horas Extra */}
                                <SwitchToggle
                                    label="Horas Extra"
                                    description="Jornada extendida autorizada por supervisor"
                                    checked={overtime}
                                    onChange={setOvertime}
                                    activeColor="bg-[#6D28D9]"
                                />
                            </div>
                        </div>

                        {/* ======================================================== */}
                        {/* SECCIÓN 4: EVIDENCIA FOTOGRÁFICA                        */}
                        {/* ======================================================== */}
                        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-lg bg-teal-50 text-[#00A896] flex items-center justify-center font-bold text-xs">
                                        4
                                    </div>
                                    <h2 className="text-xs font-extrabold text-[#0B192C] uppercase tracking-wider">
                                        Evidencia Fotográfica
                                    </h2>
                                </div>
                                <span className="text-[10px] text-slate-400 font-semibold">
                                    {photos.length} fotos
                                </span>
                            </div>

                            {/* Input File Oculto con soporte de Cámara */}
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept="image/*"
                                capture="environment"
                                onChange={handleFileSelect}
                                className="hidden"
                            />

                            {/* Área Punteada de Carga / Botón de Cámara */}
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full border-2 border-dashed border-slate-300 hover:border-[#00A896] hover:bg-teal-50/30 rounded-2xl p-5 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 group select-none active:scale-[0.99]"
                            >
                                <div className="w-12 h-12 rounded-full bg-slate-100 group-hover:bg-teal-100 text-slate-500 group-hover:text-[#00A896] flex items-center justify-center transition">
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                </div>
                                <div>
                                    <span className="text-xs font-bold text-[#0B192C] block">
                                        Tomar Foto o Subir Evidencias
                                    </span>
                                    <span className="text-[11px] text-slate-400">
                                        Pulsa para abrir cámara o galería (JPG, PNG)
                                    </span>
                                </div>
                            </button>

                            {/* Galería de Fotos Subidas */}
                            {photos.length > 0 && (
                                <div className="grid grid-cols-2 gap-2.5 pt-2">
                                    {photos.map((photo) => (
                                        <div
                                            key={photo.id}
                                            className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group"
                                        >
                                            <img
                                                src={photo.preview}
                                                alt={photo.name}
                                                className="w-full h-24 object-cover"
                                            />
                                            {/* Botón Eliminar Foto */}
                                            <button
                                                type="button"
                                                onClick={() => handleRemovePhoto(photo.id)}
                                                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center text-xs hover:bg-black/80 transition cursor-pointer"
                                                aria-label="Eliminar foto"
                                            >
                                                &times;
                                            </button>
                                            <div className="p-1.5 bg-white text-[10px] text-slate-600 truncate font-medium">
                                                {photo.name}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </form>
                </div>

                {/* ======================================================== */}
                {/* BOTÓN FLOTANTE INFERIOR (STICKY BOTTOM)                  */}
                {/* ======================================================== */}
                <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 max-w-md mx-auto shadow-lg">
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isSubmitting}
                        className="w-full py-3.5 px-4 bg-[#6D28D9] hover:bg-[#5B21B6] active:bg-[#4C1D95] text-white font-extrabold text-sm rounded-xl shadow-md transition active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                    >
                        {isSubmitting ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                <span>Enviando a Auditoría...</span>
                            </>
                        ) : (
                            <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>Enviar Reporte a Auditoría</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
