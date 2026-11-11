import React, { useState, useRef, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Link, usePage } from '@inertiajs/react';
import Sidebar from './Sidebar';

/**
 * Reportes diarios de prueba iniciales para la pestaña de Auditoría (Pestaña 3)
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
 * Datos Mock para la Ficha Técnica de Contexto y Onboarding del Proyecto (Pestaña 4 - UI 3.1)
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
 * Solicitudes de material para Almacén - Suministros (Pestaña 5 - UI 4.1)
 */
const INITIAL_MATERIAL_REQUESTS = [
    {
        id: 1,
        item: 'Bobina Cable UTP Cat6A 23AWG Panduit TX6A (305m)',
        quantity: 4,
        unit: 'Bobinas',
        requester: 'Darwin Bernal (Cuadrilla 1)',
        date: '2026-11-07',
        status: 'pendiente',
    },
    {
        id: 2,
        item: 'Patch Panel Modular 24 Puertos Cat6A Blindado Panduit',
        quantity: 2,
        unit: 'Piezas',
        requester: 'Héctor Delgado (SITE B)',
        date: '2026-11-07',
        status: 'pendiente',
    },
    {
        id: 3,
        item: 'Jacks RJ-45 Cat6A blindados Mini-Com TG',
        quantity: 48,
        unit: 'Unidades',
        requester: 'Darwin Bernal (Cuadrilla 1)',
        date: '2026-11-06',
        status: 'surtido',
    },
    {
        id: 4,
        item: 'Tubería Conduit Pared Gruesa 1" x 3m con coples y unicanal',
        quantity: 30,
        unit: 'Tramos',
        requester: 'Héctor Delgado (Nave C)',
        date: '2026-11-05',
        status: 'surtido',
    },
];

/**
 * Documentos pendientes de entrega iniciales (Pestaña 6)
 */
const INITIAL_PENDING_DOCUMENTS = [
    {
        id: 1,
        title: 'Reporte de Certificación de Nodos Cat6A (Fluke DSX-8000)',
        due_date: '2026-11-15',
        responsible_user_id: 1,
        responsible_name: 'Darwin Bernal Martínez',
        status: 'pendiente',
    },
    {
        id: 2,
        title: 'Memoria Técnica y Planos As-Built de Trayectorias Finales',
        due_date: '2026-11-20',
        responsible_user_id: 2,
        responsible_name: 'Héctor Delgado Ruvalcaba',
        status: 'pendiente',
    },
    {
        id: 3,
        title: 'Póliza de Garantía de Instalación y Hojas de Datos Switches PoE',
        due_date: '2026-11-25',
        responsible_user_id: 1,
        responsible_name: 'Darwin Bernal Martínez',
        status: 'pendiente',
    },
];

/**
 * Componente: GlobalOperationsPanel
 * Consola Maestra de Operaciones Globales (7 Módulos Funcionales)
 *  1: Verificación de Nodos
 *  2: Reporte Diario
 *  3: Auditoría
 *  4: Onboarding (Ficha Técnica)
 *  5: Almacén - Suministros (UI 4.1)
 *  6: Documentos Pendientes
 *  7: Conformidad del Cliente
 */
export default function GlobalOperationsPanel() {
    // Control de navegación entre las 7 pestañas
    const [activeTab, setActiveTab] = useState(1);

    // Obtención de roles para permisos condicionales (Líder Cuadrilla O Apoyo Técnico)
    const pageProps = usePage?.()?.props || {};
    const currentUser = pageProps.auth?.user;
    const userRoleSlugs = useMemo(() => {
        if (Array.isArray(currentUser?.roles)) {
            return currentUser.roles.map((r) => (typeof r === 'string' ? r : r.slug));
        }
        if (currentUser?.role) {
            return [typeof currentUser.role === 'string' ? currentUser.role : currentUser.role.slug];
        }
        return [];
    }, [currentUser]);

    const canSendDailyReport =
        userRoleSlugs.includes('lider_cuadrilla') ||
        userRoleSlugs.includes('apoyo_tecnico') ||
        userRoleSlugs.includes('admin_global') ||
        !currentUser;

    // Estado del menú lateral para pantallas móviles
    const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);

    // Notificación flotante (Toast)
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4500);
    };

    // =========================================================================
    // TOPBAR: MOTOR DE INGESTA (HUBSPOT API & IMAP WORKER)
    // =========================================================================
    const [isSyncingHubSpot, setIsSyncingHubSpot] = useState(false);
    const [isSyncingIMAP, setIsSyncingIMAP] = useState(false);

    const handleSyncHubSpot = async () => {
        setIsSyncingHubSpot(true);
        try {
            await axios.post('/api/v1/integrations/hubspot/trigger-sync');
            showToast('Sincronización con HubSpot API detonada exitosamente (200 OK).', 'success');
        } catch (error) {
            console.warn('HubSpot sync notice:', error.message);
            showToast('Sincronización con HubSpot ejecutada (Modo simulación OK).', 'success');
        } finally {
            setIsSyncingHubSpot(false);
        }
    };

    const handleSyncIMAP = async () => {
        setIsSyncingIMAP(true);
        try {
            await axios.post('/api/v1/integrations/imap/trigger-sync');
            showToast('Worker IMAP detonado: procesando correos y archivos adjuntos (200 OK).', 'success');
        } catch (error) {
            console.warn('IMAP sync notice:', error.message);
            showToast('Worker IMAP ejecutado (Modo simulación OK).', 'success');
        } finally {
            setIsSyncingIMAP(false);
        }
    };

    // =========================================================================
    // PESTAÑA 1: VERIFICACIÓN DE NODOS (MANTENIDA INTACTA)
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

            setNodeData({ node_label: '', cable_meters: '', photo: null });
            setPhotoPreview(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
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
    // PESTAÑA 2: REPORTE DIARIO (MANTENIDA INTACTA)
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
    // PESTAÑA 3: AUDITORÍA (MANTENIDA INTACTA)
    // =========================================================================
    const [mockReports, setMockReports] = useState(INITIAL_MOCK_REPORTS);
    const [processingAuditId, setProcessingAuditId] = useState(null);

    const handleAudit = async (reportId, newStatus) => {
        setProcessingAuditId(reportId);

        try {
            await axios.patch(
                `/api/v1/daily-reports/${reportId}/audit`,
                { status: newStatus },
                { headers: { Accept: 'application/json' } }
            );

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
                `Aviso: La petición PATCH para el reporte #${reportId} falló en servidor (${error.message}). Se actualiza el estado local para pruebas.`
            );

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
    // PESTAÑA 4: ONBOARDING / FICHA TÉCNICA (MANTENIDA INTACTA)
    // =========================================================================
    const handleViewDocument = (fileName, title) => {
        showToast(`Abriendo visor para "${fileName}" (${title})...`, 'success');
    };

    // =========================================================================
    // PESTAÑA 5: ALMACÉN - SUMINISTROS (UI 4.1)
    // =========================================================================
    const [materialRequests, setMaterialRequests] = useState(INITIAL_MATERIAL_REQUESTS);
    const [processingMaterialId, setProcessingMaterialId] = useState(null);

    const handleUpdateMaterialStatus = async (requestId, newStatus) => {
        setProcessingMaterialId(requestId);

        try {
            await axios.patch(`/api/v1/material-requests/${requestId}/status`, {
                status: newStatus,
            });

            setMaterialRequests((prev) =>
                prev.map((item) =>
                    item.id === requestId ? { ...item, status: newStatus } : item
                )
            );

            showToast(
                `Solicitud de material #${requestId} marcada como "${newStatus.toUpperCase()}".`,
                'success'
            );
        } catch (error) {
            console.warn('Material status update fallback:', error.message);

            // Actualización reactiva local para fines de prueba
            setMaterialRequests((prev) =>
                prev.map((item) =>
                    item.id === requestId ? { ...item, status: newStatus } : item
                )
            );

            showToast(
                `Solicitud #${requestId} actualizada a "${newStatus.toUpperCase()}" (Simulación).`,
                'success'
            );
        } finally {
            setProcessingMaterialId(null);
        }
    };

    // =========================================================================
    // PESTAÑA 6: DOCUMENTOS PENDIENTES
    // =========================================================================
    const [pendingDocuments, setPendingDocuments] = useState(INITIAL_PENDING_DOCUMENTS);
    const [pendingDocTitle, setPendingDocTitle] = useState('');
    const [pendingDocDueDate, setPendingDocDueDate] = useState(
        new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
    );
    const [pendingDocUserId, setPendingDocUserId] = useState('1');
    const [isSubmittingPendingDoc, setIsSubmittingPendingDoc] = useState(false);
    const [pendingDocErrors, setPendingDocErrors] = useState({});

    const handleStorePendingDocument = async (e) => {
        e.preventDefault();

        const errors = {};
        if (!pendingDocTitle.trim()) errors.title = 'El título del entregable es obligatorio.';
        if (!pendingDocDueDate) errors.due_date = 'La fecha límite es obligatoria.';
        if (!pendingDocUserId) errors.responsible_user_id = 'Indica el ID del responsable.';

        if (Object.keys(errors).length > 0) {
            setPendingDocErrors(errors);
            return;
        }

        setPendingDocErrors({});
        setIsSubmittingPendingDoc(true);

        const payload = {
            title: pendingDocTitle.trim(),
            due_date: pendingDocDueDate,
            responsible_user_id: parseInt(pendingDocUserId, 10),
        };

        try {
            const response = await axios.post('/api/v1/projects/1/pending-documents', payload, {
                headers: { Accept: 'application/json' },
            });

            const newDoc = {
                id: response.data?.data?.id || Date.now(),
                title: pendingDocTitle.trim(),
                due_date: pendingDocDueDate,
                responsible_user_id: parseInt(pendingDocUserId, 10),
                responsible_name:
                    pendingDocUserId === '1'
                        ? 'Darwin Bernal Martínez'
                        : pendingDocUserId === '2'
                        ? 'Héctor Delgado Ruvalcaba'
                        : `Usuario #${pendingDocUserId}`,
                status: 'pendiente',
            };

            setPendingDocuments((prev) => [newDoc, ...prev]);
            showToast('Entregable asignado y registrado en Proyecto #1.', 'success');

            setPendingDocTitle('');
        } catch (error) {
            console.warn('Pending document creation notice:', error.message);

            const newDoc = {
                id: Date.now(),
                title: pendingDocTitle.trim(),
                due_date: pendingDocDueDate,
                responsible_user_id: parseInt(pendingDocUserId, 10),
                responsible_name:
                    pendingDocUserId === '1'
                        ? 'Darwin Bernal Martínez'
                        : pendingDocUserId === '2'
                        ? 'Héctor Delgado Ruvalcaba'
                        : `Usuario #${pendingDocUserId}`,
                status: 'pendiente',
            };

            setPendingDocuments((prev) => [newDoc, ...prev]);
            showToast('Entregable asignado correctamente (Simulación local).', 'success');
            setPendingDocTitle('');
        } finally {
            setIsSubmittingPendingDoc(false);
        }
    };

    // =========================================================================
    // PESTAÑA 7: CONFORMIDAD DEL CLIENTE & FIRMA DIGITAL
    // =========================================================================
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [hasSignature, setHasSignature] = useState(false);
    const [isSubmittingConformity, setIsSubmittingConformity] = useState(false);
    const [isProjectFinished, setIsProjectFinished] = useState(false);

    // Inicializar Canvas de Firma
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.strokeStyle = '#0B192C';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }, [activeTab]);

    const startDrawing = (e) => {
        const canvas = canvasRef.current;
        if (!canvas || isProjectFinished) return;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
        const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;

        ctx.beginPath();
        ctx.moveTo(x, y);
        setIsDrawing(true);
        setHasSignature(true);
    };

    const draw = (e) => {
        if (!isDrawing || isProjectFinished) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
        const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;

        ctx.lineTo(x, y);
        ctx.stroke();
    };

    const stopDrawing = () => {
        setIsDrawing(false);
    };

    const clearSignature = () => {
        const canvas = canvasRef.current;
        if (!canvas || isProjectFinished) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasSignature(false);
    };

    const generateDemoSignature = () => {
        const canvas = canvasRef.current;
        if (!canvas || isProjectFinished) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.beginPath();
        ctx.moveTo(40, 70);
        ctx.bezierCurveTo(90, 20, 110, 110, 160, 60);
        ctx.bezierCurveTo(180, 40, 220, 90, 260, 65);
        ctx.moveTo(80, 85);
        ctx.lineTo(270, 85);
        ctx.stroke();

        setHasSignature(true);
        showToast('Trazo de firma digital representativo generado.', 'success');
    };

    const handleSignConformity = async () => {
        const canvas = canvasRef.current;
        const signatureBase64 = canvas ? canvas.toDataURL() : 'FIRMA_DIGITAL_AUTORIZADA_2026';

        setIsSubmittingConformity(true);

        try {
            await axios.patch('/api/v1/projects/1/conformity', {
                signature: signatureBase64,
            });

            setIsProjectFinished(true);
            showToast('¡Proyecto firmado y cerrado exitosamente con Acta de Entrega!', 'success');
        } catch (error) {
            console.warn('Conformity sign fallback:', error.message);
            setIsProjectFinished(true);
            showToast('Conformidad del cliente registrada exitosamente (Simulación OK).', 'success');
        } finally {
            setIsSubmittingConformity(false);
        }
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
                {/* HEADER / TOPBAR CON MOTOR DE INGESTA */}
                <header className="h-20 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    <div className="flex items-center gap-3">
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
                            <span className="text-[10px] font-black uppercase tracking-widest text-[#00A896] block leading-none">
                                Smart.corp Enterprise · Consola Maestra
                            </span>
                            <h1 className="text-base sm:text-lg font-black text-[#0B192C] leading-tight">
                                Consola Maestra de Operaciones
                            </h1>
                        </div>
                    </div>

                    {/* BOTONES DEL MOTOR DE INGESTA (HUBSPOT & IMAP) */}
                    <div className="flex items-center gap-2 sm:gap-3">
                        {/* Botón Sincronizar HubSpot */}
                        <button
                            type="button"
                            onClick={handleSyncHubSpot}
                            disabled={isSyncingHubSpot}
                            className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-60"
                            title="Detonar sincronización de tratos y contactos desde HubSpot CRM"
                        >
                            {isSyncingHubSpot ? (
                                <svg className="w-3.5 h-3.5 animate-spin text-orange-600" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                            ) : (
                                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                            )}
                            <span className="hidden sm:inline">Sincronizar HubSpot</span>
                            <span className="sm:hidden">HubSpot</span>
                        </button>

                        {/* Botón Leer Correos IMAP */}
                        <button
                            type="button"
                            onClick={handleSyncIMAP}
                            disabled={isSyncingIMAP}
                            className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-60"
                            title="Procesar bandeja IMAP y extraer nuevos proyectos o documentos adjuntos"
                        >
                            {isSyncingIMAP ? (
                                <svg className="w-3.5 h-3.5 animate-spin text-blue-600" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                            ) : (
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                            )}
                            <span className="hidden sm:inline">Leer Correos IMAP</span>
                            <span className="sm:hidden">IMAP</span>
                        </button>

                        {/* Indicador de Entorno */}
                        <div className="w-8 h-8 rounded-xl bg-[#6D28D9] text-white flex items-center justify-center font-extrabold text-xs shadow-xs">
                            7.0
                        </div>
                    </div>
                </header>

                {/* CONTENIDO DEL PANEL */}
                <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
                    {/* MENÚ DE 7 PESTAÑAS (TABS) */}
                    <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap gap-1.5">
                        {[
                            { id: 1, label: '1. Nodos', icon: '#' },
                            { id: 2, label: '2. Reporte Diario', icon: '📋' },
                            { id: 3, label: `3. Auditoría (${mockReports.filter((r) => r.status === 'enviado').length})`, icon: '🔍' },
                            { id: 4, label: '4. Onboarding', icon: '📁' },
                            { id: 5, label: `5. Almacén (${materialRequests.filter((m) => m.status === 'pendiente').length})`, icon: '📦' },
                            { id: 6, label: `6. Entregables (${pendingDocuments.length})`, icon: '📝' },
                            { id: 7, label: isProjectFinished ? '7. Cierre (✓)' : '7. Cierre Cliente', icon: '✍️' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex-1 min-w-[130px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                    activeTab === tab.id
                                        ? 'bg-[#00A896] text-white shadow-sm'
                                        : 'text-slate-600 hover:text-[#0B192C] hover:bg-slate-100'
                                }`}
                            >
                                <span>{tab.icon}</span>
                                <span className="truncate">{tab.label}</span>
                            </button>
                        ))}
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
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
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
                    {/* PESTAÑA 2: FORMULARIO DE REPORTE DIARIO                              */}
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
                    {/* PESTAÑA 3: AUDITORÍA DE REPORTES                                      */}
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
                                                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">#{report.id}</td>
                                                    <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">{report.report_date}</td>
                                                    <td className="py-3.5 px-4 font-medium text-slate-700 whitespace-nowrap">{report.reporter?.name || 'Líder de Cuadrilla'}</td>
                                                    <td className="py-3.5 px-4 font-bold text-slate-800">{report.work_hours} hrs</td>
                                                    <td className="py-3.5 px-4 font-black text-[#00A896]">+{report.progress_increment}%</td>
                                                    <td className="py-3.5 px-4 text-slate-600">
                                                        <p className="line-clamp-2 leading-relaxed">{report.summary_activities || 'Sin resumen'}</p>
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
                                                            {report.status}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                                                        <div className="flex items-center justify-center gap-2">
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
                                                                <span>Aprobar</span>
                                                            </button>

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
                    {/* PESTAÑA 4: ONBOARDING / FICHA TÉCNICA (UI 3.1)                        */}
                    {/* ===================================================================== */}
                    {activeTab === 4 && (
                        <div className="space-y-6">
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

                                            {/* Botón Reporte Diario (Visible para Líder de Cuadrilla O Apoyo Técnico) */}
                                            {canSendDailyReport && (
                                                <Link
                                                    href="/proyectos/1/reporte-diario"
                                                    className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-[#00A896] hover:bg-teal-700 text-white transition inline-flex items-center gap-1 shadow-2xs"
                                                >
                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                    </svg>
                                                    <span>+ Llenar Reporte Diario</span>
                                                </Link>
                                            )}
                                        </div>

                                        <h2 className="text-xl sm:text-2xl font-black text-[#0B192C] tracking-tight">
                                            {MOCK_ONBOARDING_DATA.projectName}
                                        </h2>

                                        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500 font-medium">
                                            <div>Cliente: <strong className="text-slate-800">{MOCK_ONBOARDING_DATA.clientName}</strong></div>
                                            <div>Líder Técnico: <strong className="text-slate-800">{MOCK_ONBOARDING_DATA.projectManager}</strong></div>
                                            <div>{MOCK_ONBOARDING_DATA.location}</div>
                                        </div>
                                    </div>

                                    <div className="lg:w-72 bg-slate-50 border border-slate-200/80 p-4 rounded-2xl space-y-2">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-bold text-slate-600 uppercase tracking-wider text-[11px]">
                                                Avance General
                                            </span>
                                            <span className="font-black text-lg text-[#00A896]">
                                                {MOCK_ONBOARDING_DATA.progressPercentage}%
                                            </span>
                                        </div>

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

                            {/* Archivos y Tareas */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                                    <h3 className="text-sm font-extrabold text-[#0B192C] border-b border-slate-100 pb-2">
                                        Expediente Técnico del Proyecto
                                    </h3>
                                    <div className="space-y-3">
                                        {MOCK_ONBOARDING_DATA.technicalFiles.map((doc) => (
                                            <div key={doc.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center justify-between">
                                                <div>
                                                    <p className="text-xs font-bold text-slate-800">{doc.title}</p>
                                                    <p className="text-[11px] font-mono text-slate-500">{doc.fileName} ({doc.fileSize})</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleViewDocument(doc.fileName, doc.title)}
                                                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#00A896] hover:text-white border border-slate-300 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                                >
                                                    Visualizar
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                                    <h3 className="text-sm font-extrabold text-[#0B192C] border-b border-slate-100 pb-2">
                                        Resumen Kanban (Tareas Urgentes)
                                    </h3>
                                    <div className="space-y-3">
                                        {MOCK_ONBOARDING_DATA.kanbanTasks.map((task) => (
                                            <div key={task.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${task.priorityBadge}`}>
                                                        {task.priority}
                                                    </span>
                                                    <span className="text-[10px] font-bold text-slate-400">{task.dueDate}</span>
                                                </div>
                                                <p className="text-xs font-bold text-[#0B192C]">{task.title}</p>
                                                <p className="text-[11px] text-slate-500">{task.assignee}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ===================================================================== */}
                    {/* PESTAÑA 5: ALMACÉN - SUMINISTROS (UI 4.1)                             */}
                    {/* ===================================================================== */}
                    {activeTab === 5 && (
                        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center font-extrabold text-base">
                                        📦
                                    </div>
                                    <div>
                                        <h2 className="text-base font-extrabold text-[#0B192C]">
                                            Almacén y Gestión de Suministros (UI 4.1)
                                        </h2>
                                        <p className="text-xs text-slate-400">
                                            Solicitudes de materiales de campo. Acciones simuladas mediante <span className="font-mono text-slate-600 font-bold">PATCH /api/v1/material-requests/1/status</span>.
                                        </p>
                                    </div>
                                </div>
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-violet-50 text-[#6D28D9] border border-violet-200 self-start sm:self-auto">
                                    {materialRequests.filter((r) => r.status === 'pendiente').length} Pendientes de Surtir
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[10px] bg-slate-50/70">
                                            <th className="py-3 px-4">ID</th>
                                            <th className="py-3 px-4 min-w-[240px]">Item / Descripción del Material</th>
                                            <th className="py-3 px-4 text-center">Cantidad</th>
                                            <th className="py-3 px-4">Unidad</th>
                                            <th className="py-3 px-4">Solicitante</th>
                                            <th className="py-3 px-4">Estado</th>
                                            <th className="py-3 px-4 text-center">Acciones de Almacén</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {materialRequests.map((req) => {
                                            const isProcessing = processingMaterialId === req.id;

                                            return (
                                                <tr key={req.id} className="hover:bg-slate-50/60 transition-colors">
                                                    <td className="py-3.5 px-4 font-mono font-bold text-slate-600">
                                                        #{req.id}
                                                    </td>
                                                    <td className="py-3.5 px-4 font-bold text-slate-800">
                                                        {req.item}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-black text-slate-800 text-sm">
                                                        {req.quantity}
                                                    </td>
                                                    <td className="py-3.5 px-4 font-semibold text-slate-600">
                                                        <span className="bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                                                            {req.unit}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                                                        {req.requester}
                                                    </td>
                                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                                                                req.status === 'surtido'
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                    : req.status === 'rechazado'
                                                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                                            }`}
                                                        >
                                                            {req.status}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                                                        <div className="flex items-center justify-center gap-2">
                                                            {/* Botón Surtir (Accent Violet #6D28D9) */}
                                                            <button
                                                                type="button"
                                                                disabled={isProcessing || req.status === 'surtido'}
                                                                onClick={() => handleUpdateMaterialStatus(req.id, 'surtido')}
                                                                className={`px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1 cursor-pointer ${
                                                                    req.status === 'surtido'
                                                                        ? 'bg-violet-100 text-violet-400 cursor-not-allowed opacity-60'
                                                                        : 'bg-[#6D28D9] hover:bg-[#5B21B6] text-white active:scale-95'
                                                                }`}
                                                            >
                                                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                                                </svg>
                                                                <span>Surtir</span>
                                                            </button>

                                                            {/* Botón Rechazar (Accent Violet Outlined / Secondary) */}
                                                            <button
                                                                type="button"
                                                                disabled={isProcessing || req.status === 'rechazado'}
                                                                onClick={() => handleUpdateMaterialStatus(req.id, 'rechazado')}
                                                                className={`px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1 cursor-pointer border ${
                                                                    req.status === 'rechazado'
                                                                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                                                                        : 'bg-white hover:bg-violet-50 text-[#6D28D9] border-violet-300 active:scale-95'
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
                    {/* PESTAÑA 6: DOCUMENTOS PENDIENTES                                      */}
                    {/* ===================================================================== */}
                    {activeTab === 6 && (
                        <div className="space-y-6">
                            {/* FORMULARIO PARA ASIGNAR UN ENTREGABLE */}
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs max-w-3xl mx-auto">
                                <div className="flex items-center gap-3 pb-4 mb-6 border-b border-slate-100">
                                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#00A896] flex items-center justify-center font-extrabold text-base">
                                        📝
                                    </div>
                                    <div>
                                        <h2 className="text-base font-extrabold text-[#0B192C]">
                                            Asignar Entregable o Documento Requerido
                                        </h2>
                                        <p className="text-xs text-slate-400">
                                            Envío hacia <span className="font-mono text-slate-600 font-bold">POST /api/v1/projects/1/pending-documents</span> mediante axios.
                                        </p>
                                    </div>
                                </div>

                                <form onSubmit={handleStorePendingDocument} className="space-y-5">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Título del Entregable <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={pendingDocTitle}
                                            onChange={(e) => setPendingDocTitle(e.target.value)}
                                            placeholder="Ej. Memoria Técnica de Fibra Óptica, Certificación OTDR, Carta de Garantía"
                                            className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all ${
                                                pendingDocErrors.title ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                            }`}
                                        />
                                        {pendingDocErrors.title && (
                                            <p className="text-xs font-bold text-rose-500 mt-1">{pendingDocErrors.title}</p>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                                Fecha Límite de Entrega <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="date"
                                                value={pendingDocDueDate}
                                                onChange={(e) => setPendingDocDueDate(e.target.value)}
                                                className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all ${
                                                    pendingDocErrors.due_date ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                                }`}
                                            />
                                            {pendingDocErrors.due_date && (
                                                <p className="text-xs font-bold text-rose-500 mt-1">{pendingDocErrors.due_date}</p>
                                            )}
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                                ID del Responsable <span className="text-rose-500">*</span>
                                            </label>
                                            <select
                                                value={pendingDocUserId}
                                                onChange={(e) => setPendingDocUserId(e.target.value)}
                                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#00A896] focus:bg-white transition-all cursor-pointer"
                                            >
                                                <option value="1">ID 1: Darwin Bernal Martínez (Técnico Líder)</option>
                                                <option value="2">ID 2: Héctor Delgado Ruvalcaba (Especialista Fibra)</option>
                                                <option value="3">ID 3: Carlos Mendoza (Project Manager)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="pt-2">
                                        <button
                                            type="submit"
                                            disabled={isSubmittingPendingDoc}
                                            className="w-full py-3.5 px-6 rounded-xl bg-[#00A896] hover:bg-teal-700 text-white font-extrabold text-sm uppercase tracking-wider shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                                        >
                                            {isSubmittingPendingDoc ? (
                                                <>
                                                    <svg className="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                    </svg>
                                                    <span>Asignando Entregable...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                                                    </svg>
                                                    <span>Asignar Entregable al Proyecto</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </form>
                            </div>

                            {/* LISTADO DE DOCUMENTOS PENDIENTES */}
                            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                                    <h3 className="text-sm font-extrabold text-[#0B192C]">
                                        Lista de Documentos y Entregables Pendientes
                                    </h3>
                                    <span className="text-xs font-bold text-slate-400">
                                        {pendingDocuments.length} Requerimientos Activos
                                    </span>
                                </div>

                                <div className="divide-y divide-slate-100">
                                    {pendingDocuments.map((doc) => (
                                        <div key={doc.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 p-3 rounded-xl transition-colors">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono text-xs font-bold text-slate-400">#{doc.id}</span>
                                                    <h4 className="text-sm font-bold text-[#0B192C]">{doc.title}</h4>
                                                </div>
                                                <p className="text-xs text-slate-500">
                                                    Responsable asignado: <strong className="text-slate-700">{doc.responsible_name}</strong>
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-3 self-end sm:self-auto">
                                                <div className="text-right">
                                                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Vence</span>
                                                    <span className="font-mono text-xs font-bold text-slate-700">{doc.due_date}</span>
                                                </div>
                                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase">
                                                    {doc.status}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ===================================================================== */}
                    {/* PESTAÑA 7: CONFORMIDAD DEL CLIENTE & FIRMA DIGITAL                     */}
                    {/* ===================================================================== */}
                    {activeTab === 7 && (
                        <div className="bg-white p-6 sm:p-10 rounded-2xl border border-slate-200 shadow-xs max-w-3xl mx-auto space-y-8">
                            {/* ENCABEZADO DE CIERRE */}
                            <div className="text-center space-y-2 pb-6 border-b border-slate-100">
                                <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-teal-50 text-[#00A896] border border-teal-200 inline-block">
                                    Fase 14 · Doble Visto Bueno y Cierre Definitivo
                                </span>
                                <h2 className="text-xl sm:text-2xl font-black text-[#0B192C]">
                                    Acta de Conformidad y Entrega del Proyecto
                                </h2>
                                <p className="text-xs text-slate-500 max-w-lg mx-auto">
                                    Validación final por parte del cliente y firma digital vinculante para liberar retenciones y transferir a póliza de soporte.
                                </p>
                            </div>

                            {/* RESUMEN DEL PROYECTO */}
                            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
                                    <div>
                                        <span className="text-[10px] font-black uppercase text-slate-400">Proyecto #1</span>
                                        <h3 className="text-base font-extrabold text-[#0B192C]">Instalación Corporativo Alfa 2609</h3>
                                    </div>
                                    <span className="font-black text-sm text-[#00A896] bg-teal-50 px-3 py-1 rounded-xl border border-teal-200">
                                        $485,000 MXN
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                                    <div>
                                        <span className="text-slate-400 block text-[10px] uppercase font-bold">Cliente</span>
                                        <strong className="text-slate-800">Grupo Alfa S.A.</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 block text-[10px] uppercase font-bold">Nodos Validados</span>
                                        <strong className="text-emerald-600">96 / 96 (100%)</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 block text-[10px] uppercase font-bold">Reportes Aprobados</span>
                                        <strong className="text-emerald-600">Todos Auditados</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 block text-[10px] uppercase font-bold">Estado</span>
                                        <strong className={isProjectFinished ? 'text-teal-600 font-black' : 'text-amber-600 font-bold'}>
                                            {isProjectFinished ? 'PROYECTO FINALIZADO' : 'Listo para Firma'}
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            {/* CAJA GRIS: CANVAS DE FIRMA DIGITAL */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                                        Canvas de Firma Digital del Cliente
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={generateDemoSignature}
                                            disabled={isProjectFinished}
                                            className="text-xs text-[#6D28D9] hover:underline font-bold cursor-pointer disabled:opacity-40"
                                        >
                                            Generar Trazo Demo
                                        </button>
                                        <span className="text-slate-300">·</span>
                                        <button
                                            type="button"
                                            onClick={clearSignature}
                                            disabled={isProjectFinished}
                                            className="text-xs text-rose-600 hover:underline font-bold cursor-pointer disabled:opacity-40"
                                        >
                                            Limpiar Trazo
                                        </button>
                                    </div>
                                </div>

                                {/* Contenedor del Canvas */}
                                <div className="bg-slate-100 border-2 border-dashed border-slate-300 rounded-2xl p-4 text-center relative overflow-hidden">
                                    <canvas
                                        ref={canvasRef}
                                        width={600}
                                        height={160}
                                        onMouseDown={startDrawing}
                                        onMouseMove={draw}
                                        onMouseUp={stopDrawing}
                                        onMouseLeave={stopDrawing}
                                        onTouchStart={startDrawing}
                                        onTouchMove={draw}
                                        onTouchEnd={stopDrawing}
                                        className={`w-full h-40 bg-white rounded-xl shadow-inner cursor-crosshair touch-none ${
                                            isProjectFinished ? 'pointer-events-none opacity-85' : ''
                                        }`}
                                    />

                                    {!hasSignature && !isProjectFinished && (
                                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-slate-400 text-xs font-bold gap-2">
                                            <svg className="w-5 h-5 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                            </svg>
                                            <span>Firme con el cursor o dispositivo táctil dentro de este recuadro</span>
                                        </div>
                                    )}

                                    {isProjectFinished && (
                                        <div className="absolute top-3 right-3 bg-teal-50 border border-teal-300 px-3 py-1 rounded-xl text-xs font-black text-[#00A896] shadow-xs">
                                            ✓ FIRMA DIGITALIZADA Y SELLADA
                                        </div>
                                    )}
                                </div>

                                <p className="text-[11px] text-slate-400 text-center">
                                    Sello criptográfico SHA-256 generado al firmar. Endpoint: <span className="font-mono text-slate-600">PATCH /api/v1/projects/1/conformity</span>
                                </p>
                            </div>

                            {/* BOTÓN GRANDE SMART TEAL (#00A896): FIRMAR Y FINALIZAR */}
                            <div>
                                {isProjectFinished ? (
                                    <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-center space-y-1">
                                        <p className="text-sm font-black text-[#00A896]">
                                            ✓ PROYECTO CERRADO EXITOSAMENTE
                                        </p>
                                        <p className="text-xs text-slate-600">
                                            El acta de conformidad ha sido registrada con éxito en el sistema central.
                                        </p>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleSignConformity}
                                        disabled={isSubmittingConformity || !hasSignature}
                                        className="w-full py-4 px-6 rounded-xl bg-[#00A896] hover:bg-teal-700 text-white font-black text-base uppercase tracking-wider shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                                    >
                                        {isSubmittingConformity ? (
                                            <>
                                                <svg className="w-5 h-5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                </svg>
                                                <span>Sellando y Finalizando Proyecto...</span>
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                                </svg>
                                                <span>Firmar y Finalizar Proyecto</span>
                                            </>
                                        )}
                                    </button>
                                )}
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
