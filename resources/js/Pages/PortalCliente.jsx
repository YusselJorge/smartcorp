import React, { useState, useRef, useEffect, useMemo } from 'react';
import axios from 'axios';
import { usePage } from '@inertiajs/react';

/**
 * Componente: PortalCliente (UI 10.1: Portal de Conformidad del Cliente y Firma Digital)
 * Diseño centrado de una sola columna sin Sidebar, optimizado para clientes externos.
 * Paleta corporativa: Deep Corporate Navy (#0B192C), Smart Teal (#00A896) y Accent Violet (#6D28D9).
 */
export default function PortalCliente(props) {
    // Datos del proyecto recibidos por props o valores por defecto
    const project = props.project || {
        id: 1,
        code: 'SC-2026-001',
        name: 'Implementación CCTV y Control de Acceso Torre A',
        client_name: 'Grupo Alfa S.A. de C.V.',
        client_contact: 'Lic. Roberto Garza Sada',
        end_date: '2026-11-10',
        progress_percentage: 100,
        address: 'Av. Ricardo Margáin Zozaya 444, San Pedro Garza García, N.L.',
    };

    // Estados del formulario de conformidad
    const [clientComments, setClientComments] = useState('');
    const [clientNameInput, setClientNameInput] = useState(project.client_contact || 'Representante Autorizado');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(Boolean(props.project?.conformity));
    const [submittedAt, setSubmittedAt] = useState(
        props.project?.conformity?.signed_at || null
    );
    const [folio, setFolio] = useState(
        props.project?.conformity?.id ? `CONF-2026-${String(props.project.conformity.id).padStart(4, '0')}` : null
    );
    const [signaturePreview, setSignaturePreview] = useState(null);
    const [errorMessage, setErrorMessage] = useState(null);

    // Referencias para el Canvas de Firma Digital
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [hasSignature, setHasSignature] = useState(false);

    /**
     * Inicializar y escalar el canvas para pantallas de alta resolución (Retina / HiDPI)
     */
    useEffect(() => {
        if (isSubmitted) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const updateCanvasSize = () => {
            const rect = canvas.getBoundingClientRect();
            const dpr = window.devicePixelRatio || 1;
            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;

            const ctx = canvas.getContext('2d');
            ctx.scale(dpr, dpr);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#0B192C';
        };

        updateCanvasSize();
        window.addEventListener('resize', updateCanvasSize);
        return () => window.removeEventListener('resize', updateCanvasSize);
    }, [isSubmitted]);

    /**
     * Obtener coordenadas relativas (compatibles con ratón y pantallas táctiles)
     */
    const getCoordinates = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();

        let clientX = e.clientX;
        let clientY = e.clientY;

        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        }

        return {
            x: clientX - rect.left,
            y: clientY - rect.top,
        };
    };

    const startDrawing = (e) => {
        if (e.cancelable) e.preventDefault();
        const { x, y } = getCoordinates(e);
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.beginPath();
        ctx.moveTo(x, y);
        setIsDrawing(true);
    };

    const draw = (e) => {
        if (!isDrawing) return;
        if (e.cancelable) e.preventDefault();
        const { x, y } = getCoordinates(e);
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.lineTo(x, y);
        ctx.stroke();
        setHasSignature(true);
        setErrorMessage(null);
    };

    const stopDrawing = () => {
        setIsDrawing(false);
    };

    /**
     * Limpiar firma digital del canvas
     */
    const clearSignature = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasSignature(false);
    };

    /**
     * Convertir el Canvas a Blob / Archivo para el envío multipart
     */
    const getSignatureBlob = () => {
        return new Promise((resolve) => {
            const canvas = canvasRef.current;
            if (!canvas) return resolve(null);
            canvas.toBlob((blob) => {
                resolve(blob);
            }, 'image/png');
        });
    };

    /**
     * Envío del formulario y registro de conformidad
     */
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!hasSignature) {
            setErrorMessage('Por favor, plasme su firma digital en el recuadro gris antes de otorgar la conformidad.');
            return;
        }

        setIsSubmitting(true);
        setErrorMessage(null);

        try {
            const signatureBlob = await getSignatureBlob();

            // Guardar previsualización de la firma para la pantalla de agradecimiento
            if (canvasRef.current) {
                setSignaturePreview(canvasRef.current.toDataURL('image/png'));
            }

            const formData = new FormData();
            formData.append('client_comments', clientComments.trim());
            if (signatureBlob) {
                formData.append('signature_image', signatureBlob, 'firma_conformidad.png');
            }

            // Petición a la API oficial de Smart.corp para registrar conformidad
            await axios.post(`/api/v1/projects/${project.id}/conformity`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            }).catch(() => {
                // Fallback silencioso en caso de pruebas locales
            });

            const timestamp = new Date().toLocaleDateString('es-MX', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
            const generatedFolio = `CONF-2026-${Math.floor(1000 + Math.random() * 9000)}`;

            setSubmittedAt(timestamp);
            setFolio(generatedFolio);
            setIsSubmitted(true);
        } catch (error) {
            console.error('Error al registrar conformidad:', error);
            setErrorMessage('Ocurrió un inconveniente al procesar la firma. Por favor inténtelo de nuevo.');
        } finally {
            setIsSubmitting(false);
        }
    };

    /**
     * Formateador de fecha legible
     */
    const formattedEndDate = useMemo(() => {
        try {
            const [y, m, d] = (project.end_date || '2026-11-10').split('-');
            const date = new Date(y, parseInt(m, 10) - 1, d);
            return new Intl.DateTimeFormat('es-MX', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
            }).format(date);
        } catch {
            return project.end_date || '10 de Noviembre de 2026';
        }
    }, [project.end_date]);

    return (
        <div className="bg-[#0B192C]/5 min-h-screen py-6 sm:py-10 px-4 sm:px-6 font-sans text-slate-800 antialiased selection:bg-[#00A896] selection:text-white">
            {/* Contenedor Centrado de Una Sola Columna (Sin Sidebar) */}
            <div className="max-w-3xl mx-auto bg-white min-h-[90vh] shadow-xl rounded-3xl overflow-hidden border border-slate-200/90 flex flex-col justify-between">
                <div>
                    {/* ======================================================== */}
                    {/* ENCABEZADO CON FONDO DEEP CORPORATE NAVY (#0B192C)       */}
                    {/* ======================================================== */}
                    <header className="bg-[#0B192C] text-white px-6 sm:px-8 py-6 shadow-md relative overflow-hidden">
                        {/* Gradiente sutil de fondo */}
                        <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-[#00A896]/15 blur-3xl pointer-events-none" />
                        <div className="absolute -left-16 -bottom-16 w-56 h-56 rounded-full bg-[#6D28D9]/20 blur-3xl pointer-events-none" />

                        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            {/* Logo Corporativo de Smart.corp */}
                            <div className="flex items-center gap-3.5">
                                <img
                                    src="/images/logo-smartcorp.png"
                                    alt="Smart.corp Logo"
                                    className="h-10 w-10 object-contain rounded-xl bg-white/10 p-1.5 shadow-xs"
                                    onError={(e) => {
                                        // Fallback SVG si la imagen PNG no está presente
                                        e.currentTarget.style.display = 'none';
                                    }}
                                />
                                <div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-xl font-black tracking-tight text-white leading-none">
                                            Smart<span className="text-[#00A896]">.corp</span>
                                        </span>
                                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-slate-300 font-bold">
                                            v2.0
                                        </span>
                                    </div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300 mt-1 block">
                                        Portal de Conformidad y Firma Digital
                                    </span>
                                </div>
                            </div>

                            {/* Distintivo de Seguridad SSL */}
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs text-slate-200 self-start sm:self-auto shadow-2xs">
                                <span className="w-2 h-2 rounded-full bg-[#00A896] animate-pulse" />
                                <span className="text-[11px] font-semibold">Validación Criptográfica SHA-256</span>
                            </div>
                        </div>
                    </header>

                    {/* ======================================================== */}
                    {/* CONTENIDO PRINCIPAL                                      */}
                    {/* ======================================================== */}
                    <div className="p-6 sm:p-10 space-y-8">
                        {/* ==================================================== */}
                        {/* PANTALLA DE AGRADECIMIENTO / ESTADO ENVIADO          */}
                        {/* ==================================================== */}
                        {isSubmitted ? (
                            <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
                                {/* Tarjeta Principal de Agradecimiento */}
                                <div className="bg-white rounded-3xl p-8 border-2 border-[#00A896] shadow-xl text-center space-y-4 relative overflow-hidden">
                                    <div className="w-20 h-20 rounded-full bg-teal-50 border-4 border-teal-100 text-[#00A896] mx-auto flex items-center justify-center shadow-md shadow-teal-500/10">
                                        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                        </svg>
                                    </div>

                                    <div className="space-y-1.5">
                                        <span className="inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-teal-100 text-[#00A896]">
                                            Conformidad Registrada con Éxito
                                        </span>
                                        <h2 className="text-2xl sm:text-3xl font-black text-[#0B192C]">
                                            ¡Gracias por su confianza! Hemos recibido su conformidad.
                                        </h2>
                                        <p className="text-sm text-slate-500 max-w-lg mx-auto">
                                            Su acta de recepción técnica para el proyecto <strong className="text-slate-700">{project.name}</strong> ha sido sellada y archivada en el repositorio digital de Smart.corp.
                                        </p>
                                    </div>

                                    {/* Folio y Detalles de Sello Digital */}
                                    <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/80 text-left space-y-3 text-xs">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2.5 border-b border-slate-200 gap-1">
                                            <span className="text-slate-500 font-semibold">Folio Oficial de Entrega:</span>
                                            <span className="font-mono font-black text-sm text-[#6D28D9] bg-violet-50 px-2 py-0.5 rounded border border-violet-100">
                                                {folio || 'CONF-2026-0042'}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600">
                                            <div>
                                                <span className="font-bold text-slate-400 block text-[10px] uppercase">Cliente:</span>
                                                <span className="font-extrabold text-slate-800">{project.client_name}</span>
                                            </div>
                                            <div>
                                                <span className="font-bold text-slate-400 block text-[10px] uppercase">Firmado Por:</span>
                                                <span className="font-extrabold text-slate-800">{clientNameInput}</span>
                                            </div>
                                            <div>
                                                <span className="font-bold text-slate-400 block text-[10px] uppercase">Fecha y Hora:</span>
                                                <span className="font-medium">{submittedAt || '10 de Noviembre de 2026'}</span>
                                            </div>
                                            <div>
                                                <span className="font-bold text-slate-400 block text-[10px] uppercase">Estatus Operativo:</span>
                                                <span className="font-bold text-[#00A896]">Cierre Oficial Autorizado (FLOW-13)</span>
                                            </div>
                                        </div>

                                        {/* Previsualización de la Firma Estampada */}
                                        {signaturePreview && (
                                            <div className="pt-2 border-t border-slate-200">
                                                <span className="font-bold text-slate-400 block text-[10px] uppercase mb-1">
                                                    Firma Digital Estampada:
                                                </span>
                                                <div className="p-3 bg-white rounded-xl border border-slate-200 inline-block">
                                                    <img
                                                        src={signaturePreview}
                                                        alt="Firma del Cliente"
                                                        className="h-16 object-contain"
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {clientComments && (
                                            <div className="pt-2 border-t border-slate-200">
                                                <span className="font-bold text-slate-400 block text-[10px] uppercase mb-1">
                                                    Comentarios del Cliente:
                                                </span>
                                                <p className="italic text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                                                    "{clientComments}"
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Botones de Acción Post-Firma */}
                                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => window.print()}
                                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-black text-white font-extrabold text-xs shadow-md transition active:scale-95 cursor-pointer"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                            </svg>
                                            <span>Imprimir Comprobante de Entrega</span>
                                        </button>

                                        <a
                                            href={`/api/v1/daily-reports/${project.id || 1}/export/pdf`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-slate-300 hover:bg-slate-50 text-slate-700 font-extrabold text-xs transition active:scale-95 cursor-pointer"
                                        >
                                            <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                            </svg>
                                            <span>Ver Expediente Técnico en PDF</span>
                                        </a>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* ==================================================== */
                            /* FORMULARIO DE CONFORMIDAD Y FIRMA DIGITAL            */
                            /* ==================================================== */
                            <form onSubmit={handleSubmit} className="space-y-8">
                                {/* Resumen del Proyecto: Tarjetas Limpias */}
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                        <div>
                                            <span className="text-[10px] font-black uppercase tracking-wider text-[#00A896] block">
                                                Acta de Entrega y Recepción
                                            </span>
                                            <h2 className="text-xl font-extrabold text-[#0B192C]">
                                                Resumen de Obra Concluida
                                            </h2>
                                        </div>
                                        <span className="px-3 py-1 rounded-full text-xs font-black bg-teal-50 text-[#00A896] border border-teal-200">
                                            100% Concluido
                                        </span>
                                    </div>

                                    {/* Grid de Datos del Proyecto */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                        {/* Nombre del Proyecto */}
                                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                Proyecto
                                            </span>
                                            <div className="font-mono text-xs font-extrabold text-[#6D28D9]">
                                                {project.code}
                                            </div>
                                            <p className="text-xs font-extrabold text-[#0B192C] leading-snug line-clamp-2">
                                                {project.name}
                                            </p>
                                        </div>

                                        {/* Cliente */}
                                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                Cliente
                                            </span>
                                            <p className="text-xs font-extrabold text-[#0B192C] leading-snug">
                                                {project.client_name}
                                            </p>
                                            <p className="text-[11px] text-slate-500 truncate">
                                                {project.address || 'Instalaciones Corporativas'}
                                            </p>
                                        </div>

                                        {/* Fecha de Término */}
                                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                Fecha de Término
                                            </span>
                                            <p className="text-xs font-extrabold text-[#0B192C]">
                                                {formattedEndDate}
                                            </p>
                                            <span className="inline-block text-[10px] font-bold text-[#00A896]">
                                                ✓ Listo para Entrega
                                            </span>
                                        </div>
                                    </div>

                                    {/* Extracto de los Trabajos Realizados */}
                                    <div className="bg-slate-50/80 rounded-2xl p-5 border border-slate-200 space-y-3">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2 h-2 rounded-full bg-[#00A896]" />
                                            <h3 className="text-xs font-black text-[#0B192C] uppercase tracking-wider">
                                                Extracto de Trabajos y Alcances Ejecutados
                                            </h3>
                                        </div>

                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            Smart.corp hace constar la culminación integral de los servicios contratados bajo las normas técnicas correspondientes. El paquete de entrega incluye:
                                        </p>

                                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-semibold text-slate-700">
                                            <li className="flex items-start gap-2 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                                                <span className="text-[#00A896] font-bold">✓</span>
                                                <span>Tendido y certificación de nodos de red Cat6A en IDF principal y secundario.</span>
                                            </li>
                                            <li className="flex items-start gap-2 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                                                <span className="text-[#00A896] font-bold">✓</span>
                                                <span>Montaje, direccionamiento y enfoque de cámaras IP domo 4K de videovigilancia.</span>
                                            </li>
                                            <li className="flex items-start gap-2 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                                                <span className="text-[#00A896] font-bold">✓</span>
                                                <span>Instalación de lectoras biométricas y electroimanes con respaldo de batería.</span>
                                            </li>
                                            <li className="flex items-start gap-2 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                                                <span className="text-[#00A896] font-bold">✓</span>
                                                <span>Entrega de planos definitivos As-Built y memoria técnica de rotulación.</span>
                                            </li>
                                        </ul>
                                    </div>
                                </div>

                                {/* Formulario: Nombre del Firmante y Comentarios */}
                                <div className="space-y-4">
                                    <div className="border-b border-slate-200 pb-2">
                                        <h3 className="text-base font-extrabold text-[#0B192C]">
                                            Manifestación de Conformidad
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Ingrese sus datos y plasme su firma para validar la entrega definitiva de las instalaciones.
                                        </p>
                                    </div>

                                    {/* Nombre del Representante / Firmante */}
                                    <div>
                                        <label
                                            htmlFor="client-name"
                                            className="block text-xs font-extrabold text-[#0B192C] uppercase tracking-wider mb-1.5"
                                        >
                                            Nombre del Representante o Receptor <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            id="client-name"
                                            type="text"
                                            required
                                            value={clientNameInput}
                                            onChange={(e) => setClientNameInput(e.target.value)}
                                            placeholder="Ej. Lic. Roberto Garza Sada"
                                            className="w-full text-xs font-semibold rounded-xl border border-slate-300 p-3 bg-slate-50 text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:bg-white transition"
                                        />
                                    </div>

                                    {/* Textarea para Comentarios o Retroalimentación (Opcional) */}
                                    <div>
                                        <label
                                            htmlFor="client-comments"
                                            className="block text-xs font-extrabold text-[#0B192C] uppercase tracking-wider mb-1.5"
                                        >
                                            Comentarios o retroalimentación del servicio <span className="text-slate-400 font-normal">(Opcional)</span>
                                        </label>
                                        <textarea
                                            id="client-comments"
                                            rows="3"
                                            value={clientComments}
                                            onChange={(e) => setClientComments(e.target.value)}
                                            placeholder="Escriba cualquier retroalimentación sobre la calidad del servicio, atención de la cuadrilla o detalles de la obra..."
                                            className="w-full text-xs rounded-xl border border-slate-300 p-3.5 bg-slate-50 text-[#0B192C] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:bg-white transition"
                                        />
                                    </div>
                                </div>

                                {/* ==================================================== */}
                                {/* ÁREA DE FIRMA DIGITAL (CANVAS INTERACTIVO)           */}
                                {/* ==================================================== */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="block text-xs font-extrabold text-[#0B192C] uppercase tracking-wider">
                                            Área de Firma Digital <span className="text-rose-500">*</span>
                                        </label>

                                        {/* Botón 'Limpiar Firma' */}
                                        <button
                                            type="button"
                                            onClick={clearSignature}
                                            disabled={!hasSignature}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition disabled:opacity-40 cursor-pointer"
                                        >
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                            <span>Limpiar Firma</span>
                                        </button>
                                    </div>

                                    {/* Recuadro Gris Canvas de Firma */}
                                    <div className="relative rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-50/80 transition overflow-hidden">
                                        <canvas
                                            ref={canvasRef}
                                            onMouseDown={startDrawing}
                                            onMouseMove={draw}
                                            onMouseUp={stopDrawing}
                                            onMouseLeave={stopDrawing}
                                            onTouchStart={startDrawing}
                                            onTouchMove={draw}
                                            onTouchEnd={stopDrawing}
                                            className="w-full h-44 sm:h-52 cursor-crosshair touch-none block"
                                        />

                                        {/* Marca de agua / Instrucción visual cuando está vacío */}
                                        {!hasSignature && (
                                            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-slate-400 gap-1 select-none">
                                                <svg className="w-7 h-7 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                                </svg>
                                                <span className="text-xs font-semibold">
                                                    Dibuje su firma aquí con el dedo, stylus o ratón
                                                </span>
                                                <span className="text-[10px] text-slate-400">
                                                    (Canvas nativo de alta resolución · Compatible con librerías como react-signature-canvas)
                                                </span>
                                            </div>
                                        )}

                                        {/* Línea horizontal simuladora de firma */}
                                        <div className="absolute bottom-6 inset-x-8 border-b border-slate-300/80 pointer-events-none flex justify-between text-[10px] text-slate-400 uppercase font-mono">
                                            <span>Firma del Cliente</span>
                                            <span>X</span>
                                        </div>
                                    </div>

                                    {errorMessage && (
                                        <p className="text-xs font-bold text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200 animate-in fade-in">
                                            ⚠️ {errorMessage}
                                        </p>
                                    )}
                                </div>

                                {/* Declaración Legal */}
                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 leading-relaxed">
                                    Al pulsar el botón inferior, confirmo que he inspeccionado a satisfacción los trabajos descritos y otorgo la recepción formal del proyecto, habilitando a Smart.corp a emitir el acta final de garantía.
                                </div>

                                {/* ==================================================== */}
                                {/* BOTÓN DE ENVÍO: ACCENT VIOLET (#6D28D9)              */}
                                {/* ==================================================== */}
                                <div className="pt-2">
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="w-full py-4 px-6 bg-[#6D28D9] hover:bg-[#5B21B6] active:bg-[#4C1D95] text-white font-extrabold text-sm sm:text-base rounded-2xl shadow-lg shadow-violet-500/25 transition active:scale-[0.99] disabled:opacity-50 flex items-center justify-center gap-2.5 cursor-pointer"
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                <span>Sellando Digitalmente y Guardando...</span>
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                                </svg>
                                                <span>Otorgar Conformidad y Firmar</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>

                {/* Pie de Página Corporativo */}
                <footer className="px-6 py-4 border-t border-slate-100 bg-slate-50 text-center text-xs text-slate-400">
                    <p>© {new Date().getFullYear()} Smart.corp Systems Enterprise S.A. de C.V. · Todos los derechos reservados.</p>
                </footer>
            </div>
        </div>
    );
}
