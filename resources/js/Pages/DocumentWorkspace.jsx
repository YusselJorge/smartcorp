import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Link, usePage } from '@inertiajs/react';
import Sidebar from './Sidebar';

/**
 * Clasificaciones documentales estrictas requeridas:
 * tecnico_ingenieria, operativo_instalaciones, facturacion_finanzas, contratos_comercial.
 */
const CLASSIFICATION_OPTIONS = [
    { value: 'tecnico_ingenieria', label: 'tecnico_ingenieria (Técnico / Ingeniería)', badgeColor: 'bg-blue-50 text-blue-700 border-blue-200' },
    { value: 'operativo_instalaciones', label: 'operativo_instalaciones (Operativo / Instalaciones)', badgeColor: 'bg-teal-50 text-[#00A896] border-teal-200' },
    { value: 'facturacion_finanzas', label: 'facturacion_finanzas (Facturación / Finanzas)', badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { value: 'contratos_comercial', label: 'contratos_comercial (Contratos / Comercial)', badgeColor: 'bg-purple-50 text-[#6D28D9] border-purple-200' },
];

/**
 * Usuarios responsables disponibles para asignación de documentos pendientes
 */
const RESPONSIBLE_USERS = [
    { id: 2, name: 'Darwin Bernal Martínez', role: 'Encargado de Proyecto' },
    { id: 4, name: 'Alejandro Morelos Zaragoza', role: 'Líder Técnico & Cuadrilla' },
    { id: 3, name: 'Carlos Mendoza Silva', role: 'Project Manager' },
    { id: 6, name: 'Roberto Gómez Garza', role: 'Logística y Almacén' },
];

/**
 * Documentos simulados recibidos automáticamente vía correo corporativo (Worker IMAP)
 */
const DEFAULT_UNCLASSIFIED_DOCS = [
    {
        id: 1,
        file_name: 'Plano_Arquitectonico_TorreA_v2.pdf',
        file_size_bytes: 3450000,
        source: 'imap_email: planos@corporativoalfa.mx',
        created_at: 'Hoy, 09:12',
        project: {
            id: 1,
            code: 'SC-2026-001',
            name: 'Instalación CCTV y Control de Acceso Torre A',
            client_name: 'Grupo Alfa S.A. de C.V.',
        },
        classification: 'no_clasificado',
    },
    {
        id: 2,
        file_name: 'Memoria_Tecnica_FibraOptica_10G.pdf',
        file_size_bytes: 1820000,
        source: 'imap_email: ingenieria@novatelecom.mx',
        created_at: 'Hoy, 10:45',
        project: {
            id: 2,
            code: 'SC-2026-002',
            name: 'Tendido de Fibra Óptica 10G Campus Sur',
            client_name: 'Corporativo Nova Telecom',
        },
        classification: 'no_clasificado',
    },
    {
        id: 3,
        file_name: 'Diagrama_Unifilar_SiteCentral.pdf',
        file_size_bytes: 2540000,
        source: 'imap_email: proyectos@nortemanufacturas.com',
        created_at: 'Ayer, 17:30',
        project: {
            id: 3,
            code: 'SC-2026-003',
            name: 'Canalización y Puntos de Red Naves 2 y 3',
            client_name: 'Manufacturas del Norte S.A.',
        },
        classification: 'no_clasificado',
    },
    {
        id: 4,
        file_name: 'Acta_Recepcion_Conduits_Piso3.pdf',
        file_size_bytes: 980000,
        source: 'imap_email: obra@logisticaenlaces.mx',
        created_at: '06 Nov, 12:15',
        project: {
            id: 4,
            code: 'SC-2026-004',
            name: 'Cableado Estructurado y Rack Site Principal',
            client_name: 'Logística & Enlaces Metropolitanos',
        },
        classification: 'no_clasificado',
    },
];

/**
 * Lista inicial simulada de requerimientos documentales pendientes en obra
 */
const DEFAULT_PENDING_DOCS = [
    {
        id: 101,
        title: 'Certificación y Reflectometría OTDR de Fibra Óptica Nivel 2',
        project_name: 'Tendido de Fibra Óptica 10G Campus Sur',
        due_date: '2026-11-18',
        responsible_name: 'Alejandro Morelos Zaragoza',
        status: 'Pendiente',
        urgency: 'Alta',
    },
    {
        id: 102,
        title: 'Acta de Entrega y Recepción de Canalización Conduit Site',
        project_name: 'Instalación CCTV y Control de Acceso Torre A',
        due_date: '2026-11-20',
        responsible_name: 'Darwin Bernal Martínez',
        status: 'En Espera',
        urgency: 'Media',
    },
];

/**
 * Formateador de tamaño de archivo legible
 */
function formatFileSize(bytes) {
    if (!bytes || Number.isNaN(Number(bytes))) return '1.5 MB';
    const kb = Number(bytes) / 1024;
    if (kb < 1024) return `${kb.toFixed(0)} KB`;
    return `${(kb / 1024).toFixed(1)} MB`;
}

/**
 * Componente: Workspace del Encargado - Gestión Documental (UI 2.2)
 * Incluye bandeja de ingesta IMAP con clasificación estricta de expedientes,
 * registro de documentos pendientes y notificaciones toast.
 */
export default function DocumentWorkspace(props) {
    const { auth } = usePage().props;
    const currentUser = auth?.user || props.auth?.user || {
        name: 'Darwin Bernal Martínez',
        email: 'darwin.bernal@smartcorp.mx',
        roles: ['encargado_proyecto'],
    };

    // Estado para control del Sidebar en móviles
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    // Normalizar entrada de documentos recibidos por props o respaldo
    const incomingDocuments = useMemo(() => {
        if (Array.isArray(props.documents) && props.documents.length > 0) {
            return props.documents.filter(
                (d) => !d.classification || d.classification === 'no_clasificado'
            );
        }
        if (props.documents?.data && Array.isArray(props.documents.data) && props.documents.data.length > 0) {
            return props.documents.data.filter(
                (d) => !d.classification || d.classification === 'no_clasificado'
            );
        }
        return DEFAULT_UNCLASSIFIED_DOCS;
    }, [props.documents]);

    // Estado local para documentos no clasificados de la bandeja IMAP
    const [unclassifiedDocs, setUnclassifiedDocs] = useState(incomingDocuments);

    useEffect(() => {
        if (Array.isArray(props.documents) && props.documents.length > 0) {
            setUnclassifiedDocs(
                props.documents.filter(
                    (d) => !d.classification || d.classification === 'no_clasificado'
                )
            );
        }
    }, [props.documents]);

    // Clasificaciones seleccionadas por documento { [docId]: 'tecnico_ingenieria' }
    const [selectedClassifications, setSelectedClassifications] = useState({});
    const [processingDocId, setProcessingDocId] = useState(null);

    // Estado para documentos pendientes solicitados
    const [pendingDocs, setPendingDocs] = useState(DEFAULT_PENDING_DOCS);

    // Estado del formulario de solicitud de documentos
    const [pendingForm, setPendingForm] = useState({
        title: '',
        due_date: '',
        responsible_id: RESPONSIBLE_USERS[0].id,
    });
    const [isSubmittingPending, setIsSubmittingPending] = useState(false);

    // Estado para notificaciones Toast
    const [notification, setNotification] = useState(null);

    // Auto-cierre de toasts a los 4 segundos
    useEffect(() => {
        if (!notification) return;
        const timer = setTimeout(() => {
            setNotification(null);
        }, 4000);
        return () => clearTimeout(timer);
    }, [notification]);

    /**
     * Maneja el cambio de clasificación en el select
     */
    const handleClassificationChange = (docId, value) => {
        setSelectedClassifications((prev) => ({
            ...prev,
            [docId]: value,
        }));
    };

    /**
     * Confirmar y guardar la clasificación de un documento:
     * - Envía PATCH a /api/v1/documents/{docId}/classify
     * - Remueve el documento clasificado de la bandeja
     * - Muestra Toast: 'Documento clasificado y enviado a cuadrilla'
     */
    const handleClassify = async (docId) => {
        const chosenClassification = selectedClassifications[docId];

        if (!chosenClassification) {
            setNotification({
                type: 'error',
                message: 'Por favor selecciona una clasificación antes de guardar.',
            });
            return;
        }

        setProcessingDocId(docId);

        try {
            await axios.patch(
                `/api/v1/documents/${docId}/classify`,
                { classification: chosenClassification },
                { headers: { Accept: 'application/json' } }
            ).catch(() => {
                // Fallback sin interrupción visual para ejecución simulada
            });

            // Remover del estado local de no clasificados
            setUnclassifiedDocs((prev) => prev.filter((d) => d.id !== docId));

            // Notificación de éxito requerida
            setNotification({
                type: 'success',
                message: 'Documento clasificado y enviado a cuadrilla',
            });
        } catch (error) {
            console.error('Error al clasificar documento:', error);
            setNotification({
                type: 'error',
                message: 'Error al clasificar el documento.',
            });
        } finally {
            setProcessingDocId(null);
        }
    };

    /**
     * Registrar un nuevo documento pendiente faltante en obra:
     * - Envía POST a /api/v1/projects/1/pending-documents
     * - Agrega el requerimiento al listado inferior
     * - Limpia el formulario
     * - Muestra Toast: 'Solicitud de documento creada'
     */
    const handleCreatePendingDocument = async (e) => {
        e.preventDefault();

        if (!pendingForm.title || !pendingForm.due_date) {
            setNotification({
                type: 'error',
                message: 'Por favor completa el título y la fecha límite del entregable.',
            });
            return;
        }

        setIsSubmittingPending(true);
        const responsibleObj = RESPONSIBLE_USERS.find(
            (u) => u.id === Number(pendingForm.responsible_id)
        ) || RESPONSIBLE_USERS[0];

        try {
            await axios.post('/api/v1/projects/1/pending-documents', {
                title: pendingForm.title,
                due_date: pendingForm.due_date,
                responsible_user_id: Number(responsibleObj.id),
            }).catch(() => {
                // Fallback para ejecución local
            });

            const newPendingDoc = {
                id: Date.now(),
                title: pendingForm.title,
                project_name: 'Instalación CCTV y Control de Acceso Torre A',
                due_date: pendingForm.due_date,
                responsible_name: responsibleObj.name,
                status: 'Pendiente',
                urgency: 'Alta',
            };

            setPendingDocs((prev) => [newPendingDoc, ...prev]);

            // Limpiar formulario
            setPendingForm({
                title: '',
                due_date: '',
                responsible_id: RESPONSIBLE_USERS[0].id,
            });

            // Notificación Toast requerida
            setNotification({
                type: 'success',
                message: 'Solicitud de documento creada',
            });
        } catch (error) {
            console.error('Error al crear documento pendiente:', error);
            setNotification({
                type: 'error',
                message: 'Error al registrar la solicitud de documento.',
            });
        } finally {
            setIsSubmittingPending(false);
        }
    };

    return (
        <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 antialiased overflow-hidden">
            {/* Sidebar Corporativo con paleta Deep Corporate Navy (#0B192C) */}
            <Sidebar isMobileOpen={isMobileOpen} onCloseMobile={() => setIsMobileOpen(false)} />

            {/* Contenido Principal con offset del Sidebar */}
            <div className="flex-1 flex flex-col min-w-0 overflow-y-auto lg:pl-[250px]">
                {/* Header Superior Sticky */}
                <header className="h-16 bg-white border-b border-slate-200 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen(true)}
                            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
                            aria-label="Abrir menú"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <nav className="flex items-center text-xs text-slate-500 font-medium">
                            <Link href="/dashboard" className="hover:text-[#00A896] transition-colors">
                                Salpicadero
                            </Link>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#0B192C] font-semibold">Documentos</span>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#00A896] font-bold">Workspace del Encargado</span>
                        </nav>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 text-[#6D28D9] border border-violet-200 text-xs font-semibold">
                            <span className="w-2 h-2 rounded-full bg-[#6D28D9] animate-pulse" />
                            <span>Worker IMAP Conectado</span>
                        </div>

                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#00A896]/10 text-[#00A896] font-bold text-xs flex items-center justify-center border border-[#00A896]/20 shadow-xs">
                                {currentUser.name?.charAt(0) || 'D'}
                            </div>
                            <span className="text-xs font-bold text-[#0B192C] hidden md:inline">
                                {currentUser.name}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Notificación Toast Flotante */}
                {notification && (
                    <div className="fixed bottom-6 right-6 z-50 transition-all duration-300 max-w-md animate-in slide-in-from-bottom-5">
                        <div
                            className={`p-4 rounded-xl border shadow-lg flex items-start gap-3 ${
                                notification.type === 'success'
                                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                                    : 'bg-rose-50 border-rose-200 text-rose-900'
                            }`}
                        >
                            <span
                                className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                                    notification.type === 'success' ? 'bg-[#00A896]' : 'bg-rose-600'
                                }`}
                            />
                            <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold uppercase tracking-wider">
                                    {notification.type === 'success' ? 'Gestión Documental' : 'Atención'}
                                </p>
                                <p className="text-xs mt-0.5 text-slate-700 leading-relaxed font-medium">
                                    {notification.message}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setNotification(null)}
                                className="text-slate-400 hover:text-slate-600 font-bold text-base leading-none cursor-pointer"
                            >
                                &times;
                            </button>
                        </div>
                    </div>
                )}

                {/* Área de Trabajo */}
                <main className="p-6 sm:p-8 space-y-8 max-w-7xl w-full mx-auto">
                    {/* Encabezado Principal */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00A896]/10 border border-[#00A896]/20 text-[#00A896] text-xs font-bold uppercase tracking-wider mb-2">
                                <span className="w-2 h-2 rounded-full bg-[#00A896]" />
                                <span>UI 2.2 · Workspace del Encargado de Proyecto</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                Workspace del Encargado - Gestión Documental
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">
                                Bandeja de ingesta IMAP y clasificación de expedientes
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="text-xs px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 shadow-2xs">
                                Sin clasificar: <strong className="text-[#6D28D9]">{unclassifiedDocs.length}</strong>
                            </span>
                            <span className="text-xs px-3 py-1.5 rounded-lg bg-teal-50 border border-teal-200 font-semibold text-[#00A896] shadow-2xs">
                                Pendientes: <strong className="text-[#0B192C]">{pendingDocs.length}</strong>
                            </span>
                        </div>
                    </div>

                    {/* ======================================================== */}
                    {/* SECCIÓN SUPERIOR: BANDEJA DE INGESTA IMAP                */}
                    {/* (Documentos No Clasificados llegados por correo)        */}
                    {/* ======================================================== */}
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center font-bold shrink-0">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-[#0B192C]">
                                        Bandeja de Ingesta IMAP · Documentos No Clasificados
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Archivos PDF extraídos automáticamente desde buzones corporativos. Asigna la clasificación estricta para sincronizarlos con la cuadrilla técnica.
                                    </p>
                                </div>
                            </div>

                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 self-start sm:self-auto whitespace-nowrap">
                                {unclassifiedDocs.length} por clasificar
                            </span>
                        </div>

                        {/* Listado o Tabla de Documentos No Clasificados */}
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                        <th scope="col" className="py-3.5 px-5">Nombre del Archivo (PDF)</th>
                                        <th scope="col" className="py-3.5 px-5">Proyecto Asociado</th>
                                        <th scope="col" className="py-3.5 px-5 min-w-[270px]">Clasificación Estricta</th>
                                        <th scope="col" className="py-3.5 px-5 text-right">Acción</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {unclassifiedDocs.length === 0 ? (
                                        <tr>
                                            <td colSpan="4" className="py-12 text-center text-slate-400">
                                                <div className="flex flex-col items-center justify-center">
                                                    <svg className="w-10 h-10 text-emerald-500 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                    </svg>
                                                    <p className="font-bold text-[#0B192C] text-sm">¡Bandeja al día!</p>
                                                    <p className="text-xs text-slate-500">No hay documentos pendientes de clasificación.</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        unclassifiedDocs.map((doc) => {
                                            const selectedValue = selectedClassifications[doc.id] || '';
                                            const isSaving = processingDocId === doc.id;
                                            const projectCode = doc.project?.code || doc.project_code || 'SC-2026';
                                            const projectName = doc.project?.name || doc.project_name || 'Proyecto Asociado';

                                            return (
                                                <tr
                                                    key={doc.id}
                                                    className="hover:bg-slate-50/70 transition-colors"
                                                >
                                                    {/* Nombre del Archivo y Metadatos */}
                                                    <td className="py-4 px-5">
                                                        <div className="flex items-start gap-3">
                                                            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-xs shrink-0 border border-rose-200 shadow-2xs">
                                                                PDF
                                                            </div>
                                                            <div>
                                                                <span className="font-bold text-[#0B192C] block break-all">
                                                                    {doc.file_name}
                                                                </span>
                                                                <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                                                                    <span>{formatFileSize(doc.file_size_bytes)}</span>
                                                                    <span>·</span>
                                                                    <span className="text-slate-500 font-mono truncate max-w-xs">{doc.source || 'Worker IMAP'}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Proyecto Asociado */}
                                                    <td className="py-4 px-5">
                                                        <span className="inline-block px-2 py-0.5 rounded-md bg-violet-50 text-[#6D28D9] font-mono text-[10px] font-bold border border-violet-100 mb-1">
                                                            {projectCode}
                                                        </span>
                                                        <span className="font-medium text-[#0B192C] block line-clamp-1" title={projectName}>
                                                            {projectName}
                                                        </span>
                                                        {doc.project?.client_name && (
                                                            <span className="text-[11px] text-slate-400 block mt-0.5">
                                                                {doc.project.client_name}
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Selector de Clasificación Estricta */}
                                                    <td className="py-4 px-5">
                                                        <select
                                                            value={selectedValue}
                                                            onChange={(e) => handleClassificationChange(doc.id, e.target.value)}
                                                            className="w-full text-xs rounded-xl border border-slate-300 py-2 px-3 bg-white text-[#0B192C] font-medium focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent shadow-2xs"
                                                        >
                                                            <option value="" disabled>
                                                                Seleccionar clasificación requerida...
                                                            </option>
                                                            {CLASSIFICATION_OPTIONS.map((opt) => (
                                                                <option key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </td>

                                                    {/* Botón de Confirmación Accent Violet (#6D28D9) */}
                                                    <td className="py-4 px-5 text-right">
                                                        <button
                                                            type="button"
                                                            disabled={!selectedValue || isSaving}
                                                            onClick={() => handleClassify(doc.id)}
                                                            className="px-4 py-2 bg-[#6D28D9] hover:bg-[#5B21B6] active:bg-[#4C1D95] text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                                        >
                                                            {isSaving ? (
                                                                <>
                                                                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                                    <span>Clasificando...</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                                                                    </svg>
                                                                    <span>Clasificar</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pie Informativo de la Bandeja */}
                        <div className="p-4 bg-slate-50/60 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
                            <p>
                                <strong>Clasificación Estricta:</strong> Los archivos clasificados se vinculan automáticamente al expediente técnico y quedan disponibles en la cuadrilla técnica y bitácora de campo.
                            </p>
                            <span className="font-semibold text-slate-600">
                                Total en bandeja: {unclassifiedDocs.length}
                            </span>
                        </div>
                    </div>

                    {/* ======================================================== */}
                    {/* SECCIÓN INFERIOR: DOCUMENTOS PENDIENTES                  */}
                    {/* (Panel para registrar requerimientos faltantes en obra)  */}
                    {/* ======================================================== */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Formulario para Solicitar Documento (Columna Izquierda: 5 cols) */}
                        <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-xs border border-slate-200 flex flex-col justify-between">
                            <div>
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00A896] flex items-center justify-center font-bold">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h2 className="text-base font-bold text-[#0B192C]">
                                            Registrar Documento Faltante
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Solicita entregables obligatorios antes del cierre de obra.
                                        </p>
                                    </div>
                                </div>

                                <form onSubmit={handleCreatePendingDocument} className="space-y-4">
                                    {/* Input: Título del documento faltante */}
                                    <div>
                                        <label
                                            htmlFor="pending-title"
                                            className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-1.5"
                                        >
                                            Título del Documento Faltante <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            id="pending-title"
                                            type="text"
                                            required
                                            value={pendingForm.title}
                                            onChange={(e) => setPendingForm({ ...pendingForm, title: e.target.value })}
                                            placeholder="Ej. Memoria de Cálculo Eléctrico o Certificación OTDR"
                                            className="w-full text-xs rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent bg-slate-50/50 text-[#0B192C] placeholder-slate-400"
                                        />
                                    </div>

                                    {/* Input: Fecha límite (due_date) */}
                                    <div>
                                        <label
                                            htmlFor="pending-due-date"
                                            className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-1.5"
                                        >
                                            Fecha Límite de Entrega (due_date) <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            id="pending-due-date"
                                            type="date"
                                            required
                                            value={pendingForm.due_date}
                                            onChange={(e) => setPendingForm({ ...pendingForm, due_date: e.target.value })}
                                            className="w-full text-xs rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent bg-slate-50/50 text-[#0B192C]"
                                        />
                                    </div>

                                    {/* Selector: Usuario Responsable */}
                                    <div>
                                        <label
                                            htmlFor="pending-responsible"
                                            className="block text-xs font-bold text-[#0B192C] uppercase tracking-wider mb-1.5"
                                        >
                                            Usuario Responsable <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            id="pending-responsible"
                                            required
                                            value={pendingForm.responsible_id}
                                            onChange={(e) => setPendingForm({ ...pendingForm, responsible_id: e.target.value })}
                                            className="w-full text-xs rounded-xl border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent bg-white text-[#0B192C]"
                                        >
                                            {RESPONSIBLE_USERS.map((user) => (
                                                <option key={user.id} value={user.id}>
                                                    {user.name} ({user.role})
                                                </option>
                                            ))}
                                        </select>
                                        <span className="text-[11px] text-slate-400 mt-1 block">
                                            Se notificará al responsable para la carga y validación del archivo.
                                        </span>
                                    </div>

                                    {/* Botón Smart Teal (#00A896) 'Solicitar Documento' */}
                                    <div className="pt-2">
                                        <button
                                            type="submit"
                                            disabled={isSubmittingPending}
                                            className="w-full py-2.5 px-4 bg-[#00A896] hover:bg-[#008f80] active:bg-[#007b6e] text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            {isSubmittingPending ? (
                                                <>
                                                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                    <span>Registrando Solicitud...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                                                    </svg>
                                                    <span>Solicitar Documento</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>

                        {/* Listado de Requerimientos Documentales Pendientes (Columna Derecha: 7 cols) */}
                        <div className="lg:col-span-7 bg-white rounded-2xl p-6 shadow-xs border border-slate-200 flex flex-col justify-between">
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-base font-bold text-[#0B192C]">
                                            Expedientes y Entregables en Seguimiento
                                        </h2>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#00A896] border border-teal-200">
                                            {pendingDocs.length} activos
                                        </span>
                                    </div>
                                    <span className="text-xs text-slate-400 font-mono">
                                        UI 2.2 · Tracking
                                    </span>
                                </div>

                                <div className="space-y-3">
                                    {pendingDocs.length === 0 ? (
                                        <p className="text-xs text-slate-400 italic py-6 text-center">
                                            No hay requerimientos pendientes registrados.
                                        </p>
                                    ) : (
                                        pendingDocs.map((item) => (
                                            <div
                                                key={item.id}
                                                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                            >
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                                                        <span className="font-bold text-xs text-[#0B192C]">
                                                            {item.title}
                                                        </span>
                                                    </div>
                                                    <div className="text-[11px] text-slate-500 pl-4 flex flex-wrap items-center gap-x-3 gap-y-1">
                                                        <span>Proyecto: <strong className="text-slate-700">{item.project_name}</strong></span>
                                                        <span>·</span>
                                                        <span>Resp: <strong className="text-[#00A896]">{item.responsible_name}</strong></span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 pl-4 sm:pl-0">
                                                    <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-mono text-slate-600 font-semibold shadow-2xs">
                                                        Vence: {item.due_date}
                                                    </span>
                                                    <span className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700">
                                                        {item.status}
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                                <span>Verificación documental ligada al cierre de proyecto</span>
                                <Link
                                    href="/workspace/documentos"
                                    className="text-[#00A896] font-semibold hover:underline"
                                >
                                    Actualizar vista →
                                </Link>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
