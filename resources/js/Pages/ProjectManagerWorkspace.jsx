import React, { useState, useEffect, useMemo } from 'react';
import { Link, router } from '@inertiajs/react';
import axios from 'axios';

/**
 * Catálogo oficial de clasificación según CONTEXT.md (Tabla `documents`)
 */
const CLASSIFICATION_OPTIONS = [
    { value: 'tecnico_ingenieria', label: 'Técnico (Ingeniería)' },
    { value: 'operativo_instalaciones', label: 'Operativo (Instalaciones)' },
    { value: 'facturacion_finanzas', label: 'Facturación (Finanzas)' },
    { value: 'contratos_comercial', label: 'Contratos (Comercial)' },
];

/**
 * Datos de demostración de respaldo (Fuente de Verdad CONTEXT.md)
 * en caso de que la API o la base de datos se encuentren vacías durante la visualización
 */
const DEMO_UNCLASSIFIED_DOCUMENTS = [
    {
        id: 101,
        file_name: 'Plano_Nodos_Planta_Baja.dwg.pdf',
        file_size_bytes: 3565158,
        mime_type: 'application/pdf',
        source: 'imap_email',
        classification: 'no_clasificado',
        created_at: '2026-10-30T04:15:00Z',
        project: {
            id: 1,
            code: 'SC-2026-001',
            name: 'Implementación CCTV y Fibra Óptica Querétaro',
            client_name: 'Parque Industrial Bernardo Quintana',
        },
    },
    {
        id: 102,
        file_name: 'Cotizacion_Proveedor_CCTV_Hikvision.xlsx',
        file_size_bytes: 421888,
        mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        source: 'hubspot_crm',
        classification: 'no_clasificado',
        created_at: '2026-10-30T04:22:00Z',
        project: {
            id: 2,
            code: 'SC-2026-002',
            name: 'Cableado Estructurado Cat6A Torre Insurgentes',
            client_name: 'Corporativo Insurgentes Sur',
        },
    },
    {
        id: 103,
        file_name: 'Memoria_Tecnica_Cableado_Estructurado_Panduit.docx',
        file_size_bytes: 1845248,
        mime_type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        source: 'imap_email',
        classification: 'no_clasificado',
        created_at: '2026-10-30T04:30:00Z',
        project: {
            id: 1,
            code: 'SC-2026-001',
            name: 'Implementación CCTV y Fibra Óptica Querétaro',
            client_name: 'Parque Industrial Bernardo Quintana',
        },
    },
    {
        id: 104,
        file_name: 'Contrato_Comercial_Marco_Firmado.pdf',
        file_size_bytes: 2840192,
        mime_type: 'application/pdf',
        source: 'hubspot_crm',
        classification: 'no_clasificado',
        created_at: '2026-10-30T04:45:00Z',
        project: {
            id: 3,
            code: 'SC-2026-003',
            name: 'Control de Acceso y Detección de Incendio Nave 4',
            client_name: 'Logística Bajío S.A. de C.V.',
        },
    },
];

/**
 * Función auxiliar para formatear tamaño de archivos en bytes
 */
function formatFileSize(bytes) {
    if (!bytes || Number.isNaN(Number(bytes))) return '0 KB';
    const kb = Number(bytes) / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Componente Principal: UI 2.2 - Workspace del Encargado de Proyecto
 * Responsable operativo: Darwin Bernal Martínez
 */
export default function ProjectManagerWorkspace({ documents = null, auth = null }) {
    // Menú lateral móvil
    const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);

    // Estado principal de documentos en bandeja
    const [documentList, setDocumentList] = useState(() => {
        if (Array.isArray(documents) && documents.length > 0) return documents;
        if (documents?.data && Array.isArray(documents.data) && documents.data.length > 0) return documents.data;
        return [];
    });

    // Estados de carga e interacción
    const [isLoading, setIsLoading] = useState(!documents || (Array.isArray(documents) && documents.length === 0));
    const [classifyingId, setClassifyingId] = useState(null);
    const [disappearingIds, setDisappearingIds] = useState([]);

    // Alerta tipo Toast para confirmación visual 200 OK
    const [toast, setToast] = useState({
        show: false,
        type: 'success', // 'success' | 'error'
        title: '',
        message: '',
    });

    // Auto-cierre de Toast tras 4 segundos
    useEffect(() => {
        if (!toast.show) return;
        const timer = setTimeout(() => {
            setToast((prev) => ({ ...prev, show: false }));
        }, 4000);
        return () => clearTimeout(timer);
    }, [toast.show]);

    const showToast = (type, title, message) => {
        setToast({ show: true, type, title, message });
    };

    const hideToast = () => {
        setToast((prev) => ({ ...prev, show: false }));
    };

    // Consumo del endpoint /api/v1/documents/unclassified al montar el componente
    useEffect(() => {
        let isMounted = true;

        const fetchUnclassifiedDocuments = async () => {
            try {
                const response = await axios.get('/api/v1/documents/unclassified');
                if (isMounted) {
                    const fetchedDocs = Array.isArray(response.data)
                        ? response.data
                        : response.data?.data || [];

                    if (fetchedDocs.length > 0) {
                        setDocumentList(fetchedDocs);
                    } else if (documentList.length === 0) {
                        // Fallback a demo si el backend no tiene documentos creados aún
                        setDocumentList(DEMO_UNCLASSIFIED_DOCUMENTS);
                    }
                }
            } catch (error) {
                console.warn('Endpoint /api/v1/documents/unclassified no disponible o sin autenticación, usando datos locales:', error);
                if (isMounted && documentList.length === 0) {
                    setDocumentList(DEMO_UNCLASSIFIED_DOCUMENTS);
                }
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        // Si no se inyectaron documentos por props de Inertia, realizar fetch
        if (!documents || (Array.isArray(documents) && documents.length === 0)) {
            fetchUnclassifiedDocuments();
        } else {
            setIsLoading(false);
        }

        return () => {
            isMounted = false;
        };
    }, []);

    // Usuario activo (Encargado de Proyecto)
    const currentUser = auth?.user || {
        name: 'Darwin Bernal Martínez',
        email: 'darwin.bernal@smartcorp.mx',
        role: 'Encargado de Proyecto',
        level: 'Nivel 2',
    };

    // Filtrar documentos sin clasificar y que aún no estén desapareciendo de pantalla
    const pendingDocuments = useMemo(() => {
        return documentList.filter(
            (doc) => !doc.classification || doc.classification === 'no_clasificado'
        );
    }, [documentList]);

    /**
     * Lógica de Clasificación Documental
     * Al seleccionar un valor en el <select>, ejecuta router.patch a /api/v1/documents/{id}/classify
     * Al recibir un 200 OK, la fila desaparece con una suave transición CSS
     */
    const handleClassifyChange = (doc, newClassification) => {
        if (!newClassification || classifyingId !== null) return;

        setClassifyingId(doc.id);

        router.patch(
            `/api/v1/documents/${doc.id}/classify`,
            { classification: newClassification },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    // 1. Activar animación de salida CSS (disappearing)
                    setDisappearingIds((prev) => [...prev, doc.id]);

                    // 2. Notificación Toast verde en la esquina (200 OK)
                    const label =
                        CLASSIFICATION_OPTIONS.find((c) => c.value === newClassification)?.label ||
                        newClassification;

                    showToast(
                        'success',
                        'Documento Clasificado (200 OK)',
                        `El archivo "${doc.file_name}" fue clasificado como "${label}" y transferido a la carpeta técnica del proyecto.`
                    );

                    // 3. Remover del estado local tras culminar la transición CSS (500ms)
                    setTimeout(() => {
                        setDocumentList((prev) => prev.filter((d) => d.id !== doc.id));
                        setDisappearingIds((prev) => prev.filter((id) => id !== doc.id));
                    }, 500);
                },
                onError: (err) => {
                    showToast(
                        'error',
                        'Error al clasificar documento',
                        err?.message ||
                            'No fue posible actualizar la clasificación en el servidor. Verifica tu conexión.'
                    );
                },
                onFinish: () => {
                    setClassifyingId(null);
                },
            }
        );
    };

    // Elementos del menú del Sidebar (UI 1.1 / UI 2.2)
    const sidebarNavItems = [
        {
            name: 'Dashboard',
            href: '/dashboard',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
                    />
                </svg>
            ),
        },
        {
            name: 'Proyectos',
            href: '/proyectos',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
                    />
                </svg>
            ),
        },
        {
            name: 'Workspace Encargado',
            href: '/workspace/documentos',
            active: true,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                    />
                </svg>
            ),
        },
        {
            name: 'Tablero Kanban',
            href: '/proyectos/1/kanban',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"
                    />
                </svg>
            ),
        },
        {
            name: 'Configuración / Admin',
            href: '/',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
            ),
        },
    ];

    return (
        <div className="min-h-screen flex bg-[#F8FAFC] font-sans text-[#0B192C]">
            {/* NOTIFICACIÓN TIPO TOAST (ALERTA VERDE SMART TEAL EN LA ESQUINA TRAS 200 OK) */}
            {toast.show && (
                <div className="fixed top-6 right-6 z-50 max-w-sm w-full transition-all duration-300 ease-out transform translate-y-0 opacity-100">
                    <div
                        className={`rounded-2xl p-4 shadow-xl border bg-[#FFFFFF] flex items-start gap-3.5 ${
                            toast.type === 'success'
                                ? 'border-[#00A896]/40 shadow-[#00A896]/10 ring-1 ring-[#00A896]/20'
                                : 'border-red-300 shadow-red-950/10'
                        }`}
                    >
                        <div
                            className={`p-2 rounded-xl shrink-0 ${
                                toast.type === 'success'
                                    ? 'bg-[#00A896]/15 text-[#00A896]'
                                    : 'bg-red-50 text-red-600'
                            }`}
                        >
                            {toast.type === 'success' ? (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                            ) : (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            )}
                        </div>

                        <div className="flex-1 min-w-0 pt-0.5">
                            <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="w-2 h-2 rounded-full bg-[#00A896] inline-block animate-pulse" />
                                <h4 className="text-sm font-bold text-[#0B192C]">{toast.title}</h4>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">{toast.message}</p>
                        </div>

                        <button
                            type="button"
                            onClick={hideToast}
                            className="text-slate-400 hover:text-[#0B192C] p-1 rounded-lg transition-colors shrink-0 cursor-pointer"
                            aria-label="Cerrar notificación"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}

            {/* OVERLAY PARA MÓVILES */}
            {isSidebarMobileOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/50 lg:hidden"
                    onClick={() => setIsSidebarMobileOpen(false)}
                />
            )}

            {/* SIDEBAR OSCURO (250px) - Deep Corporate Navy (#0B192C) */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 w-[250px] bg-[#0B192C] text-slate-200 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 ${
                    isSidebarMobileOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div>
                    {/* Logotipo Smart.corp */}
                    <div className="h-20 px-6 flex items-center gap-3 border-b border-slate-800">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00A896] to-[#6D28D9] flex items-center justify-center text-white font-extrabold text-xl shadow-md">
                            S
                        </div>
                        <div>
                            <span className="text-lg font-black tracking-tight text-white block leading-none">
                                SMART<span className="text-[#00A896]">.</span>CORP
                            </span>
                            <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                System Enterprise
                            </span>
                        </div>
                    </div>

                    {/* Menú de Enlaces UI 1.1 / UI 2.2 */}
                    <nav className="p-4 space-y-1.5">
                        {sidebarNavItems.map((item) => (
                            <Link
                                key={item.name}
                                href={item.href}
                                className={`flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                                    item.active
                                        ? 'bg-[#00A896] text-white shadow-sm'
                                        : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                }`}
                            >
                                <span className={item.active ? 'text-white' : 'text-slate-400'}>
                                    {item.icon}
                                </span>
                                <span>{item.name}</span>
                            </Link>
                        ))}
                    </nav>
                </div>

                {/* Perfil del Encargado de Proyecto en la base del Sidebar */}
                <div className="p-4 border-t border-slate-800 bg-[#091424]">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#6D28D9] text-white flex items-center justify-center font-bold text-xs shadow-inner shrink-0">
                            DB
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
                            <span className="text-[10px] text-[#00A896] font-medium block truncate">
                                Encargado de Proyecto (Nivel 2)
                            </span>
                        </div>
                    </div>
                </div>
            </aside>

            {/* ÁREA DE CONTENIDO PRINCIPAL (Surface: bg-[#F8FAFC]) */}
            <div className="flex-1 flex flex-col min-w-0 lg:pl-[250px]">
                {/* BARRA SUPERIOR (TOPBAR PURE WHITE) */}
                <header className="h-16 bg-[#FFFFFF] border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    {/* Botón hamburguesa móvil + Breadcrumb */}
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsSidebarMobileOpen(true)}
                            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        <nav className="flex items-center text-xs text-slate-500 font-medium">
                            <Link href="/" className="hover:text-[#00A896] transition-colors">
                                Inicio
                            </Link>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-slate-600">Workspace</span>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#00A896] font-bold">Bandeja de Ingesta Inteligente</span>
                        </nav>
                    </div>

                    {/* Notificaciones y Avatar */}
                    <div className="flex items-center gap-4">
                        <button
                            type="button"
                            className="relative p-2 rounded-xl text-slate-500 hover:text-[#0B192C] hover:bg-slate-100 transition-colors"
                            title="Notificaciones de expedientes"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                                />
                            </svg>
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#00A896] ring-2 ring-white"></span>
                        </button>

                        <div className="h-6 w-px bg-slate-200" />

                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#6D28D9]/10 text-[#6D28D9] font-bold text-xs flex items-center justify-center border border-[#6D28D9]/20">
                                DB
                            </div>
                            <span className="text-xs font-bold text-[#0B192C] hidden sm:inline">
                                Darwin Bernal M.
                            </span>
                        </div>
                    </div>
                </header>

                {/* CONTENIDO PRINCIPAL (MAX-W-7XL) */}
                <main className="p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
                    {/* Encabezado Principal de la Pantalla */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6D28D9]/10 border border-[#6D28D9]/20 text-[#6D28D9] text-xs font-bold uppercase tracking-wider mb-2">
                                <span className="w-2 h-2 rounded-full bg-[#6D28D9] animate-pulse" />
                                <span>UI 2.2 · Workspace del Encargado de Proyecto</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                Bandeja de Ingesta Inteligente
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">
                                Documentos recién extraídos por correo (IMAP) o CRM (HubSpot) pendientes de clasificación técnica.
                            </p>
                        </div>

                        {/* Contador de Pendientes */}
                        <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#FFFFFF] border border-slate-200 shadow-xs self-start sm:self-auto">
                            <div className="p-2 rounded-xl bg-[#00A896]/10 text-[#00A896]">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                    />
                                </svg>
                            </div>
                            <div>
                                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                                    Sin Clasificar
                                </span>
                                <span className="text-lg font-black text-[#0B192C] leading-none">
                                    {pendingDocuments.length} archivos
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* ESTADO DE CARGA INICIAL */}
                    {isLoading && (
                        <div className="bg-[#FFFFFF] rounded-2xl p-12 text-center border border-slate-200 shadow-sm flex flex-col items-center justify-center space-y-4">
                            <div className="w-10 h-10 border-4 border-[#00A896] border-t-transparent rounded-full animate-spin" />
                            <p className="text-sm font-semibold text-slate-600">
                                Sincronizando bandeja de entrada desde /api/v1/documents/unclassified...
                            </p>
                        </div>
                    )}

                    {/* BANDEJA VACÍA (ALL CLASSIFIED) */}
                    {!isLoading && pendingDocuments.length === 0 && (
                        <div className="bg-[#FFFFFF] rounded-2xl p-12 text-center border border-slate-200 shadow-sm">
                            <div className="w-16 h-16 rounded-2xl bg-[#00A896]/10 text-[#00A896] flex items-center justify-center mx-auto mb-4 border border-[#00A896]/20">
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-[#0B192C]">
                                ¡Bandeja al día! No hay documentos sin clasificar
                            </h3>
                            <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto leading-relaxed">
                                Todos los archivos recibidos por IMAP o HubSpot han sido clasificados e integrados en sus expedientes correspondientes.
                            </p>
                            <div className="mt-6 flex items-center justify-center gap-3">
                                <Link
                                    href="/proyectos/1/kanban"
                                    className="px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-[#00A896] hover:bg-teal-700 transition-all shadow-sm"
                                >
                                    Ir al Tablero Kanban →
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setDocumentList(DEMO_UNCLASSIFIED_DOCUMENTS)}
                                    className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all"
                                >
                                    Recargar archivos de demo
                                </button>
                            </div>
                        </div>
                    )}

                    {/* TABLA PRINCIPAL DE INGESTA INTELIGENTE */}
                    {!isLoading && pendingDocuments.length > 0 && (
                        <div className="bg-[#FFFFFF] rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
                                <div>
                                    <h3 className="text-base font-bold text-[#0B192C]">
                                        Documentos pendientes de asignación
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Selecciona la clasificación correspondiente para mover el archivo al repositorio oficial.
                                    </p>
                                </div>
                                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold self-start sm:self-auto">
                                    <span className="w-2 h-2 rounded-full bg-[#00A896]" />
                                    <span>Transición automática tras 200 OK</span>
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                                            <th scope="col" className="py-4 px-6 min-w-[280px]">
                                                Nombre del Archivo
                                            </th>
                                            <th scope="col" className="py-4 px-6 min-w-[170px]">
                                                Origen
                                            </th>
                                            <th scope="col" className="py-4 px-6 min-w-[280px]">
                                                Clasificación
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-sm">
                                        {pendingDocuments.map((doc) => {
                                            const isClassifying = classifyingId === doc.id;
                                            const isDisappearing = disappearingIds.includes(doc.id);
                                            const isImap =
                                                doc.source === 'imap_email' ||
                                                String(doc.source).toLowerCase().includes('imap');
                                            const isHubspot =
                                                doc.source === 'hubspot_crm' ||
                                                String(doc.source).toLowerCase().includes('hubspot');

                                            return (
                                                <tr
                                                    key={doc.id}
                                                    className={`transition-all duration-500 ease-in-out ${
                                                        isDisappearing
                                                            ? 'opacity-0 -translate-x-12 scale-95 max-h-0 py-0 overflow-hidden bg-emerald-50/90'
                                                            : 'opacity-100 translate-x-0 hover:bg-slate-50/75'
                                                    }`}
                                                >
                                                    {/* Columna 1: Nombre del Archivo */}
                                                    <td className="py-4 px-6">
                                                        <div className="flex items-start gap-3.5">
                                                            <div className="p-2.5 rounded-xl bg-violet-50 text-[#6D28D9] border border-violet-100 shrink-0 mt-0.5">
                                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path
                                                                        strokeLinecap="round"
                                                                        strokeLinejoin="round"
                                                                        strokeWidth={2}
                                                                        d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                                                                    />
                                                                </svg>
                                                            </div>
                                                            <div className="min-w-0">
                                                                <span className="font-bold text-[#0B192C] block break-all text-sm leading-snug">
                                                                    {doc.file_name}
                                                                </span>
                                                                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                                                                    <span className="font-semibold text-slate-600">
                                                                        {formatFileSize(doc.file_size_bytes)}
                                                                    </span>
                                                                    {doc.project && (
                                                                        <>
                                                                            <span className="text-slate-300">•</span>
                                                                            <span className="text-slate-600 truncate max-w-xs font-medium">
                                                                                Obra: {doc.project.code || doc.project.name}
                                                                            </span>
                                                                        </>
                                                                    )}
                                                                    <span className="text-slate-300">•</span>
                                                                    <span className="text-slate-400 font-mono text-[11px]">
                                                                        ID #{doc.id}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Columna 2: Origen (IMAP/HubSpot) */}
                                                    <td className="py-4 px-6">
                                                        {isImap ? (
                                                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-violet-50 text-[#6D28D9] border border-violet-200/80 shadow-2xs">
                                                                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path
                                                                        strokeLinecap="round"
                                                                        strokeLinejoin="round"
                                                                        strokeWidth={2}
                                                                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                                                    />
                                                                </svg>
                                                                <span>Worker IMAP</span>
                                                            </span>
                                                        ) : isHubspot ? (
                                                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80 shadow-2xs">
                                                                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path
                                                                        strokeLinecap="round"
                                                                        strokeLinejoin="round"
                                                                        strokeWidth={2}
                                                                        d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                                                                    />
                                                                </svg>
                                                                <span>HubSpot CRM</span>
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                                                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                                                </svg>
                                                                <span>Carga Manual</span>
                                                            </span>
                                                        )}
                                                    </td>

                                                    {/* Columna 3: Clasificación (<select> con router.patch) */}
                                                    <td className="py-4 px-6">
                                                        <div className="flex items-center gap-2">
                                                            <select
                                                                defaultValue=""
                                                                disabled={isClassifying || isDisappearing}
                                                                onChange={(e) => handleClassifyChange(doc, e.target.value)}
                                                                className="w-full rounded-xl border border-slate-300 bg-[#FFFFFF] px-3.5 py-2 text-sm text-[#0B192C] font-semibold focus:border-[#00A896] focus:outline-none focus:ring-2 focus:ring-[#00A896]/20 transition-all disabled:opacity-50 cursor-pointer shadow-2xs"
                                                            >
                                                                <option value="" disabled>
                                                                    Seleccionar clasificación...
                                                                </option>
                                                                {CLASSIFICATION_OPTIONS.map((opt) => (
                                                                    <option key={opt.value} value={opt.value}>
                                                                        {opt.label}
                                                                    </option>
                                                                ))}
                                                            </select>

                                                            {isClassifying && (
                                                                <span
                                                                    className="w-5 h-5 border-2 border-[#00A896] border-t-transparent rounded-full animate-spin shrink-0"
                                                                    title="Clasificando archivo..."
                                                                />
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Resumen al pie de la tabla */}
                            <div className="p-4 border-t border-slate-100 bg-slate-50/75 flex items-center justify-between text-xs text-slate-500">
                                <span>
                                    Mostrando {pendingDocuments.length} documento(s) pendiente(s) de indexar.
                                </span>
                                <span className="font-semibold text-[#00A896]">
                                    Smart.corp Core Platform v2.2
                                </span>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
