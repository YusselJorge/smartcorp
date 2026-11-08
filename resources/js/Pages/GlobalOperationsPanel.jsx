import React, { useState, useRef } from 'react';
import axios from 'axios';
import Sidebar from './Sidebar';

/**
 * Reportes diarios de prueba iniciales para la pestaña de Auditoría
 */
const INITIAL_MOCK_REPORTS = [
    {
        id: 1,
        project_id: 1,
        report_date: '2026-11-06',
        work_hours: 8.0,
        progress_increment: 12.5,
        summary_activities: 'Tendido de canalización conduit de 1" y cableado estructurado Cat6A en área administrativa.',
        issues_encountered: 'Sin incidencias operativas. Acceso normal a zonas de trabajo.',
        status: 'enviado',
        reporter: { name: 'Darwin Bernal Martínez' },
    },
    {
        id: 2,
        project_id: 1,
        report_date: '2026-11-07',
        work_hours: 7.5,
        progress_increment: 10.0,
        summary_activities: 'Fusión de 12 hilos de fibra óptica monomodo en el SITE principal y pruebas de atenuación.',
        issues_encountered: 'Corte de energía temporal durante 30 minutos por mantenimiento del edificio.',
        status: 'enviado',
        reporter: { name: 'Héctor Delgado Ruvalcaba' },
    },
];

/**
 * Datos Mock para la Ficha Técnica de Contexto y Onboarding del Proyecto (UI 3.1)
 */
const MOCK_ONBOARDING_DATA = {
    projectName: 'Instalación Corporativo Alfa 2609',
    projectCode: 'PRJ-2026-ALFA-2609',
    clientName: 'Grupo Alfa S.A. de C.V.',
    location: 'Torre Alfa, Pisos 3 y 4 · Av. Constitución 2609, Monterrey, N.L.',
    projectManager: 'Ing. Carlos Mendoza (PM)',
    progressPercentage: 45,
    phase: 'Fase 7: Cableado Estructurado y Montaje de Dispositivos',
    budgetTotal: '$485,000 MXN',
    deadline: '15 de Diciembre de 2026',
    technicalFiles: [
        {
            id: 'planos',
            title: 'Planos Arquitectónicos v2',
            fileName: 'Planos Arquitectónicos v2.pdf',
            description: 'Ubicación unifilar de canalizaciones, trayectorias de ductos y distribución de 96 nodos.',
            fileSize: '14.8 MB',
            format: 'PDF / CAD',
            status: 'Aprobado por Ingeniería',
            color: 'text-blue-600 bg-blue-50 border-blue-200',
        },
        {
            id: 'bom',
            title: 'BOM Definitivo de Materiales',
            fileName: 'BOM_Autorizado_Final.xlsx',
            description: 'Bill of Materials verificado: bobinas Cat6A, patch panels, jacks RJ-45 y switches PoE+.',
            fileSize: '2.4 MB',
            format: 'XLSX / Excel',
            status: 'Suministro Verificado',
            color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
        },
    ],
    kanbanTasks: [
        {
            id: 1,
            title: 'Tendido de fibra óptica nivel 2',
            description: 'Tirada de cable dieléctrico OM3 desde SITE principal hasta IDF en piso 4.',
            priority: 'Urgente',
            priorityBadge: 'bg-rose-50 text-rose-700 border-rose-200',
            status: 'En Progreso',
            statusBadge: 'bg-amber-50 text-amber-700 border-amber-200',
            assignee: 'Darwin Bernal (Cuadrilla 1)',
            dueDate: 'Hoy, 18:00 hrs',
        },
        {
            id: 2,
            title: 'Canalización conduit site principal',
            description: 'Fijación de tubería pared gruesa de 1" y soportes unicanal en acceso a racks.',
            priority: 'Alta',
            priorityBadge: 'bg-amber-50 text-amber-700 border-amber-200',
            status: 'Por Hacer',
            statusBadge: 'bg-blue-50 text-blue-700 border-blue-200',
            assignee: 'Héctor Delgado (Cuadrilla 2)',
            dueDate: 'Mañana, 12:00 hrs',
        },
    ],
    weeklyTimeline: [
        {
            id: 1,
            date: '07 Nov 2026',
            time: '17:30 hrs',
            badge: 'Ayer',
            workHours: 8.0,
            progress: '+8.5%',
            title: 'Conectorización y Fusión en SITE B',
            summary: 'Conectorización de 45 nodos Cat6A y pruebas de continuidad en rack principal del Site B.',
            issues: 'Corte momentáneo de energía de 30 minutos en planta 2 durante pruebas del generador del edificio.',
            hasIssues: true,
            reporter: 'Héctor Delgado Ruvalcaba',
            photoUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=700&q=80',
            photoCaption: 'Rack de comunicaciones SITE B - Patch panel Cat6A conectorizado',
        },
        {
            id: 2,
            date: '06 Nov 2026',
            time: '18:00 hrs',
            badge: 'Hace 2 días',
            workHours: 7.5,
            progress: '+6.0%',
            title: 'Trazado y Montaje de Canalización',
            summary: 'Trazado y fijación de 85 metros de canalización conduit perimetral y cajas de paso tipo FS.',
            issues: 'Sin incidencias operativas. Acceso normal y fluido a todas las áreas asignadas.',
            hasIssues: false,
            reporter: 'Darwin Bernal Martínez',
            photoUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=700&q=80',
            photoCaption: 'Canalización perimetral sobre muro sur con cajas de registro',
        },
    ],
};

/**
 * Componente: GlobalOperationsPanel
 * Panel de operaciones de campo, auditoría técnica y ficha de proyecto (UI 3.1).
 * Diseño: Fondo Surface (bg-[#F8FAFC]), Sidebar a la izquierda y 4 pestañas:
 *  1: Verificación de Nodos
 *  2: Reporte Diario
 *  3: Auditoría
 *  4: Onboarding (Ficha Técnica)  <- Inicia activa por defecto
 */
export default function GlobalOperationsPanel() {
    // Control de navegación entre las 4 pestañas (inicia en la pestaña 4)
    const [activeTab, setActiveTab] = useState(4);

    // Estado del menú lateral para pantallas móviles/responsivas
    const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);

    // Mensaje de notificación flotante (Toast)
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4500);
    };

    // =========================================================================
    // PESTAÑA 1: ESTADO Y FUNCIONES DEL FORMULARIO DE VERIFICACIÓN DE NODOS
    // =========================================================================
    const [nodeData, setNodeData] = useState({
        node_label: '',
        cable_meters: '',
        photo: null,
    });
    const [photoPreview, setPhotoPreview] = useState(null);
    const [isSubmittingNode, setIsSubmittingNode] = useState(false);
    const [nodeErrors, setNodeErrors] = useState({});
    const fileInputRef = useRef(null);

    // Manejar selección de fotografía con previsualización
    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) {
            setNodeData((prev) => ({ ...prev, photo: null }));
            setPhotoPreview(null);
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setNodeErrors((prev) => ({ ...prev, photo: 'La imagen supera el límite de 5MB.' }));
            return;
        }
        setNodeErrors((prev) => ({ ...prev, photo: null }));
        setNodeData((prev) => ({ ...prev, photo: file }));

        const reader = new FileReader();
        reader.onloadend = () => setPhotoPreview(reader.result);
        reader.readAsDataURL(file);
    };

    // Enviar POST a /api/v1/projects/1/nodes usando FormData para la imagen
    const handleSaveNode = async (e) => {
        e.preventDefault();

        const errors = {};
        if (!nodeData.node_label.trim()) errors.node_label = 'La etiqueta del nodo es obligatoria.';
        if (!nodeData.cable_meters || isNaN(nodeData.cable_meters) || Number(nodeData.cable_meters) < 0) {
            errors.cable_meters = 'Ingresa una cantidad válida de metros.';
        }
        if (Object.keys(errors).length > 0) {
            setNodeErrors(errors);
            return;
        }

        setNodeErrors({});
        setIsSubmittingNode(true);

        const formData = new FormData();
        formData.append('node_label', nodeData.node_label.trim());
        formData.append('cable_meters', nodeData.cable_meters);
        if (nodeData.photo) {
            formData.append('photo_evidence_path', nodeData.photo);
        }

        try {
            await axios.post('/api/v1/projects/1/nodes', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    Accept: 'application/json',
                },
            });

            showToast(
                `Nodo "${nodeData.node_label.trim()}" registrado exitosamente en Proyecto #1.`,
                'success'
            );

            // Limpiar formulario tras éxito
            setNodeData({ node_label: '', cable_meters: '', photo: null });
            setPhotoPreview(null);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        } catch (error) {
            console.error('Error al registrar nodo:', error);
            const serverMsg = error.response?.data?.message || 'Error al conectar con el servidor.';
            const validationErrors = error.response?.data?.errors || {};
            setNodeErrors(validationErrors);
            showToast(`Fallo al guardar nodo: ${serverMsg}`, 'error');
        } finally {
            setIsSubmittingNode(false);
        }
    };

    // =========================================================================
    // PESTAÑA 2: ESTADO Y FUNCIONES DEL FORMULARIO DE REPORTE DIARIO
    // =========================================================================
    const [reportData, setReportData] = useState({
        report_date: new Date().toISOString().split('T')[0],
        work_hours: '8.0',
        progress_increment: '10.0',
        summary_activities: '',
        issues_encountered: '',
    });
    const [isSubmittingReport, setIsSubmittingReport] = useState(false);
    const [reportErrors, setReportErrors] = useState({});

    // Enviar POST a /api/v1/projects/1/daily-reports usando axios
    const handleSaveReport = async (e) => {
        e.preventDefault();

        const errors = {};
        if (
            !reportData.work_hours ||
            isNaN(reportData.work_hours) ||
            Number(reportData.work_hours) < 0 ||
            Number(reportData.work_hours) > 24
        ) {
            errors.work_hours = 'Las horas deben estar comprendidas entre 0 y 24.';
        }
        if (
            !reportData.progress_increment ||
            isNaN(reportData.progress_increment) ||
            Number(reportData.progress_increment) < 0 ||
            Number(reportData.progress_increment) > 100
        ) {
            errors.progress_increment = 'El avance debe ser un porcentaje entre 0 y 100%.';
        }
        if (Object.keys(errors).length > 0) {
            setReportErrors(errors);
            return;
        }

        setReportErrors({});
        setIsSubmittingReport(true);

        const payload = {
            report_date: reportData.report_date,
            work_hours: parseFloat(reportData.work_hours),
            progress_increment: parseFloat(reportData.progress_increment),
            summary_activities: reportData.summary_activities.trim() || null,
            issues_encountered: reportData.issues_encountered.trim() || null,
        };

        try {
            const response = await axios.post('/api/v1/projects/1/daily-reports', payload, {
                headers: { Accept: 'application/json' },
            });

            showToast('Reporte de avance diario registrado con éxito en Proyecto #1.', 'success');

            // Añadir el nuevo reporte a la tabla de auditoría para pruebas inmediatas
            const newMockItem = {
                id: response.data?.data?.id || Date.now(),
                project_id: 1,
                report_date: reportData.report_date,
                work_hours: parseFloat(reportData.work_hours),
                progress_increment: parseFloat(reportData.progress_increment),
                summary_activities: reportData.summary_activities.trim() || 'Sin resumen',
                issues_encountered: reportData.issues_encountered.trim() || 'Ninguna',
                status: 'enviado',
                reporter: { name: 'Usuario Actual (Pruebas)' },
            };
            setMockReports((prev) => [newMockItem, ...prev]);

            // Limpiar campos del formulario
            setReportData((prev) => ({
                ...prev,
                summary_activities: '',
                issues_encountered: '',
            }));
        } catch (error) {
            console.error('Error al registrar reporte diario:', error);
            const serverMsg = error.response?.data?.message || 'Error al enviar reporte.';
            const validationErrors = error.response?.data?.errors || {};
            setReportErrors(validationErrors);
            showToast(`Fallo al enviar reporte: ${serverMsg}`, 'error');
        } finally {
            setIsSubmittingReport(false);
        }
    };

    // =========================================================================
    // PESTAÑA 3: ESTADO Y FUNCIONES DE AUDITORÍA (MOCK CON ACCIONES PATCH)
    // =========================================================================
    const [mockReports, setMockReports] = useState(INITIAL_MOCK_REPORTS);
    const [processingAuditId, setProcessingAuditId] = useState(null);

    // Enviar PATCH a /api/v1/daily-reports/{id}/audit con el status correspondiente
    const handleAudit = async (reportId, newStatus) => {
        setProcessingAuditId(reportId);

        try {
            await axios.patch(
                `/api/v1/daily-reports/${reportId}/audit`,
                { status: newStatus },
                { headers: { Accept: 'application/json' } }
            );

            // Actualizar estado reactivamente en la tabla
            setMockReports((prev) =>
                prev.map((item) =>
                    item.id === reportId ? { ...item, status: newStatus } : item
                )
            );

            showToast(
                `Reporte #${reportId} actualizado a estado "${newStatus.toUpperCase()}" con éxito.`,
                'success'
            );
        } catch (error) {
            console.warn(
                `Aviso: La petición PATCH para el reporte #${reportId} falló en servidor (${error.message}). Se actualiza el estado local para fines de prueba de interfaz.`
            );

            // Para pruebas en desarrollo, reflejamos la actualización visualmente en la tabla
            setMockReports((prev) =>
                prev.map((item) =>
                    item.id === reportId ? { ...item, status: newStatus } : item
                )
            );

            showToast(
                `Reporte #${reportId} marcado como "${newStatus.toUpperCase()}" (Simulación local de prueba).`,
                'success'
            );
        } finally {
            setProcessingAuditId(null);
        }
    };

    // =========================================================================
    // PESTAÑA 4: ACCIONES DE VISUALIZACIÓN / DESCARGA SIMULADA DE EXPEDIENTE
    // =========================================================================
    const handleViewDocument = (fileName, title) => {
        showToast(`Abriendo visor para "${fileName}" (${title})...`, 'success');
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-800 antialiased selection:bg-[#00A896] selection:text-white flex">
            {/* SIDEBAR FIJO DE NAVEGACIÓN A LA IZQUIERDA */}
            <Sidebar
                isMobileOpen={isSidebarMobileOpen}
                onCloseMobile={() => setIsSidebarMobileOpen(false)}
            />

            {/* ÁREA PRINCIPAL DE CONTENIDO */}
            <div className="flex-1 flex flex-col min-w-0 lg:pl-[250px]">
                {/* BARRA SUPERIOR (HEADER) */}
                <header className="h-20 bg-white border-b border-slate-200 px-6 sm:px-10 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    <div className="flex items-center gap-4">
                        {/* Botón hamburguesa móvil */}
                        <button
                            type="button"
                            onClick={() => setIsSidebarMobileOpen(true)}
                            className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
                            aria-label="Abrir menú"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-[#00A896]">
                                Smart.corp System · Consola Operativa
                            </span>
                            <h1 className="text-lg sm:text-xl font-extrabold text-[#0B192C] leading-tight">
                                Panel de Operaciones Globales
                            </h1>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-50 text-[#00A896] border border-teal-200 hidden sm:inline-flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#00A896] animate-pulse" />
                            Entorno de Pruebas (Proyecto #1)
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-[#6D28D9] text-white flex items-center justify-center font-extrabold text-xs shadow-xs">
                            DEV
                        </div>
                    </div>
                </header>

                {/* CONTENIDO DEL PANEL */}
                <main className="flex-1 p-6 sm:p-10 max-w-7xl w-full mx-auto space-y-6">
                    {/* MENÚ DE 4 PESTAÑAS (TABS CON USESTATE) */}
                    <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveTab(1)}
                            className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                                activeTab === 1
                                    ? 'bg-[#00A896] text-white shadow-sm'
                                    : 'text-slate-600 hover:text-[#0B192C] hover:bg-slate-100'
                            }`}
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                            </svg>
                            <span>1. Verificación de Nodos</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab(2)}
                            className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                                activeTab === 2
                                    ? 'bg-[#00A896] text-white shadow-sm'
                                    : 'text-slate-600 hover:text-[#0B192C] hover:bg-slate-100'
                            }`}
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                            </svg>
                            <span>2. Reporte Diario</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab(3)}
                            className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                                activeTab === 3
                                    ? 'bg-[#00A896] text-white shadow-sm'
                                    : 'text-slate-600 hover:text-[#0B192C] hover:bg-slate-100'
                            }`}
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            <span>3. Auditoría ({mockReports.filter((r) => r.status === 'enviado').length})</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab(4)}
                            className={`flex-1 min-w-[180px] py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                                activeTab === 4
                                    ? 'bg-[#00A896] text-white shadow-sm'
                                    : 'text-slate-600 hover:text-[#0B192C] hover:bg-slate-100'
                            }`}
                        >
                            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                            <span>4. Onboarding (Ficha Técnica)</span>
                        </button>
                    </div>

                    {/* ===================================================================== */}
                    {/* PESTAÑA 1: FORMULARIO DE VERIFICACIÓN DE NODOS                         */}
                    {/* ===================================================================== */}
                    {activeTab === 1 && (
                        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs max-w-2xl mx-auto">
                            <div className="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100">
                                <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center font-extrabold text-base">
                                    #
                                </div>
                                <div>
                                    <h2 className="text-base font-extrabold text-[#0B192C]">
                                        Captura y Verificación de Nodos
                                    </h2>
                                    <p className="text-xs text-slate-400">
                                        Envío hacia <span className="font-mono text-slate-600 font-bold">POST /api/v1/projects/1/nodes</span> mediante FormData.
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={handleSaveNode} className="space-y-5">
                                {/* Input: Etiqueta del Nodo */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Etiqueta del Nodo <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={nodeData.node_label}
                                        onChange={(e) => setNodeData((prev) => ({ ...prev, node_label: e.target.value }))}
                                        placeholder="Ej. A-01, N-14, Rack-01/Puerto-24"
                                        className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all ${
                                            nodeErrors.node_label ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                        }`}
                                    />
                                    {nodeErrors.node_label && (
                                        <p className="text-xs font-bold text-rose-500 mt-1">{nodeErrors.node_label}</p>
                                    )}
                                </div>

                                {/* Input: Metros de Cable */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Metros de Cable <span className="text-rose-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={nodeData.cable_meters}
                                            onChange={(e) => setNodeData((prev) => ({ ...prev, cable_meters: e.target.value }))}
                                            placeholder="Ej. 18.5"
                                            className={`w-full pl-4 pr-16 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all ${
                                                nodeErrors.cable_meters ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                            }`}
                                        />
                                        <span className="absolute inset-y-0 right-0 pr-4 flex items-center text-xs font-bold text-slate-400">
                                            metros
                                        </span>
                                    </div>
                                    {nodeErrors.cable_meters && (
                                        <p className="text-xs font-bold text-rose-500 mt-1">{nodeErrors.cable_meters}</p>
                                    )}
                                </div>

                                {/* Input: Subir Foto */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Subir Evidencia Fotográfica
                                    </label>

                                    {photoPreview ? (
                                        <div className="relative rounded-2xl overflow-hidden border-2 border-[#00A896] h-44 bg-slate-900 group">
                                            <img
                                                src={photoPreview}
                                                alt="Previsualización"
                                                className="w-full h-full object-cover"
                                            />
                                            <div className="absolute inset-0 bg-black/40 flex items-center justify-between p-4">
                                                <span className="text-xs font-bold text-white truncate max-w-xs">
                                                    {nodeData.photo?.name}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setNodeData((prev) => ({ ...prev, photo: null }));
                                                        setPhotoPreview(null);
                                                        if (fileInputRef.current) fileInputRef.current.value = '';
                                                    }}
                                                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                                                >
                                                    Eliminar Foto
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div
                                            onClick={() => fileInputRef.current?.click()}
                                            className="border-2 border-dashed border-slate-300 hover:border-[#00A896] rounded-2xl p-6 text-center bg-slate-50/70 hover:bg-teal-50/20 transition-all cursor-pointer flex flex-col items-center justify-center gap-2"
                                        >
                                            <div className="w-10 h-10 rounded-full bg-teal-50 text-[#00A896] flex items-center justify-center">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                                </svg>
                                            </div>
                                            <span className="text-xs font-bold text-[#0B192C]">
                                                Haz clic para seleccionar fotografía
                                            </span>
                                            <span className="text-[11px] text-slate-400">
                                                Formatos JPG, PNG hasta 5MB
                                            </span>
                                        </div>
                                    )}

                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handlePhotoChange}
                                        className="hidden"
                                    />
                                    {nodeErrors.photo && (
                                        <p className="text-xs font-bold text-rose-500 mt-1">{nodeErrors.photo}</p>
                                    )}
                                </div>

                                {/* Botón Guardar Nodo (Accent Violet #6D28D9) */}
                                <div className="pt-2">
                                    <button
                                        type="submit"
                                        disabled={isSubmittingNode}
                                        className="w-full py-3.5 px-6 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-extrabold text-sm uppercase tracking-wider shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                                    >
                                        {isSubmittingNode ? (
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
                    )}

                    {/* ===================================================================== */}
                    {/* PESTAÑA 2: FORMULARIO DE REPORTE DIARIO DE CUADRILLA                  */}
                    {/* ===================================================================== */}
                    {activeTab === 2 && (
                        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs max-w-2xl mx-auto">
                            <div className="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100">
                                <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00A896] flex items-center justify-center font-extrabold text-base">
                                    📋
                                </div>
                                <div>
                                    <h2 className="text-base font-extrabold text-[#0B192C]">
                                        Captura de Reporte de Avance Diario
                                    </h2>
                                    <p className="text-xs text-slate-400">
                                        Envío hacia <span className="font-mono text-slate-600 font-bold">POST /api/v1/projects/1/daily-reports</span> con axios.
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={handleSaveReport} className="space-y-5">
                                {/* Fecha */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Fecha del Reporte <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="date"
                                        value={reportData.report_date}
                                        onChange={(e) => setReportData((prev) => ({ ...prev, report_date: e.target.value }))}
                                        required
                                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {/* Horas laboradas */}
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Horas laboradas <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            min="0"
                                            max="24"
                                            value={reportData.work_hours}
                                            onChange={(e) => setReportData((prev) => ({ ...prev, work_hours: e.target.value }))}
                                            placeholder="Ej. 8.0"
                                            className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all ${
                                                reportErrors.work_hours ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                            }`}
                                        />
                                        {reportErrors.work_hours && (
                                            <p className="text-xs font-bold text-rose-500 mt-1">{reportErrors.work_hours}</p>
                                        )}
                                    </div>

                                    {/* Avance (%) */}
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Avance (%) <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                step="0.1"
                                                min="0"
                                                max="100"
                                                value={reportData.progress_increment}
                                                onChange={(e) => setReportData((prev) => ({ ...prev, progress_increment: e.target.value }))}
                                                placeholder="Ej. 10.0"
                                                className={`w-full pl-4 pr-10 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all ${
                                                    reportErrors.progress_increment ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                                }`}
                                            />
                                            <span className="absolute inset-y-0 right-0 pr-4 flex items-center text-sm font-bold text-slate-400">
                                                %
                                            </span>
                                        </div>
                                        {reportErrors.progress_increment && (
                                            <p className="text-xs font-bold text-rose-500 mt-1">{reportErrors.progress_increment}</p>
                                        )}
                                    </div>
                                </div>

                                {/* Resumen de actividades */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Resumen de actividades
                                    </label>
                                    <textarea
                                        rows="3"
                                        value={reportData.summary_activities}
                                        onChange={(e) => setReportData((prev) => ({ ...prev, summary_activities: e.target.value }))}
                                        placeholder="Describe las tareas completadas por la cuadrilla durante la jornada..."
                                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all"
                                    />
                                </div>

                                {/* Problemas o incidencias */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Problemas o incidencias
                                    </label>
                                    <textarea
                                        rows="2"
                                        value={reportData.issues_encountered}
                                        onChange={(e) => setReportData((prev) => ({ ...prev, issues_encountered: e.target.value }))}
                                        placeholder="Reporta retrasos, bloqueos de acceso, falta de materiales o anomalías..."
                                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-rose-400 focus:bg-white transition-all"
                                    />
                                </div>

                                {/* Botón Enviar Reporte */}
                                <div className="pt-2">
                                    <button
                                        type="submit"
                                        disabled={isSubmittingReport}
                                        className="w-full py-3.5 px-6 rounded-xl bg-[#00A896] hover:bg-teal-700 text-white font-extrabold text-sm uppercase tracking-wider shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                                    >
                                        {isSubmittingReport ? (
                                            <>
                                                <svg className="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                </svg>
                                                <span>Enviando Reporte...</span>
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                                </svg>
                                                <span>Enviar Reporte Diario</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* ===================================================================== */}
                    {/* PESTAÑA 3: TABLA DE AUDITORÍA CON BOTONES APROBAR / RECHAZAR          */}
                    {/* ===================================================================== */}
                    {activeTab === 3 && (
                        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                                <div>
                                    <h2 className="text-base font-extrabold text-[#0B192C]">
                                        Módulo de Auditoría de Reportes Diarios
                                    </h2>
                                    <p className="text-xs text-slate-400">
                                        Acciones de auditoría mediante <span className="font-mono text-slate-600 font-bold">PATCH /api/v1/daily-reports/{'{id}'}/audit</span> con axios.
                                    </p>
                                </div>
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-50 text-[#00A896] border border-teal-200 self-start sm:self-auto">
                                    {mockReports.length} Reportes cargados
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px] bg-slate-50/70">
                                            <th className="py-3 px-4">ID</th>
                                            <th className="py-3 px-4">Fecha</th>
                                            <th className="py-3 px-4">Reportero</th>
                                            <th className="py-3 px-4">Horas</th>
                                            <th className="py-3 px-4">Avance</th>
                                            <th className="py-3 px-4 min-w-[200px]">Resumen de Actividades</th>
                                            <th className="py-3 px-4 min-w-[180px]">Incidencias</th>
                                            <th className="py-3 px-4">Estado</th>
                                            <th className="py-3 px-4 text-center">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {mockReports.map((report) => {
                                            const isProcessing = processingAuditId === report.id;

                                            return (
                                                <tr key={report.id} className="hover:bg-slate-50/60 transition-colors">
                                                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                                                        #{report.id}
                                                    </td>
                                                    <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                                                        {report.report_date}
                                                    </td>
                                                    <td className="py-3.5 px-4 font-medium text-slate-700 whitespace-nowrap">
                                                        {report.reporter?.name || 'Líder de Cuadrilla'}
                                                    </td>
                                                    <td className="py-3.5 px-4 font-bold text-slate-800">
                                                        {report.work_hours} hrs
                                                    </td>
                                                    <td className="py-3.5 px-4 font-black text-[#00A896]">
                                                        +{report.progress_increment}%
                                                    </td>
                                                    <td className="py-3.5 px-4 text-slate-600">
                                                        <p className="line-clamp-2 leading-relaxed">
                                                            {report.summary_activities || 'Sin resumen'}
                                                        </p>
                                                    </td>
                                                    <td className="py-3.5 px-4">
                                                        {report.issues_encountered ? (
                                                            <span className="text-rose-700 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-md inline-block text-[11px]">
                                                                {report.issues_encountered}
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400">Sin incidencias</span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                                                                report.status === 'aprobado'
                                                                    ? 'bg-teal-50 text-[#00A896] border-teal-200'
                                                                    : report.status === 'rechazado'
                                                                    ? 'bg-rose-50 text-rose-600 border-rose-200'
                                                                    : 'bg-blue-50 text-blue-600 border-blue-200'
                                                            }`}
                                                        >
                                                            <span
                                                                className={`w-1.5 h-1.5 rounded-full ${
                                                                    report.status === 'aprobado'
                                                                        ? 'bg-[#00A896]'
                                                                        : report.status === 'rechazado'
                                                                        ? 'bg-rose-600'
                                                                        : 'bg-blue-600'
                                                                }`}
                                                            />
                                                            {report.status}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                                                        <div className="flex items-center justify-center gap-2">
                                                            {/* Botón Aprobar (Verde Esmeralda) */}
                                                            <button
                                                                type="button"
                                                                disabled={isProcessing || report.status === 'aprobado'}
                                                                onClick={() => handleAudit(report.id, 'aprobado')}
                                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-all flex items-center gap-1 cursor-pointer ${
                                                                    report.status === 'aprobado'
                                                                        ? 'bg-emerald-100 text-emerald-700 cursor-not-allowed opacity-75'
                                                                        : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
                                                                }`}
                                                            >
                                                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                                                </svg>
                                                                <span>Aprobar</span>
                                                            </button>

                                                            {/* Botón Rechazar (Rojo) */}
                                                            <button
                                                                type="button"
                                                                disabled={isProcessing || report.status === 'rechazado'}
                                                                onClick={() => handleAudit(report.id, 'rechazado')}
                                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-all flex items-center gap-1 cursor-pointer ${
                                                                    report.status === 'rechazado'
                                                                        ? 'bg-rose-100 text-rose-700 cursor-not-allowed opacity-75'
                                                                        : 'bg-rose-600 hover:bg-rose-700 text-white active:scale-95'
                                                                }`}
                                                            >
                                                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                                                                </svg>
                                                                <span>Rechazar</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ===================================================================== */}
                    {/* PESTAÑA 4: ONBOARDING (FICHA TÉCNICA Y CONTEXTO UI 3.1)               */}
                    {/* ===================================================================== */}
                    {activeTab === 4 && (
                        <div className="space-y-6">
                            {/* 1. HEADER DEL PROYECTO CON BARRA DE PROGRESO */}
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs">
                                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                                    <div className="space-y-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-violet-50 text-[#6D28D9] border border-violet-200">
                                                UI 3.1 · Contexto Técnico
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                                {MOCK_ONBOARDING_DATA.projectCode}
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-[#00A896] border border-teal-200">
                                                {MOCK_ONBOARDING_DATA.phase}
                                            </span>
                                        </div>

                                        <h2 className="text-xl sm:text-2xl font-black text-[#0B192C] tracking-tight">
                                            {MOCK_ONBOARDING_DATA.projectName}
                                        </h2>

                                        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500 font-medium">
                                            <div className="flex items-center gap-1.5">
                                                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                                </svg>
                                                <span>Cliente: <strong className="text-slate-800">{MOCK_ONBOARDING_DATA.clientName}</strong></span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                </svg>
                                                <span>Líder Técnico: <strong className="text-slate-800">{MOCK_ONBOARDING_DATA.projectManager}</strong></span>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <span>{MOCK_ONBOARDING_DATA.location}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Métrica de Avance Visual */}
                                    <div className="lg:w-72 bg-slate-50 border border-slate-200/80 p-4 rounded-2xl space-y-2">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-bold text-slate-600 uppercase tracking-wider text-[11px]">
                                                Avance General
                                            </span>
                                            <span className="font-black text-lg text-[#00A896]">
                                                {MOCK_ONBOARDING_DATA.progressPercentage}%
                                            </span>
                                        </div>

                                        {/* Barra de progreso */}
                                        <div className="w-full bg-slate-200/80 h-3 rounded-full overflow-hidden p-0.5">
                                            <div
                                                className="bg-gradient-to-r from-[#00A896] to-teal-400 h-full rounded-full transition-all duration-700 shadow-xs"
                                                style={{ width: `${MOCK_ONBOARDING_DATA.progressPercentage}%` }}
                                            />
                                        </div>

                                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium pt-0.5">
                                            <span>Entrega: {MOCK_ONBOARDING_DATA.deadline}</span>
                                            <span className="font-semibold text-slate-600">{MOCK_ONBOARDING_DATA.budgetTotal}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 2. EXPEDIENTE TÉCNICO (VISUALIZACIÓN DE PLANOS Y BOM) */}
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
                                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00A896] flex items-center justify-center font-extrabold text-base">
                                            📁
                                        </div>
                                        <div>
                                            <h3 className="text-base font-extrabold text-[#0B192C]">
                                                Expediente Técnico del Proyecto
                                            </h3>
                                            <p className="text-xs text-slate-400">
                                                Planos ejecutivos y lista de materiales autorizados para la cuadrilla técnica en campo.
                                            </p>
                                        </div>
                                    </div>
                                    <span className="text-xs font-bold text-slate-400 hidden sm:inline-block">
                                        2 Archivos Validados
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {MOCK_ONBOARDING_DATA.technicalFiles.map((doc) => (
                                        <div
                                            key={doc.id}
                                            className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-all flex flex-col justify-between gap-4 group"
                                        >
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${doc.color}`}>
                                                        {doc.format}
                                                    </span>
                                                    <span className="text-[11px] font-semibold text-slate-400">
                                                        {doc.fileSize}
                                                    </span>
                                                </div>

                                                <h4 className="text-sm font-extrabold text-[#0B192C] group-hover:text-[#00A896] transition-colors">
                                                    {doc.title}
                                                </h4>
                                                <p className="text-xs text-slate-500 leading-relaxed">
                                                    {doc.description}
                                                </p>
                                                <p className="font-mono text-[11px] font-bold text-slate-700 bg-white px-2 py-1 rounded-lg border border-slate-200 inline-block">
                                                    {doc.fileName}
                                                </p>
                                            </div>

                                            <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                                                <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                    {doc.status}
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={() => handleViewDocument(doc.fileName, doc.title)}
                                                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#00A896] hover:text-white text-[#0B192C] border border-slate-300 hover:border-[#00A896] text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                    </svg>
                                                    <span>Visualizar Archivo</span>
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* 3. RESUMEN KANBAN (TAREAS CRÍTICAS) */}
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
                                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center font-extrabold text-base">
                                            📌
                                        </div>
                                        <div>
                                            <h3 className="text-base font-extrabold text-[#0B192C]">
                                                Resumen Kanban · Tareas Prioritarias
                                            </h3>
                                            <p className="text-xs text-slate-400">
                                                Actividades de campo asignadas para evitar cuellos de botella en la fase actual.
                                            </p>
                                        </div>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-50 text-rose-600 border border-rose-200">
                                        2 Tareas en Seguimiento
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {MOCK_ONBOARDING_DATA.kanbanTasks.map((task) => (
                                        <div
                                            key={task.id}
                                            className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 transition-all shadow-xs flex flex-col justify-between gap-3"
                                        >
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between">
                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${task.priorityBadge}`}>
                                                        {task.priority}
                                                    </span>
                                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${task.statusBadge}`}>
                                                        {task.status}
                                                    </span>
                                                </div>

                                                <h4 className="text-sm font-bold text-[#0B192C] leading-snug">
                                                    {task.title}
                                                </h4>
                                                <p className="text-xs text-slate-500 leading-relaxed">
                                                    {task.description}
                                                </p>
                                            </div>

                                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                                                <div className="flex items-center gap-1.5 font-medium">
                                                    <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-black text-[10px]">
                                                        {task.assignee.charAt(0)}
                                                    </div>
                                                    <span className="truncate max-w-[150px]">{task.assignee}</span>
                                                </div>
                                                <span className="font-bold text-slate-800 text-[11px] bg-slate-100 px-2 py-0.5 rounded-md">
                                                    {task.dueDate}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* 4. HISTORIAL SEMANAL (TIMELINE DE REPORTES CON INCIDENCIAS) */}
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
                                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00A896] flex items-center justify-center font-extrabold text-base">
                                            🕒
                                        </div>
                                        <div>
                                            <h3 className="text-base font-extrabold text-[#0B192C]">
                                                Historial Semanal de Avance en Campo
                                            </h3>
                                            <p className="text-xs text-slate-400">
                                                Línea de tiempo con los últimos reportes diarios, evidencia fotográfica e incidencias reportadas.
                                            </p>
                                        </div>
                                    </div>
                                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                                        Últimos 2 Reportes
                                    </span>
                                </div>

                                <div className="space-y-8 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
                                    {MOCK_ONBOARDING_DATA.weeklyTimeline.map((item) => (
                                        <div key={item.id} className="relative flex items-start gap-5 pl-1">
                                            {/* Nodo de la línea de tiempo */}
                                            <div className="w-6 h-6 rounded-full bg-white border-4 border-[#00A896] shadow-xs shrink-0 z-10 mt-1" />

                                            <div className="flex-1 bg-slate-50/70 border border-slate-200 rounded-2xl p-5 space-y-4">
                                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono font-bold text-xs text-[#0B192C]">
                                                            {item.date} · {item.time}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 text-slate-700">
                                                            {item.badge}
                                                        </span>
                                                        <span className="text-xs text-slate-500">
                                                            por <strong className="text-slate-800">{item.reporter}</strong>
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white text-slate-700 border border-slate-200">
                                                            {item.workHours} hrs laboradas
                                                        </span>
                                                        <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-teal-50 text-[#00A896] border border-teal-200">
                                                            {item.progress} avance
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="space-y-1">
                                                    <h4 className="text-sm font-extrabold text-[#0B192C]">
                                                        {item.title}
                                                    </h4>
                                                    <p className="text-xs text-slate-600 leading-relaxed">
                                                        {item.summary}
                                                    </p>
                                                </div>

                                                {/* Incidencia o estado normal */}
                                                <div className="text-xs">
                                                    {item.hasIssues ? (
                                                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2">
                                                            <span className="text-sm font-bold shrink-0">⚠️</span>
                                                            <div>
                                                                <strong className="font-bold">Incidencia reportada: </strong>
                                                                <span>{item.issues}</span>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
                                                            <span className="text-sm font-bold text-emerald-600 shrink-0">✓</span>
                                                            <div>
                                                                <strong className="font-bold">Operación sin incidencias: </strong>
                                                                <span>{item.issues}</span>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Evidencia fotográfica */}
                                                <div className="pt-2">
                                                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 max-w-sm">
                                                        <img
                                                            src={item.photoUrl}
                                                            alt={item.photoCaption}
                                                            className="w-full h-40 object-cover hover:scale-105 transition-transform duration-300"
                                                        />
                                                        <div className="p-2 bg-slate-900/90 text-white text-[11px] font-medium flex items-center justify-between">
                                                            <span className="truncate pr-2">{item.photoCaption}</span>
                                                            <span className="text-[10px] text-teal-400 font-bold shrink-0">Evidencia OK</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {/* NOTIFICACIÓN TOAST FLOTANTE */}
            {toast.show && (
                <div
                    className={`fixed bottom-6 right-6 z-50 p-4 rounded-2xl shadow-xl border flex items-center gap-3 transition-all transform animate-bounce-short ${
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
                    <span className="text-xs font-bold leading-relaxed">{toast.message}</span>
                </div>
            )}
        </div>
    );
}
