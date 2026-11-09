import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import Sidebar from './Sidebar';

/**
 * Datos mock de reportes diarios ejecutivos y auditorías técnicas
 */
const MOCK_REPORTS = [
    {
        id: 1,
        projectName: 'Instalación Corporativo Alfa 2609',
        projectCode: 'PRJ-2026-ALFA-2609',
        reportDate: '08 Nov 2026',
        reporter: 'Líder Alfa',
        reporterFullName: 'Darwin Bernal Martínez',
        reporterRole: 'Líder Técnico de Cuadrilla',
        workHours: '8h',
        progressIncrement: '+5%',
        status: 'Auditado',
        statusColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        summaryActivities: 'Tendido de canalización conduit de 1" y peinado de 48 enlaces Cat6A en IDF piso 3. Conectorización y rotulado unifilar.',
        issues: null,
        hasIssues: false,
        evidencePhoto: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=900&q=80',
        photoCaption: 'Rack IDF Nivel 3 · Patch panel Panduit Cat6A conectorizado y verificado.',
        auditDetails: {
            auditor: 'Ing. Alejandro Morelos Zaragoza',
            auditDate: '08 Nov 2026 19:30 hrs',
            result: 'Aprobado sin observaciones',
            notes: 'Cumple con radio de curvatura y norma ANSI/TIA-568-D. Certificación Fluke permanente en rango nominal.',
        },
    },
    {
        id: 2,
        projectName: 'DataCenter Querétaro Fase II',
        projectCode: 'PRJ-2026-QRO-004',
        reportDate: '07 Nov 2026',
        reporter: 'Líder Beta',
        reporterFullName: 'Héctor Delgado Ruvalcaba',
        reporterRole: 'Especialista en Fibra Óptica',
        workHours: '8h',
        progressIncrement: '+4%',
        status: 'Pendiente',
        statusColor: 'bg-amber-50 text-amber-700 border-amber-200',
        summaryActivities: 'Fusión por alineación de núcleo de 24 hilos monomodo OS2 en ODF principal y pruebas iniciales de atenuación.',
        issues: 'Corte momentáneo de energía eléctrica de 45 minutos por mantenimiento del generador del edificio.',
        hasIssues: true,
        evidencePhoto: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=900&q=80',
        photoCaption: 'Charola de empalmes ópticos monomodo en gabinete principal de SITE.',
        auditDetails: {
            auditor: 'Mesa de Auditoría Técnica',
            auditDate: 'En cola de revisión',
            result: 'Pendiente de dictamen final',
            notes: 'Requiere validación de trazas reflectométricas OTDR y justificación de tiempo muerto.',
        },
    },
    {
        id: 3,
        projectName: 'Torre Residencial Bosques 102',
        projectCode: 'PRJ-2026-BOSQ-102',
        reportDate: '06 Nov 2026',
        reporter: 'Líder Gamma',
        reporterFullName: 'Carlos Mendoza Silva',
        reporterRole: 'Project Manager / Residente',
        workHours: '9h',
        progressIncrement: '+6%',
        status: 'Auditado',
        statusColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        summaryActivities: 'Montaje y alineación de 16 cámaras IP domo Hikvision 4K en pasillos, lobby principal y estacionamiento E-1.',
        issues: null,
        hasIssues: false,
        evidencePhoto: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=900&q=80',
        photoCaption: 'Cámara domo antivandálica con caja de paso estanca y cableado blindado.',
        auditDetails: {
            auditor: 'Ing. Alejandro Morelos Zaragoza',
            auditDate: '07 Nov 2026 10:15 hrs',
            result: 'Aprobado formalmente',
            notes: 'Ángulos de visualización, enfoque varifocal y direccionamiento IP validados con NVR central.',
        },
    },
    {
        id: 4,
        projectName: 'Sucursal Financiera Reforma 412',
        projectCode: 'PRJ-2026-REF-412',
        reportDate: '05 Nov 2026',
        reporter: 'Líder Delta',
        reporterFullName: 'Roberto Gómez Garza',
        reporterRole: 'Supervisor de Infraestructura',
        workHours: '7h',
        progressIncrement: '+3%',
        status: 'Pendiente',
        statusColor: 'bg-amber-50 text-amber-700 border-amber-200',
        summaryActivities: 'Instalación de UPS TrippLite 3kVA en rack de comunicaciones y conexión a barra general de tierras TGB.',
        issues: 'Retraso de 2 horas en acceso a esclusa blindada por trámite de pólizas de seguridad de la plaza.',
        hasIssues: true,
        evidencePhoto: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=900&q=80',
        photoCaption: 'Banco de baterías y switch PoE+ energizado bajo sistema ininterrumpido.',
        auditDetails: {
            auditor: 'Mesa de Auditoría Técnica',
            auditDate: 'En cola de revisión',
            result: 'Revisión en proceso',
            notes: 'Pendiente entrega de certificado de calibración del multímetro para medición de caída de tensión.',
        },
    },
];

/**
 * Componente: ReportesEjecutivos.jsx
 * Panel Global de Bitácoras Operativas y Auditorías de Smart.corp
 */
export default function ReportesEjecutivos() {
    const { props } = usePage();
    const currentUser = props.auth?.user || {
        name: 'Administrador Global',
        email: 'admin@smartcorp.mx',
        roles: ['admin_global'],
    };

    // Estados de filtros
    const [selectedProject, setSelectedProject] = useState('todos');
    const [selectedDateRange, setSelectedDateRange] = useState('todos');
    const [selectedStatus, setSelectedStatus] = useState('todos');
    const [appliedFilters, setAppliedFilters] = useState({
        project: 'todos',
        dateRange: 'todos',
        status: 'todos',
    });

    // Estados para modales de evidencia y auditoría
    const [evidenceModalReport, setEvidenceModalReport] = useState(null);
    const [auditModalReport, setAuditModalReport] = useState(null);
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    // Manejador del botón Filtrar
    const handleApplyFilters = (e) => {
        e.preventDefault();
        setAppliedFilters({
            project: selectedProject,
            dateRange: selectedDateRange,
            status: selectedStatus,
        });
    };

    // Reportes filtrados
    const filteredReports = MOCK_REPORTS.filter((report) => {
        const matchesProject =
            appliedFilters.project === 'todos' || report.projectName === appliedFilters.project;

        const matchesStatus =
            appliedFilters.status === 'todos' || report.status === appliedFilters.status;

        return matchesProject && matchesStatus;
    });

    return (
        <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 antialiased overflow-hidden">
            {/* Componente Sidebar a la izquierda */}
            <Sidebar isMobileOpen={isMobileOpen} onCloseMobile={() => setIsMobileOpen(false)} />

            {/* Contenido principal a la derecha */}
            <div className="flex-1 flex flex-col min-w-0 overflow-y-auto lg:pl-[250px]">
                {/* Header Superior y Barra de Navegación */}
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
                            <span className="text-[#0B192C] font-semibold">Auditoría Operativa</span>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#00A896] font-bold">Reportes Ejecutivos</span>
                        </nav>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#6D28D9]/10 text-[#6D28D9] font-bold text-xs flex items-center justify-center border border-[#6D28D9]/20 shadow-xs">
                                {currentUser.name?.charAt(0) || 'A'}
                            </div>
                            <span className="text-xs font-bold text-[#0B192C] hidden sm:inline">
                                {currentUser.name}
                            </span>
                        </div>
                    </div>
                </header>

                {/* Contenido Principal con fondo #F8FAFC */}
                <main className="p-6 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
                    {/* Encabezado */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00A896]/10 border border-[#00A896]/20 text-[#00A896] text-xs font-bold uppercase tracking-wider mb-2">
                                <span className="w-2 h-2 rounded-full bg-[#00A896] animate-pulse" />
                                <span>Bitácoras de Campo & Control de Calidad</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                Reportes Ejecutivos y Auditorías
                            </h1>
                            <p className="text-sm text-slate-500 mt-1">
                                Supervisión en tiempo real de actividades en obra, horas trabajadas, avance físico y resolución de incidencias.
                            </p>
                        </div>

                        {/* Métricas rápidas */}
                        <div className="flex items-center gap-3">
                            <div className="px-3.5 py-2 bg-white rounded-xl border border-slate-200 shadow-2xs text-right">
                                <span className="text-[11px] text-slate-400 block font-medium">Reportes</span>
                                <strong className="text-sm font-bold text-[#0B192C]">{filteredReports.length} registros</strong>
                            </div>
                            <div className="px-3.5 py-2 bg-teal-50/70 rounded-xl border border-teal-200 shadow-2xs text-right">
                                <span className="text-[11px] text-teal-600 block font-medium">Aprobados</span>
                                <strong className="text-sm font-bold text-[#00A896]">
                                    {filteredReports.filter((r) => r.status === 'Auditado').length}
                                </strong>
                            </div>
                        </div>
                    </div>

                    {/* Barra de Filtros (Barra blanca con sombra suave) */}
                    <form
                        onSubmit={handleApplyFilters}
                        className="bg-white rounded-xl shadow-xs border border-slate-200 p-4 md:p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4"
                    >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                            {/* Select 1: Proyecto */}
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Proyecto
                                </label>
                                <select
                                    value={selectedProject}
                                    onChange={(e) => setSelectedProject(e.target.value)}
                                    className="w-full text-xs rounded-lg border border-slate-300 py-2 px-3 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent transition"
                                >
                                    <option value="todos">Todos los Proyectos</option>
                                    <option value="Instalación Corporativo Alfa 2609">Instalación Corporativo Alfa 2609</option>
                                    <option value="DataCenter Querétaro Fase II">DataCenter Querétaro Fase II</option>
                                    <option value="Torre Residencial Bosques 102">Torre Residencial Bosques 102</option>
                                    <option value="Sucursal Financiera Reforma 412">Sucursal Financiera Reforma 412</option>
                                </select>
                            </div>

                            {/* Select 2: Rango de Fechas */}
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Rango de Fechas
                                </label>
                                <select
                                    value={selectedDateRange}
                                    onChange={(e) => setSelectedDateRange(e.target.value)}
                                    className="w-full text-xs rounded-lg border border-slate-300 py-2 px-3 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent transition"
                                >
                                    <option value="todos">Todo el Historial</option>
                                    <option value="7d">Últimos 7 días</option>
                                    <option value="mes">Este Mes (Noviembre 2026)</option>
                                    <option value="trimestre">Último Trimestre</option>
                                </select>
                            </div>

                            {/* Select 3: Estado de Auditoría */}
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Estado de Auditoría
                                </label>
                                <select
                                    value={selectedStatus}
                                    onChange={(e) => setSelectedStatus(e.target.value)}
                                    className="w-full text-xs rounded-lg border border-slate-300 py-2 px-3 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-transparent transition"
                                >
                                    <option value="todos">Todos los Estados</option>
                                    <option value="Auditado">Auditado (Aprobado)</option>
                                    <option value="Pendiente">Pendiente de Auditoría</option>
                                </select>
                            </div>
                        </div>

                        {/* Botón de Filtrado en Accent Violet (#6D28D9) */}
                        <div className="pt-2 md:pt-4 self-end md:self-auto">
                            <button
                                type="submit"
                                className="w-full sm:w-auto px-5 py-2.5 bg-[#6D28D9] hover:bg-[#5B21B6] active:scale-95 text-white font-semibold text-xs rounded-lg shadow-xs transition duration-150 flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                                </svg>
                                <span>Filtrar Reportes</span>
                            </button>
                        </div>
                    </form>

                    {/* Tarjetas de Reportes (Grid: grid-cols-1 lg:grid-cols-2) */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {filteredReports.length === 0 ? (
                            <div className="col-span-full bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                                <p className="text-sm font-semibold">No se encontraron reportes con los filtros seleccionados.</p>
                                <p className="text-xs text-slate-400 mt-1">Prueba seleccionando "Todos los Proyectos" o "Todos los Estados".</p>
                            </div>
                        ) : (
                            filteredReports.map((report) => (
                                <div
                                    key={report.id}
                                    className="bg-white rounded-xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden"
                                >
                                    {/* Cabecera de la Tarjeta */}
                                    <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/50">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                                    {report.projectCode}
                                                </span>
                                                <span className="text-xs text-slate-400">·</span>
                                                <span className="text-xs font-semibold text-slate-500">
                                                    {report.reportDate}
                                                </span>
                                            </div>
                                            <h2 className="text-base font-bold text-[#0B192C] mt-1 truncate" title={report.projectName}>
                                                {report.projectName}
                                            </h2>
                                        </div>

                                        {/* Badge de Estado ('Auditado' verde, 'Pendiente' amarillo) */}
                                        <span
                                            className={`px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${report.statusColor}`}
                                        >
                                            {report.status}
                                        </span>
                                    </div>

                                    {/* Cuerpo de la Tarjeta */}
                                    <div className="p-5 space-y-4 flex-1 text-xs">
                                        {/* Quién reportó y Métricas */}
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200/70">
                                            <div>
                                                <span className="text-slate-400 block text-[11px]">Personal Operativo</span>
                                                <strong className="text-[#0B192C] font-semibold text-xs">
                                                    Reportado por: {report.reporter}
                                                </strong>
                                                <span className="text-[11px] text-slate-500 block">({report.reporterFullName})</span>
                                            </div>

                                            {/* Métricas: 'Horas Laboradas: 8h' y 'Avance: +5%' */}
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="px-2.5 py-1 bg-white border border-slate-200 rounded-md font-bold text-slate-700 shadow-2xs">
                                                    Horas Laboradas: {report.workHours}
                                                </span>
                                                <span className="px-2.5 py-1 bg-teal-50 border border-teal-200 text-[#00A896] rounded-md font-bold shadow-2xs">
                                                    Avance: {report.progressIncrement}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Resumen de Actividades */}
                                        <div>
                                            <span className="font-bold uppercase tracking-wider text-[11px] text-slate-400 block mb-1">
                                                Resumen de Actividades
                                            </span>
                                            <p className="text-slate-700 text-xs leading-relaxed bg-white p-3 rounded-lg border border-slate-100">
                                                {report.summaryActivities}
                                            </p>
                                        </div>

                                        {/* Incidencias (resaltadas en tono rojo/naranja suave si las hay) */}
                                        {report.hasIssues ? (
                                            <div className="p-3 rounded-lg bg-amber-50/90 border border-amber-200 text-amber-900">
                                                <div className="flex items-center gap-1.5 font-bold text-[11px] uppercase tracking-wider text-amber-800 mb-0.5">
                                                    <svg className="w-3.5 h-3.5 shrink-0 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                    </svg>
                                                    <span>Incidencia Registrada</span>
                                                </div>
                                                <p className="text-xs leading-relaxed">{report.issues}</p>
                                            </div>
                                        ) : (
                                            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-slate-500 text-[11px] flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                                <span>Jornada sin incidencias técnicas ni bloqueos de acceso.</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Pie de Tarjeta: Botón Smart Teal (#00A896) y Botón Secundario */}
                                    <div className="p-4 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                                        <button
                                            type="button"
                                            onClick={() => setEvidenceModalReport(report)}
                                            className="w-full sm:w-auto px-4 py-2 bg-[#00A896] hover:bg-[#008f80] active:scale-95 text-white font-semibold text-xs rounded-lg shadow-xs transition duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                            </svg>
                                            <span>Ver Evidencia Fotográfica</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setAuditModalReport(report)}
                                            className="w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 active:scale-95 text-[#0B192C] font-semibold text-xs rounded-lg transition duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                            <span>Ver Detalles de Auditoría</span>
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </main>
            </div>

            {/* Modal: Ver Evidencia Fotográfica */}
            {evidenceModalReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                    <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in duration-200">
                        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                            <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#00A896]">
                                    Evidencia Fotográfica · {evidenceModalReport.reportDate}
                                </span>
                                <h3 className="font-bold text-[#0B192C] text-sm">
                                    {evidenceModalReport.projectName}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEvidenceModalReport(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition font-bold"
                            >
                                &times;
                            </button>
                        </div>
                        <div className="p-5">
                            <div className="rounded-xl overflow-hidden border border-slate-200 bg-black aspect-video relative">
                                <img
                                    src={evidenceModalReport.evidencePhoto}
                                    alt="Evidencia fotográfica en obra"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                            <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                <p className="text-xs text-slate-700 font-medium leading-relaxed">
                                    {evidenceModalReport.photoCaption}
                                </p>
                                <span className="text-[11px] text-slate-400 block mt-1">
                                    Capturado por: {evidenceModalReport.reporterFullName} ({evidenceModalReport.reporterRole})
                                </span>
                            </div>
                        </div>
                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setEvidenceModalReport(null)}
                                className="px-4 py-2 bg-[#0B192C] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition"
                            >
                                Cerrar Visor
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Ver Detalles de Auditoría */}
            {auditModalReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                    <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in duration-200">
                        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                            <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                                    Expediente de Auditoría Técnica
                                </span>
                                <h3 className="font-bold text-[#0B192C] text-sm">
                                    Reporte #{auditModalReport.id} · {auditModalReport.reportDate}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAuditModalReport(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition font-bold"
                            >
                                &times;
                            </button>
                        </div>
                        <div className="p-5 space-y-4 text-xs">
                            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                <div>
                                    <span className="text-slate-400 block text-[11px]">Auditor Responsable</span>
                                    <strong className="text-[#0B192C]">{auditModalReport.auditDetails.auditor}</strong>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-[11px]">Fecha de Revisión</span>
                                    <strong className="text-slate-700">{auditModalReport.auditDetails.auditDate}</strong>
                                </div>
                                <div className="col-span-2 pt-2 border-t border-slate-200/60">
                                    <span className="text-slate-400 block text-[11px]">Dictamen</span>
                                    <strong className="text-teal-700 font-bold">{auditModalReport.auditDetails.result}</strong>
                                </div>
                            </div>

                            <div>
                                <span className="font-bold uppercase tracking-wider text-[11px] text-slate-500 block mb-1">
                                    Notas y Observaciones de Auditoría
                                </span>
                                <p className="text-slate-700 bg-white p-3 rounded-lg border border-slate-200 leading-relaxed">
                                    {auditModalReport.auditDetails.notes}
                                </p>
                            </div>
                        </div>
                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setAuditModalReport(null)}
                                className="px-4 py-2 bg-[#0B192C] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition"
                            >
                                Entendido
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
