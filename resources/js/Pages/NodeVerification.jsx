import React, { useState, useEffect, useRef } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';

/**
 * Datos demo de respaldo para previsualización inmediata si la BD o API está vacía
 */
const DEMO_NODES = [
    {
        id: 101,
        node_label: 'A-01',
        cable_meters: '14.50',
        photo_evidence_path: null,
        status: 'verificado',
        verifier: { id: 2, name: 'Darwin Bernal' },
        verified_at: '2026-11-04T01:15:00Z',
    },
    {
        id: 102,
        node_label: 'A-02',
        cable_meters: '18.25',
        photo_evidence_path: null,
        status: 'verificado',
        verifier: { id: 2, name: 'Darwin Bernal' },
        verified_at: '2026-11-04T01:45:00Z',
    },
    {
        id: 103,
        node_label: 'Rack-SITE-P03',
        cable_meters: '28.00',
        photo_evidence_path: null,
        status: 'verificado',
        verifier: { id: 8, name: 'Héctor Delgado' },
        verified_at: '2026-11-04T02:10:00Z',
    },
];

/**
 * Vista Móvil: UI 3.3 - Verificación de Nodos (PWA para Apoyo Técnico en Campo)
 * Design System Smart.corp: Surface (#F8FAFC), Deep Corporate Navy (#0B192C),
 * Smart Teal (#00A896), Accent Violet (#6D28D9)
 */
export default function NodeVerification({ project = null, initialNodes = [] }) {
    const { auth } = usePage().props;

    // Proyecto activo (prop o fallback demo)
    const currentProject = project || {
        id: 1,
        code: 'SC-2026-001',
        name: 'Implementación CCTV y Fibra Óptica Querétaro',
        client_name: 'Parque Industrial Bernardo Quintana',
    };

    // Estados del Formulario de Captura
    const [nodeLabel, setNodeLabel] = useState('');
    const [cableMeters, setCableMeters] = useState('');
    const [photoFile, setPhotoFile] = useState(null);
    const [photoPreview, setPhotoPreview] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formErrors, setFormErrors] = useState({});

    // Referencia para resetear el input tipo file
    const fileInputRef = useRef(null);

    // Listado de Nodos Recientes
    const [nodes, setNodes] = useState(
        Array.isArray(initialNodes) && initialNodes.length > 0 ? initialNodes : DEMO_NODES
    );
    const [isLoadingNodes, setIsLoadingNodes] = useState(false);

    // Notificación Toast
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
    };

    /**
     * Cargar listado reciente de nodos consumiendo el endpoint GET /api/v1/projects/{id}/nodes
     */
    const fetchRecentNodes = async () => {
        if (!currentProject?.id) return;
        setIsLoadingNodes(true);
        try {
            const response = await axios.get(`/api/v1/projects/${currentProject.id}/nodes`, {
                headers: { Accept: 'application/json' },
            });
            if (Array.isArray(response.data)) {
                setNodes(response.data.length > 0 ? response.data : DEMO_NODES);
            }
        } catch (error) {
            // Si la llamada GET falla por falta de sesión API en dev, se mantiene initialNodes o DEMO_NODES
            console.warn('GET /api/v1/projects/{id}/nodes:', error.message);
        } finally {
            setIsLoadingNodes(false);
        }
    };

    useEffect(() => {
        fetchRecentNodes();
    }, [currentProject?.id]);

    // Sincronizar si llegan nuevos initialNodes por props de Inertia
    useEffect(() => {
        if (Array.isArray(initialNodes) && initialNodes.length > 0) {
            setNodes(initialNodes);
        }
    }, [initialNodes]);

    /**
     * Manejador de selección de imagen con preview inmediato
     */
    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) {
            setPhotoFile(null);
            setPhotoPreview(null);
            return;
        }

        // Validación de tamaño (máximo 5MB según backend)
        if (file.size > 5 * 1024 * 1024) {
            setFormErrors((prev) => ({
                ...prev,
                photo_evidence_path: 'La imagen excede el límite máximo de 5MB.',
            }));
            return;
        }

        setFormErrors((prev) => ({ ...prev, photo_evidence_path: null }));
        setPhotoFile(file);

        const reader = new FileReader();
        reader.onloadend = () => {
            setPhotoPreview(reader.result);
        };
        reader.readAsDataURL(file);
    };

    /**
     * Remover imagen seleccionada
     */
    const handleRemovePhoto = () => {
        setPhotoFile(null);
        setPhotoPreview(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    /**
     * Enviar Formulario de Verificación mediante router.post con FormData
     */
    const handleSubmit = (e) => {
        e.preventDefault();

        // Validación en cliente
        const errors = {};
        if (!nodeLabel.trim()) {
            errors.node_label = 'La etiqueta del nodo es obligatoria.';
        }
        if (!cableMeters || isNaN(cableMeters) || Number(cableMeters) < 0) {
            errors.cable_meters = 'Ingresa una cantidad válida de metros.';
        }

        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            return;
        }

        setFormErrors({});
        setIsSubmitting(true);

        // Construir FormData con archivo de imagen incluido
        const formData = new FormData();
        formData.append('node_label', nodeLabel.trim());
        formData.append('cable_meters', cableMeters);
        if (photoFile) {
            formData.append('photo_evidence_path', photoFile);
        }

        const endpoint = `/api/v1/projects/${currentProject.id}/nodes`;

        // Ejecutar router.post según especificación de Inertia.js
        router.post(endpoint, formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: (page) => {
                showToast(`Nodo "${nodeLabel.trim()}" verificado y guardado con éxito.`, 'success');
                // Limpiar campos
                setNodeLabel('');
                setCableMeters('');
                handleRemovePhoto();
                // Refrescar listado
                fetchRecentNodes();
            },
            onError: (errs) => {
                setFormErrors(errs || {});
                showToast('Hubo un error al guardar el nodo. Revisa los campos.', 'error');
            },
            onFinish: () => {
                setIsSubmitting(false);
            },
        });
    };

    // Métricas rápidas calculadas
    const totalMeters = nodes.reduce((acc, curr) => acc + (parseFloat(curr.cable_meters) || 0), 0);

    return (
        <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-800 antialiased selection:bg-[#00A896] selection:text-white pb-12">
            {/* ======================================================== */}
            {/* ENCABEZADO MÓVIL (MOBILE-FIRST APP BAR)                   */}
            {/* Colores: Smart Teal (#00A896) o Deep Corporate Navy (#0B192C) */}
            {/* ======================================================== */}
            <header className="bg-[#0B192C] text-white shadow-md sticky top-0 z-40 border-b border-[#00A896]/30">
                <div className="max-w-md sm:max-w-xl mx-auto px-4 py-3.5 flex items-center justify-between">
                    {/* Botón Volver / Logo */}
                    <div className="flex items-center gap-3">
                        <Link
                            href={currentProject?.id ? `/proyectos/${currentProject.id}/kanban` : '/dashboard'}
                            className="p-2 -ml-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors"
                            aria-label="Regresar"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                            </svg>
                        </Link>
                        <div>
                            <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-black tracking-widest uppercase text-[#00A896]">
                                    UI 3.3 · Móvil
                                </span>
                                <span className="w-1.5 h-1.5 rounded-full bg-[#00A896] animate-pulse" />
                            </div>
                            <h1 className="text-base font-extrabold tracking-tight text-white leading-tight">
                                Verificación de Nodos
                            </h1>
                        </div>
                    </div>

                    {/* Badge de Técnico / Avatar */}
                    <div className="flex items-center gap-2">
                        <div className="text-right hidden xs:block">
                            <span className="text-[11px] font-bold text-slate-200 block leading-tight">
                                {auth?.user?.name || 'Técnico de Campo'}
                            </span>
                            <span className="text-[9px] font-semibold text-[#00A896] uppercase tracking-wider">
                                Apoyo Técnico
                            </span>
                        </div>
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#00A896] to-[#6D28D9] text-white flex items-center justify-center font-bold text-xs shadow-sm">
                            {auth?.user?.name ? auth.user.name.charAt(0) : 'T'}
                        </div>
                    </div>
                </div>

                {/* Sub-barra de Proyecto Activo */}
                <div className="bg-[#081322] px-4 py-2 border-t border-slate-800 text-xs">
                    <div className="max-w-md sm:max-w-xl mx-auto flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 truncate">
                            <span className="px-1.5 py-0.5 rounded-md bg-[#00A896]/20 text-[#00A896] text-[10px] font-mono font-bold shrink-0">
                                {currentProject.code || 'SC-PROYECTO'}
                            </span>
                            <span className="text-slate-300 font-medium truncate text-[11px]">
                                {currentProject.name}
                            </span>
                        </div>
                        <span className="text-[10px] font-bold text-slate-400 shrink-0">
                            {nodes.length} nodos
                        </span>
                    </div>
                </div>
            </header>

            {/* CONTENEDOR PRINCIPAL */}
            <main className="max-w-md sm:max-w-xl mx-auto px-4 pt-5 space-y-6">
                {/* TARJETA RESUMEN RÁPIDO */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00A896] flex items-center justify-center shrink-0">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                        <div className="min-w-0">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                Nodos Validados
                            </span>
                            <span className="text-lg font-black text-[#0B192C]">
                                {nodes.length}
                            </span>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center shrink-0">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                        </div>
                        <div className="min-w-0">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                Cable Instalado
                            </span>
                            <span className="text-lg font-black text-[#6D28D9]">
                                {totalMeters.toFixed(1)} <span className="text-xs font-semibold">m</span>
                            </span>
                        </div>
                    </div>
                </div>

                {/* ======================================================== */}
                {/* FORMULARIO DE CAPTURA DE NODO EN SITIO                   */}
                {/* ======================================================== */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 transition-all">
                    <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
                        <div className="w-8 h-8 rounded-xl bg-[#00A896]/10 text-[#00A896] flex items-center justify-center">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="text-sm font-extrabold text-[#0B192C]">
                                Captura de Nuevo Nodo
                            </h2>
                            <p className="text-[11px] text-slate-400">
                                Registra etiqueta, metraje y foto de evidencia física.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* INPUT: ETIQUETA DEL NODO */}
                        <div>
                            <label
                                htmlFor="node_label"
                                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                            >
                                Etiqueta del Nodo <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                    </svg>
                                </div>
                                <input
                                    id="node_label"
                                    type="text"
                                    value={nodeLabel}
                                    onChange={(e) => setNodeLabel(e.target.value)}
                                    placeholder="Ej. A-01, N-14, Rack-01/P-08"
                                    className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-[#0B192C] placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all ${
                                        formErrors.node_label ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'
                                    }`}
                                />
                            </div>
                            {formErrors.node_label && (
                                <p className="text-[11px] font-bold text-rose-500 mt-1">
                                    {formErrors.node_label}
                                </p>
                            )}
                        </div>

                        {/* INPUT: METROS DE CABLE */}
                        <div>
                            <label
                                htmlFor="cable_meters"
                                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                            >
                                Metros de Cable <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                                    </svg>
                                </div>
                                <input
                                    id="cable_meters"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={cableMeters}
                                    onChange={(e) => setCableMeters(e.target.value)}
                                    placeholder="Ej. 18.5"
                                    className={`w-full pl-10 pr-12 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-[#0B192C] placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all ${
                                        formErrors.cable_meters ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'
                                    }`}
                                />
                                <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-xs font-bold text-slate-400">
                                    metros
                                </div>
                            </div>
                            {formErrors.cable_meters && (
                                <p className="text-[11px] font-bold text-rose-500 mt-1">
                                    {formErrors.cable_meters}
                                </p>
                            )}
                        </div>

                        {/* INPUT TIPO FILE: SUBIR EVIDENCIA FOTOGRÁFICA */}
                        <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                Subir Evidencia Fotográfica
                            </label>

                            {photoPreview ? (
                                /* Vista previa de la imagen */
                                <div className="relative rounded-2xl overflow-hidden border-2 border-[#00A896] bg-slate-900 group">
                                    <img
                                        src={photoPreview}
                                        alt="Vista previa del nodo"
                                        className="w-full h-44 object-cover"
                                    />
                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-between p-3">
                                        <span className="text-[11px] font-bold text-white bg-black/60 px-2.5 py-1 rounded-lg backdrop-blur-xs">
                                            {photoFile?.name || 'Foto de evidencia'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={handleRemovePhoto}
                                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all flex items-center gap-1 cursor-pointer"
                                        >
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                            <span>Quitar</span>
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                /* Selector de archivo para móvil */
                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    className="border-2 border-dashed border-slate-300 hover:border-[#00A896] rounded-2xl p-4 text-center bg-slate-50/70 hover:bg-teal-50/30 transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5"
                                >
                                    <div className="w-10 h-10 rounded-full bg-teal-50 text-[#00A896] flex items-center justify-center">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                    </div>
                                    <span className="text-xs font-bold text-[#0B192C]">
                                        Toma una foto o selecciona archivo
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                        JPG, PNG hasta 5MB (Recomendado en sitio)
                                    </span>
                                </div>
                            )}

                            {/* Input oculto compatible con cámara móvil */}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={handleFileChange}
                                className="hidden"
                            />

                            {formErrors.photo_evidence_path && (
                                <p className="text-[11px] font-bold text-rose-500 mt-1">
                                    {formErrors.photo_evidence_path}
                                </p>
                            )}
                        </div>

                        {/* BOTÓN DE ACCIÓN: ACCENT VIOLET (#6D28D9) */}
                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full py-3.5 px-5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] active:scale-[0.99] text-white font-extrabold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? (
                                    <>
                                        <svg className="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                        </svg>
                                        <span>Guardando Nodo...</span>
                                    </>
                                ) : (
                                    <>
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span>Guardar Nodo</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>

                {/* ======================================================== */}
                {/* LISTADO RECIENTE DE NODOS VERIFICADOS                    */}
                {/* Consumiendo endpoint GET /api/v1/projects/{id}/nodes      */}
                {/* ======================================================== */}
                <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                        <div>
                            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                                Últimos Nodos Registrados
                            </h3>
                            <p className="text-[11px] text-slate-400">
                                Historial de verificación en este proyecto
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={fetchRecentNodes}
                            disabled={isLoadingNodes}
                            className="p-1.5 text-slate-400 hover:text-[#00A896] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            title="Actualizar listado"
                        >
                            <svg className={`w-4 h-4 ${isLoadingNodes ? 'animate-spin text-[#00A896]' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                        </button>
                    </div>

                    {nodes.length === 0 ? (
                        <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center shadow-xs">
                            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#00A896] flex items-center justify-center mx-auto mb-3">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                            </div>
                            <h4 className="text-sm font-bold text-[#0B192C]">No hay nodos registrados</h4>
                            <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                                Utiliza el formulario superior para registrar el primer nodo verificado de la obra.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {nodes.map((node) => {
                                const meters = parseFloat(node.cable_meters) || 0;
                                const verifierName = node.verifier?.name || 'Técnico de Apoyo';

                                return (
                                    <div
                                        key={node.id}
                                        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs hover:shadow-sm transition-all flex items-center justify-between gap-3"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            {/* Badge Etiqueta del Nodo */}
                                            <div className="px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 text-[#00A896] font-mono font-black text-sm shrink-0 shadow-2xs">
                                                {node.node_label}
                                            </div>

                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-black text-[#0B192C] truncate">
                                                        {meters.toFixed(2)} m
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#00A896] border border-teal-200 shrink-0">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#00A896]" />
                                                        Verificado
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-slate-400 font-medium truncate mt-0.5">
                                                    {verifierName} · {node.verified_at ? new Date(node.verified_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Reciente'}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Indicador de Evidencia Fotográfica */}
                                        <div className="shrink-0">
                                            {node.photo_evidence_path ? (
                                                <span
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-violet-50 text-[#6D28D9] border border-violet-200 shadow-2xs"
                                                    title="Evidencia cargada"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                    </svg>
                                                    <span className="hidden xs:inline">Foto OK</span>
                                                </span>
                                            ) : (
                                                <span
                                                    className="inline-flex items-center text-slate-300 p-1"
                                                    title="Sin fotografía"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                                    </svg>
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </main>

            {/* NOTIFICACIÓN FLOTANTE (TOAST) */}
            {toast.show && (
                <div
                    className={`fixed bottom-5 right-5 left-5 xs:left-auto xs:max-w-sm z-50 p-4 rounded-2xl shadow-xl border flex items-center gap-3 transition-all transform animate-bounce-short ${
                        toast.type === 'success'
                            ? 'bg-[#0B192C] text-white border-[#00A896]'
                            : 'bg-rose-900 text-white border-rose-500'
                    }`}
                >
                    <div className="w-7 h-7 rounded-xl bg-[#00A896] text-white flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>
                    <span className="text-xs font-bold flex-1">{toast.message}</span>
                </div>
            )}
        </div>
    );
}

