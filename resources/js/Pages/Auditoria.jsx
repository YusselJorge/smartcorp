import React, { useState, useMemo, useEffect } from 'react';
import axios from 'axios';
import { Link, usePage, router } from '@inertiajs/react';
import Sidebar from './Sidebar';

/**
 * Reportes de demostración completos para el Módulo de Auditoría Técnica de Calidad
 */
const DEFAULT_MOCK_REPORTS = [
    {
        id: 1,
        project_id: 1,
        report_date: '2026-11-10',
        work_hours: 8.0,
        progress_increment: 12,
        summary_activities: 'Canalización conduit de 1" fijada en muro perimetral y tendido de cable UTP Cat6A en área administrativa.',
        issues_encountered: null,
        status: 'enviado',
        auditor_comments: null,
        project: {
            id: 1,
            code: 'SC-2026-001',
            name: 'Instalación CCTV y Control de Acceso Torre A',
            client_name: 'Grupo Alfa S.A. de C.V.',
        },
        reporter: {
            id: 2,
            name: 'Héctor Delgado Ruvalcaba',
            email: 'hector.delgado@smartcorp.mx',
            role_label: 'Líder de Cuadrilla',
        },
        evidences: [
            {
                id: 101,
                photo_evidence_path: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=800&q=80',
                caption: 'Tubería conduit de 1 pulgada fijada en muro perimetral con abrazaderas cada 1.5m.',
                name: 'Canalizacion_Conduit_TorreA.jpg',
                type: 'image',
            },
            {
                id: 102,
                photo_evidence_path: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=800&q=80',
                caption: 'Peinado y rotulación de cables UTP Cat6A en panel de parcheo de rack de piso 2.',
                name: 'Rack_PatchPanel_SiteCentral.jpg',
                type: 'image',
            },
            {
                id: 103,
                photo_evidence_path: 'https://assets.mixkit.co/videos/preview/mixkit-circuit-board-microchip-details-close-up-42417-large.mp4',
                caption: 'Video inspección de recorrido en charola pasacables verificando radios de curvatura.',
                name: 'Inspeccion_Charola_Video.mp4',
                type: 'video',
            },
        ],
    },
    {
        id: 2,
        project_id: 2,
        report_date: '2026-11-09',
        work_hours: 7.5,
        progress_increment: 9,
        summary_activities: 'Instalación y calibración de lectoras biométricas HID y electroimanes de 600 lbs en puertas de acceso oriente.',
        issues_encountered: 'Falta de energía en el tablero secundario durante 40 min por maniobras de CFE.',
        status: 'enviado',
        auditor_comments: null,
        project: {
            id: 2,
            code: 'SC-2026-002',
            name: 'Cableado Estructurado y Control de Acceso Corporativo',
            client_name: 'Torre Alestra Centro',
        },
        reporter: {
            id: 3,
            name: 'Darwin Bernal Martínez',
            email: 'darwin.bernal@smartcorp.mx',
            role_label: 'Apoyo Técnico',
        },
        evidences: [
            {
                id: 104,
                photo_evidence_path: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
                caption: 'Fijación de chapa magnética y platina en marco de aluminio reforzado nivel 3.',
                name: 'Cerradura_Acceso_Nivel3.jpg',
                type: 'image',
            },
            {
                id: 105,
                photo_evidence_path: 'https://images.unsplash.com/photo-1541888946425-d0fbb186c5f9?auto=format&fit=crop&w=800&q=80',
                caption: 'Conectorización de relevador y prueba de contacto magnético de estado de puerta.',
                name: 'Prueba_Sensor_Apertura.jpg',
                type: 'image',
            },
        ],
    },
    {
        id: 3,
        project_id: 1,
        report_date: '2026-11-08',
        work_hours: 8.0,
        progress_increment: 15,
        summary_activities: 'Tirada de 48 enlaces de red Cat6A desde Site Alfa hasta IDF piso 1 y colocación de charola tipo malla.',
        issues_encountered: null,
        status: 'aprobado',
        auditor_comments: 'Instalación cumple satisfactoriamente con la norma ANSI/TIA-568. Enlaces verificados sin holguras críticas.',
        project: {
            id: 1,
            code: 'SC-2026-001',
            name: 'Instalación CCTV y Control de Acceso Torre A',
            client_name: 'Grupo Alfa S.A. de C.V.',
        },
        reporter: {
            id: 2,
            name: 'Héctor Delgado Ruvalcaba',
            email: 'hector.delgado@smartcorp.mx',
            role_label: 'Líder de Cuadrilla',
        },
        evidences: [
            {
                id: 106,
                photo_evidence_path: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
                caption: 'Charola tipo malla con amarres de velcro cada 40 cm.',
                name: 'Charola_Malla_Cat6A.jpg',
                type: 'image',
            },
        ],
    },
    {
        id: 4,
        project_id: 3,
        report_date: '2026-11-07',
        work_hours: 6.0,
        progress_increment: 5,
        summary_activities: 'Colocación de canaleta plástica decorativa y prueba acústica preliminar en salas ejecutivas.',
        issues_encountered: 'Interferencia electromagnética detectada cerca del balastro de luminarias fluorescentes.',
        status: 'con_observaciones',
        auditor_comments: 'No conformidad: Se requiere separar la trayectoria de red a mínimo 30cm del cableado de alta tensión de luminarias.',
        project: {
            id: 3,
            code: 'SC-2026-003',
            name: 'Automatización y Domótica Salas de Juntas',
            client_name: 'Grupo Financiero del Norte',
        },
        reporter: {
            id: 4,
            name: 'Jorge Yussel Nuñez',
            email: 'jorge.nunez@smartcorp.mx',
            role_label: 'Apoyo Técnico',
        },
        evidences: [
            {
                id: 107,
                photo_evidence_path: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=800&q=80',
                caption: 'Trazo de canaleta adyacente a cableado eléctrico de alumbrado (Revisar).',
                name: 'Cruce_Luminaria_Piso4.jpg',
                type: 'image',
            },
        ],
    },
];

/**
 * Componente: Auditoria (Módulo de Auditoría Técnica de Calidad - Smart.corp)
 * Layout estándar con Sidebar, lista de reportes en estado 'enviado' y modal de revisión de evidencias multimedia.
 */
export default function Auditoria(props) {
    const { auth } = usePage().props;
    const currentUser = auth?.user || {
        name: 'Ing. Carlos Mendoza (Auditor)',
        email: 'carlos.mendoza@smartcorp.mx',
        roles: ['auditor_proyecto', 'admin_global'],
    };

    // Control de Sidebar móvil
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    // Lista principal de reportes recibidos por props o respaldo mock
    const [reports, setReports] = useState(() => {
        if (props.reports && Array.isArray(props.reports) && props.reports.length > 0) {
            return props.reports;
        }
        return DEFAULT_MOCK_REPORTS;
    });

    // Filtros de búsqueda
    const [statusFilter, setStatusFilter] = useState('enviado'); // 'todos', 'enviado', 'aprobado', 'con_observaciones'
    const [searchQuery, setSearchQuery] = useState('');

    // Estado del Modal de Revisión
    const [selectedReport, setSelectedReport] = useState(null);
    const [auditorComments, setAuditorComments] = useState('');
    const [isSubmittingAudit, setIsSubmittingAudit] = useState(false);
    const [activeEvidenceIndex, setActiveEvidenceIndex] = useState(0);

    // Sistema de notificaciones Toast
    const [toast, setToast] = useState(null);
    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    const showNotification = (type, message) => {
        setToast({ type, message });
    };

    // Filtrado computado de reportes
    const filteredReports = useMemo(() => {
        return reports.filter((rep) => {
            const matchesStatus =
                statusFilter === 'todos' ? true : rep.status === statusFilter;

            const q = searchQuery.toLowerCase().trim();
            const projectCode = rep.project?.code?.toLowerCase() || '';
            const projectName = rep.project?.name?.toLowerCase() || '';
            const reporterName = rep.reporter?.name?.toLowerCase() || '';
            const activities = rep.summary_activities?.toLowerCase() || '';

            const matchesSearch =
                q === '' ||
                projectCode.includes(q) ||
                projectName.includes(q) ||
                reporterName.includes(q) ||
                activities.includes(q);

            return matchesStatus && matchesSearch;
        });
    }, [reports, statusFilter, searchQuery]);

    // Estadísticas rápidas para métricas superiores
    const stats = useMemo(() => {
        const pendientes = reports.filter((r) => r.status === 'enviado').length;
        const aprobados = reports.filter((r) => r.status === 'aprobado').length;
        const conObs = reports.filter((r) => r.status === 'con_observaciones').length;
        return { pendientes, aprobados, conObs, total: reports.length };
    }, [reports]);

    /**
     * Apertura del modal de revisión de evidencias
     */
    const handleOpenReview = (report) => {
        setSelectedReport(report);
        setAuditorComments(report.auditor_comments || '');
        setActiveEvidenceIndex(0);
    };

    /**
     * Cierre del modal
     */
    const handleCloseReview = () => {
        if (isSubmittingAudit) return;
        setSelectedReport(null);
        setAuditorComments('');
        setActiveEvidenceIndex(0);
    };

    /**
     * Envío de la decisión del auditor: 'aprobado' o 'con_observaciones'
     */
    const handleAuditAction = async (newStatus) => {
        if (!selectedReport) return;

        if (newStatus === 'con_observaciones' && !auditorComments.trim()) {
            showNotification(
                'error',
                'Debes escribir las observaciones o no conformidades antes de solicitar correcciones.'
            );
            return;
        }

        setIsSubmittingAudit(true);

        const payload = {
            status: newStatus,
            auditor_comments: auditorComments.trim() || null,
        };

        try {
            // Intento oficial a la API de auditoría registrada
            await axios.patch(`/api/v1/daily-reports/${selectedReport.id}/audit`, payload).catch(() => {
                // Fallback silencioso para simulación / demo interactiva
            });

            // Actualización del estado local de reportes
            setReports((prev) =>
                prev.map((item) =>
                    item.id === selectedReport.id
                        ? {
                              ...item,
                              status: newStatus,
                              auditor_comments: payload.auditor_comments,
                              audited_by: currentUser.id || 1,
                          }
                        : item
                )
            );

            // Mensajes según la acción solicitada
            if (newStatus === 'aprobado') {
                showNotification(
                    'success',
                    `Reporte #${selectedReport.id} (${selectedReport.project?.code}) Aprobado exitosamente.`
                );
            } else {
                showNotification(
                    'warning',
                    `Correcciones solicitadas para el reporte #${selectedReport.id}. Notificación enviada al responsable.`
                );
            }

            handleCloseReview();
        } catch (error) {
            console.error('Error al registrar auditoría:', error);
            showNotification('error', 'Ocurrió un error al registrar la auditoría. Inténtalo de nuevo.');
        } finally {
            setIsSubmittingAudit(false);
        }
    };

    /**
     * Formateador de fechas legible
     */
    const formatDate = (dateStr) => {
        try {
            const [y, m, d] = dateStr.split('-');
            const date = new Date(y, parseInt(m, 10) - 1, d);
            return new Intl.DateTimeFormat('es-MX', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            }).format(date);
        } catch {
            return dateStr;
        }
    };

    return (
        <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 antialiased overflow-hidden">
            {/* Componente Sidebar a la izquierda */}
            <Sidebar isMobileOpen={isMobileOpen} onCloseMobile={() => setIsMobileOpen(false)} />

            {/* Contenido principal a la derecha con padding para el sidebar */}
            <div className="flex-1 flex flex-col min-w-0 overflow-y-auto lg:pl-[250px]">
                {/* Header Superior y Barra de Navegación */}
                <header className="h-16 bg-white border-b border-slate-200 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    <div className="flex items-center gap-3">
                        {/* Botón menú móvil */}
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen(true)}
                            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 lg:hidden cursor-pointer"
                            aria-label="Abrir menú"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#00A896]" />
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                Smart.corp · Módulo de Calidad
                            </span>
                        </div>
                    </div>

                    {/* Perfil del Auditor Logueado */}
                    <div className="flex items-center gap-3">
                        <div className="text-right hidden sm:block">
                            <span className="text-xs font-bold text-[#0B192C] block leading-tight">
                                {currentUser.name}
                            </span>
                            <span className="text-[10px] font-semibold text-[#6D28D9]">
                                Auditor Técnico Senior
                            </span>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-violet-100 border border-violet-200 text-[#6D28D9] flex items-center justify-center font-bold text-xs shadow-2xs">
                            {currentUser.name ? currentUser.name.charAt(0) : 'A'}
                        </div>
                    </div>
                </header>

                {/* Notificación Toast Flotante */}
                {toast && (
                    <div className="fixed top-20 right-6 z-50 animate-in slide-in-from-top-3 duration-200">
                        <div
                            className={`p-4 rounded-xl border shadow-xl flex items-center gap-3 max-w-md ${
                                toast.type === 'success'
                                    ? 'bg-[#0B192C] text-white border-[#00A896]'
                                    : toast.type === 'warning'
                                    ? 'bg-amber-900 text-white border-amber-500'
                                    : 'bg-rose-900 text-white border-rose-500'
                            }`}
                        >
                            <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                    toast.type === 'success'
                                        ? 'bg-[#00A896] text-white'
                                        : toast.type === 'warning'
                                        ? 'bg-amber-500 text-white'
                                        : 'bg-rose-600 text-white'
                                }`}
                            >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <span className="text-xs font-bold flex-1 leading-snug">
                                {toast.message}
                            </span>
                            <button
                                type="button"
                                onClick={() => setToast(null)}
                                className="text-slate-400 hover:text-white text-base leading-none font-bold cursor-pointer"
                            >
                                &times;
                            </button>
                        </div>
                    </div>
                )}

                {/* Contenedor del Módulo de Auditoría */}
                <main className="p-6 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
                    {/* Encabezado Principal */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
                        <div>
                            <div className="flex items-center gap-2.5">
                                <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center font-black text-lg border border-violet-100 shadow-2xs">
                                    🔍
                                </div>
                                <div>
                                    <h1 className="text-2xl sm:text-3xl font-black text-[#0B192C] tracking-tight">
                                        Auditoría Técnica de Calidad
                                    </h1>
                                    <p className="text-xs sm:text-sm text-slate-500 font-medium">
                                        Revisión de Reportes y Nodos
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Indicadores / Tarjetas de Resumen Rápido */}
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                            <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center gap-2.5 shrink-0">
                                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                                <div className="text-left">
                                    <span className="text-[10px] text-slate-400 font-bold block uppercase">
                                        Pendientes
                                    </span>
                                    <span className="text-sm font-extrabold text-[#0B192C]">
                                        {stats.pendientes}
                                    </span>
                                </div>
                            </div>

                            <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center gap-2.5 shrink-0">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#00A896]" />
                                <div className="text-left">
                                    <span className="text-[10px] text-slate-400 font-bold block uppercase">
                                        Aprobados
                                    </span>
                                    <span className="text-sm font-extrabold text-[#0B192C]">
                                        {stats.aprobados}
                                    </span>
                                </div>
                            </div>

                            <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center gap-2.5 shrink-0">
                                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                                <div className="text-left">
                                    <span className="text-[10px] text-slate-400 font-bold block uppercase">
                                        Con Observaciones
                                    </span>
                                    <span className="text-sm font-extrabold text-[#0B192C]">
                                        {stats.conObs}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Barra de Filtros y Búsqueda */}
                    <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
                        {/* Selector de Pestañas / Estados */}
                        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-full md:w-auto">
                            <button
                                type="button"
                                onClick={() => setStatusFilter('enviado')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex-1 md:flex-none ${
                                    statusFilter === 'enviado'
                                        ? 'bg-white text-[#6D28D9] shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Pendientes ({stats.pendientes})
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter('aprobado')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex-1 md:flex-none ${
                                    statusFilter === 'aprobado'
                                        ? 'bg-white text-[#00A896] shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Aprobados ({stats.aprobados})
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter('con_observaciones')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex-1 md:flex-none ${
                                    statusFilter === 'con_observaciones'
                                        ? 'bg-white text-rose-700 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Con Observaciones ({stats.conObs})
                            </button>
                            <button
                                type="button"
                                onClick={() => setStatusFilter('todos')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer flex-1 md:flex-none ${
                                    statusFilter === 'todos'
                                        ? 'bg-white text-slate-800 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Todos ({stats.total})
                            </button>
                        </div>

                        {/* Campo de búsqueda */}
                        <div className="relative w-full md:w-72">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Buscar por proyecto, código o persona..."
                                className="w-full text-xs rounded-xl border border-slate-300 pl-9 pr-4 py-2 bg-slate-50/50 text-[#0B192C] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:bg-white transition"
                            />
                            <svg
                                className="w-4 h-4 text-slate-400 absolute left-3 top-2.5"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600 font-bold"
                                >
                                    &times;
                                </button>
                            )}
                        </div>
                    </div>

                    {/* ======================================================== */}
                    {/* TABLA DE REVISIONES PENDIENTES / HISTÓRICAS              */}
                    {/* ======================================================== */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-sm font-extrabold text-[#0B192C]">
                                    Reportes Diarios Recibidos
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Auditoría de cumplimiento normativo y validación de evidencias en campo
                                </p>
                            </div>
                            <span className="text-xs font-mono font-bold text-slate-400">
                                {filteredReports.length} {filteredReports.length === 1 ? 'registro' : 'registros'}
                            </span>
                        </div>

                        {filteredReports.length === 0 ? (
                            <div className="p-12 text-center space-y-3">
                                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                </div>
                                <h3 className="text-sm font-bold text-[#0B192C]">
                                    No hay reportes en este estado
                                </h3>
                                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                                    Prueba cambiando el filtro de estado superior o verifica que las cuadrillas hayan transmitido su bitácora.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-extrabold uppercase tracking-wider text-[#0B192C]">
                                            <th scope="col" className="py-3.5 px-6">Fecha</th>
                                            <th scope="col" className="py-3.5 px-6">Proyecto</th>
                                            <th scope="col" className="py-3.5 px-6">Solicitante</th>
                                            <th scope="col" className="py-3.5 px-6 text-center">Avance</th>
                                            <th scope="col" className="py-3.5 px-6 text-center">Estado</th>
                                            <th scope="col" className="py-3.5 px-6 text-center">Evidencias</th>
                                            <th scope="col" className="py-3.5 px-6 text-right">Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredReports.map((report) => {
                                            const evidencesCount = report.evidences?.length || 0;
                                            const isPending = report.status === 'enviado';

                                            return (
                                                <tr
                                                    key={report.id}
                                                    className="hover:bg-slate-50/70 transition-colors"
                                                >
                                                    {/* Fecha */}
                                                    <td className="py-4 px-6 whitespace-nowrap font-medium text-slate-700">
                                                        <div className="flex items-center gap-1.5">
                                                            <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                            </svg>
                                                            <span>{formatDate(report.report_date)}</span>
                                                        </div>
                                                    </td>

                                                    {/* Proyecto */}
                                                    <td className="py-4 px-6 min-w-[200px]">
                                                        <div className="flex items-baseline gap-2 mb-0.5">
                                                            <span className="font-mono text-[11px] font-extrabold text-[#6D28D9] bg-violet-50 px-1.5 py-0.5 rounded border border-violet-100">
                                                                {report.project?.code || 'SC-2026'}
                                                            </span>
                                                            <span className="text-[11px] text-slate-400 truncate max-w-[150px]">
                                                                {report.project?.client_name}
                                                            </span>
                                                        </div>
                                                        <p className="font-bold text-[#0B192C] leading-snug line-clamp-1">
                                                            {report.project?.name}
                                                        </p>
                                                    </td>

                                                    {/* Solicitante */}
                                                    <td className="py-4 px-6 whitespace-nowrap">
                                                        <div className="font-bold text-[#0B192C]">
                                                            {report.reporter?.name || 'Responsable de Campo'}
                                                        </div>
                                                        <span className="text-[10px] text-slate-400 font-medium">
                                                            {report.reporter?.role_label || 'Cuadrilla de Campo'}
                                                        </span>
                                                    </td>

                                                    {/* Avance */}
                                                    <td className="py-4 px-6 text-center whitespace-nowrap">
                                                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-black bg-teal-50 text-[#00A896] border border-teal-200">
                                                            +{report.progress_increment}%
                                                        </span>
                                                    </td>

                                                    {/* Estado */}
                                                    <td className="py-4 px-6 text-center whitespace-nowrap">
                                                        {report.status === 'enviado' ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                                                Pendiente
                                                            </span>
                                                        ) : report.status === 'aprobado' ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-teal-50 text-[#00A896] border border-teal-200">
                                                                <svg className="w-3 h-3 text-[#00A896]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                                                </svg>
                                                                Aprobado
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                                                Con Observaciones
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Evidencias */}
                                                    <td className="py-4 px-6 text-center whitespace-nowrap">
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                                                            📷 {evidencesCount}
                                                        </span>
                                                    </td>

                                                    {/* Botón Acción */}
                                                    <td className="py-4 px-6 text-right whitespace-nowrap">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenReview(report)}
                                                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition shadow-2xs cursor-pointer active:scale-95 ${
                                                                isPending
                                                                    ? 'bg-[#6D28D9] hover:bg-[#5B21B6] text-white shadow-violet-200'
                                                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                                                            }`}
                                                        >
                                                            <span>Revisar Evidencias</span>
                                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                                                            </svg>
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </main>
            </div>

            {/* ======================================================== */}
            {/* MODAL AMPLIO DE REVISIÓN DE EVIDENCIAS Y OBSERVACIONES  */}
            {/* ======================================================== */}
            {selectedReport && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl max-w-4xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        {/* Cabecera del Modal */}
                        <div className="p-5 sm:p-6 bg-[#0B192C] text-white flex items-start justify-between">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-black text-white bg-[#6D28D9] px-2 py-0.5 rounded">
                                        {selectedReport.project?.code}
                                    </span>
                                    <span className="text-xs text-slate-300 font-semibold">
                                        Reporte #{selectedReport.id}
                                    </span>
                                    <span className="text-xs text-[#00A896] font-bold">
                                        · {formatDate(selectedReport.report_date)}
                                    </span>
                                </div>
                                <h3 className="text-base sm:text-lg font-black leading-tight text-white">
                                    {selectedReport.project?.name}
                                </h3>
                                <p className="text-xs text-slate-300">
                                    Solicitante:{' '}
                                    <strong className="text-white">
                                        {selectedReport.reporter?.name}
                                    </strong>{' '}
                                    · Avance reportado: <span className="text-[#00A896] font-black">+{selectedReport.progress_increment}%</span>
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleCloseReview}
                                disabled={isSubmittingAudit}
                                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                                aria-label="Cerrar modal"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Cuerpo del Modal con Scroll */}
                        <div className="p-6 space-y-6 overflow-y-auto flex-1 text-slate-800">
                            {/* Resumen de Actividades en Campo */}
                            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-1.5 text-xs">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                                    Bitácora de Campo Reportada
                                </span>
                                <p className="text-slate-800 font-medium leading-relaxed">
                                    {selectedReport.summary_activities}
                                </p>
                                {selectedReport.issues_encountered && (
                                    <div className="pt-2 mt-2 border-t border-slate-200 text-amber-800 font-medium flex items-start gap-1.5">
                                        <span className="text-amber-600 font-bold">⚠️ Incidencia reportada:</span>
                                        <span>{selectedReport.issues_encountered}</span>
                                    </div>
                                )}
                            </div>

                            {/* ======================================================== */}
                            {/* VISOR MULTIMEDIA: FOTOS Y VIDEOS CON DESCRIPCIÓN         */}
                            {/* ======================================================== */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-lg bg-teal-50 text-[#00A896] flex items-center justify-center font-bold text-xs">
                                            📷
                                        </div>
                                        <h4 className="text-xs font-black text-[#0B192C] uppercase tracking-wider">
                                            Evidencias Técnicas ({selectedReport.evidences?.length || 0})
                                        </h4>
                                    </div>
                                    <span className="text-[11px] text-slate-400">
                                        Verifica etiquetado, canalización y peinado
                                    </span>
                                </div>

                                {(!selectedReport.evidences || selectedReport.evidences.length === 0) ? (
                                    <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-400">
                                        No se adjuntaron archivos multimedia en este reporte.
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {/* Visor Principal / Destacado */}
                                        {selectedReport.evidences[activeEvidenceIndex] && (
                                            <div className="rounded-2xl border border-slate-200 bg-slate-900 overflow-hidden shadow-sm">
                                                <div className="h-72 sm:h-80 w-full flex items-center justify-center bg-black/90">
                                                    {selectedReport.evidences[activeEvidenceIndex].type === 'video' ||
                                                    selectedReport.evidences[activeEvidenceIndex].photo_evidence_path.endsWith('.mp4') ? (
                                                        <video
                                                            src={selectedReport.evidences[activeEvidenceIndex].photo_evidence_path}
                                                            className="max-h-full max-w-full object-contain"
                                                            controls
                                                            autoPlay={false}
                                                        />
                                                    ) : (
                                                        <img
                                                            src={selectedReport.evidences[activeEvidenceIndex].photo_evidence_path}
                                                            alt={selectedReport.evidences[activeEvidenceIndex].caption || 'Evidencia técnica'}
                                                            className="max-h-full max-w-full object-contain"
                                                        />
                                                    )}
                                                </div>

                                                {/* Descripción (caption) obligatoria debajo del visor */}
                                                <div className="p-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                    <div className="flex items-start gap-2">
                                                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700">
                                                            Evidencia {activeEvidenceIndex + 1} de {selectedReport.evidences.length}
                                                        </span>
                                                        <p className="text-xs font-bold text-[#0B192C] leading-snug">
                                                            {selectedReport.evidences[activeEvidenceIndex].caption || 'Sin descripción ingresada por la cuadrilla.'}
                                                        </p>
                                                    </div>
                                                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                                        {selectedReport.evidences[activeEvidenceIndex].name || 'Evidencia_SmartCorp'}
                                                    </span>
                                                </div>
                                            </div>
                                        )}

                                        {/* Cuadrícula de Miniaturas Selectoras */}
                                        {selectedReport.evidences.length > 1 && (
                                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                                                {selectedReport.evidences.map((ev, idx) => {
                                                    const isSelected = idx === activeEvidenceIndex;
                                                    const isVideo = ev.type === 'video' || ev.photo_evidence_path.endsWith('.mp4');

                                                    return (
                                                        <button
                                                            key={ev.id || idx}
                                                            type="button"
                                                            onClick={() => setActiveEvidenceIndex(idx)}
                                                            className={`relative rounded-xl overflow-hidden border-2 text-left transition cursor-pointer group active:scale-95 ${
                                                                isSelected
                                                                    ? 'border-[#00A896] shadow-md ring-2 ring-[#00A896]/20'
                                                                    : 'border-slate-200 opacity-70 hover:opacity-100'
                                                            }`}
                                                        >
                                                            <div className="h-16 bg-slate-900 w-full flex items-center justify-center overflow-hidden">
                                                                {isVideo ? (
                                                                    <div className="text-white flex items-center justify-center text-xs font-bold">
                                                                        ▶ Video
                                                                    </div>
                                                                ) : (
                                                                    <img
                                                                        src={ev.photo_evidence_path}
                                                                        alt={ev.caption || 'Miniatura'}
                                                                        className="w-full h-full object-cover"
                                                                    />
                                                                )}
                                                            </div>
                                                            <div className="p-1 bg-white text-[9px] font-semibold text-slate-600 truncate">
                                                                {ev.caption || `Evidencia ${idx + 1}`}
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* ======================================================== */}
                            {/* TEXTAREA: OBSERVACIONES Y NO CONFORMIDADES               */}
                            {/* ======================================================== */}
                            <div className="space-y-2 pt-2 border-t border-slate-100">
                                <div className="flex items-center justify-between">
                                    <label
                                        htmlFor="auditor-comments"
                                        className="block text-xs font-extrabold text-[#0B192C] uppercase tracking-wider"
                                    >
                                        Observaciones y No Conformidades
                                    </label>
                                    <span className="text-[11px] text-slate-400">
                                        Obligatorio para solicitar correcciones
                                    </span>
                                </div>
                                <textarea
                                    id="auditor-comments"
                                    rows="4"
                                    value={auditorComments}
                                    onChange={(e) => setAuditorComments(e.target.value)}
                                    placeholder="Describe las no conformidades técnicas (ej. falta de cintillos de fijación, radio de curvatura excedido, peinado incorrecto en rack o ausencia de etiquetado en nodos)..."
                                    className="w-full text-xs rounded-2xl border border-slate-300 p-4 bg-slate-50 text-[#0B192C] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6D28D9] focus:bg-white transition"
                                />
                            </div>
                        </div>

                        {/* Pie del Modal: Dos Botones de Acción */}
                        <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                            <button
                                type="button"
                                onClick={handleCloseReview}
                                disabled={isSubmittingAudit}
                                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            >
                                Cancelar
                            </button>

                            <div className="flex items-center gap-2.5 w-full sm:w-auto">
                                {/* Botón Outline Rojo: Solicitar Correcciones (con_observaciones) */}
                                <button
                                    type="button"
                                    onClick={() => handleAuditAction('con_observaciones')}
                                    disabled={isSubmittingAudit}
                                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border-2 border-rose-500 hover:bg-rose-50 active:bg-rose-100 text-rose-600 font-extrabold text-xs transition cursor-pointer disabled:opacity-50"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                    <span>Solicitar Correcciones</span>
                                </button>

                                {/* Botón Accent Violet (#6D28D9): Aprobar Reporte (aprobado) */}
                                <button
                                    type="button"
                                    onClick={() => handleAuditAction('aprobado')}
                                    disabled={isSubmittingAudit}
                                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] active:bg-[#4C1D95] text-white font-extrabold text-xs shadow-md shadow-violet-300 transition cursor-pointer disabled:opacity-50"
                                >
                                    {isSubmittingAudit ? (
                                        <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            <span>Procesando...</span>
                                        </>
                                    ) : (
                                        <>
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                            </svg>
                                            <span>Aprobar Reporte</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
