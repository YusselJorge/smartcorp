import React, { useState, useMemo } from 'react';
import axios from 'axios';

/**
 * Opciones oficiales de clasificación documental según CONTEXT.md (Tabla `documents`)
 */
const CLASSIFICATION_OPTIONS = [
    { value: 'tecnico_ingenieria', label: 'tecnico_ingenieria (Técnico / Ingeniería)' },
    { value: 'operativo_instalaciones', label: 'operativo_instalaciones (Operativo / Instalaciones)' },
    { value: 'facturacion_finanzas', label: 'facturacion_finanzas (Facturación / Finanzas)' },
    { value: 'contratos_comercial', label: 'contratos_comercial (Contratos / Comercial)' },
];

/**
 * Formateador de tamaño de archivo en bytes
 */
function formatFileSize(bytes) {
    if (!bytes || Number.isNaN(Number(bytes))) return null;
    const kb = Number(bytes) / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Componente: DocumentWorkspace (Workspace del Encargado de Proyecto)
 * Recibe directamente `documents` inyectados por Laravel a través de Inertia.js
 */
export default function DocumentWorkspace({ documents = [], onClassify }) {
    const [classifiedIds, setClassifiedIds] = useState([]);
    // Normalizar entrada en caso de venir paginada (documents.data) o como arreglo directo
    const documentList = useMemo(() => {
        if (Array.isArray(documents)) return documents;
        if (documents?.data && Array.isArray(documents.data)) return documents.data;
        return [];
    }, [documents]);

    // Filtrar documentos con classification === 'no_clasificado' (o sin clasificar)
    const unclassifiedDocuments = useMemo(() => {
        return documentList.filter(
            (doc) => !classifiedIds.includes(doc.id) &&
                (!doc.classification || doc.classification === 'no_clasificado')
        );
    }, [documentList, classifiedIds]);

    // Estado local para almacenar la clasificación seleccionada por cada documento { [doc.id]: 'tecnico_ingenieria' }
    const [selectedClassifications, setSelectedClassifications] = useState({});
    const [processingId, setProcessingId] = useState(null);

    const handleSelectChange = (docId, value) => {
        setSelectedClassifications((prev) => ({
            ...prev,
            [docId]: value,
        }));
    };

    const handleSaveClassification = async (doc) => {
        if (processingId !== null) return;

        const chosenClassification = selectedClassifications[doc.id];

        if (!chosenClassification) {
            alert('Por favor, selecciona una clasificación antes de guardar.');
            return;
        }

        if (onClassify) {
            onClassify(doc, chosenClassification);
            return;
        }

        setProcessingId(doc.id);
        try {
            await axios.patch(
                `/api/v1/documents/${doc.id}/classify`,
                { classification: chosenClassification },
                { headers: { Accept: 'application/json' } }
            );
            setClassifiedIds((previous) => [...previous, doc.id]);
        } catch (error) {
            const response = error.response;
            alert(response?.status === 401
                ? 'Inicia sesión para clasificar documentos.'
                : response?.data?.errors?.classification?.[0] ||
                    response?.data?.message ||
                    'No se pudo guardar la clasificación. Inténtalo de nuevo.');
        } finally {
            setProcessingId(null);
        }
    };

    return (
        <div className="w-full min-h-screen bg-[#F8FAFC] font-sans text-[#0B192C] p-4 sm:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto space-y-6">

                {/* Encabezado Principal */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                        <div className="flex items-center gap-2.5">
                            {/* Icono de Bandeja de Entrada (Accent Violet: #6D28D9) */}
                            <svg
                                className="w-7 h-7 text-[#6D28D9] shrink-0"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                                />
                            </svg>
                            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                Bandeja de Ingesta Inteligente - Documentos sin clasificar
                            </h1>
                        </div>
                        <p className="mt-1 text-sm text-slate-500">
                            Workspace del Encargado de Proyecto · Clasificación documental extraída automáticamente vía Worker IMAP y HubSpot CRM
                        </p>
                    </div>

                    {/* Contador de pendientes */}
                    <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-slate-200 shadow-sm self-start sm:self-auto">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#6D28D9] animate-pulse" />
                        <span className="text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                            Pendientes: {unclassifiedDocuments.length}
                        </span>
                    </div>
                </div>

                {/* Estado Vacío */}
                {unclassifiedDocuments.length === 0 && (
                    <div className="bg-[#FFFFFF] rounded-xl p-12 text-center border border-slate-200 shadow-sm">
                        <svg
                            className="mx-auto h-12 w-12 text-[#6D28D9] mb-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
                        </svg>
                        <h3 className="text-lg font-bold text-[#0B192C]">
                            ¡Bandeja al día! No hay documentos sin clasificar
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                            Todos los archivos recibidos por correo o CRM han sido clasificados correctamente.
                        </p>
                    </div>
                )}

                {/* Tabla Principal de Documentos sin Clasificar */}
                {unclassifiedDocuments.length > 0 && (
                    <div className="bg-[#FFFFFF] rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-bold uppercase tracking-wider text-[#0B192C]">
                                        <th scope="col" className="py-4 px-6">
                                            Nombre del Archivo
                                        </th>
                                        <th scope="col" className="py-4 px-6">
                                            Proyecto Asignado
                                        </th>
                                        <th scope="col" className="py-4 px-6">
                                            Acción
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {unclassifiedDocuments.map((doc) => {
                                        const selectedValue = selectedClassifications[doc.id] || '';
                                        const isSaving = processingId === doc.id;
                                        const fileSize = formatFileSize(doc.file_size_bytes);

                                        return (
                                            <tr
                                                key={doc.id}
                                                className="hover:bg-slate-50/80 transition-colors"
                                            >
                                                {/* Columna 1: Nombre del Archivo (file_name) */}
                                                <td className="py-4 px-6">
                                                    <div className="flex items-start gap-3">
                                                        <svg
                                                            className="w-5 h-5 text-[#6D28D9] mt-0.5 shrink-0"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            viewBox="0 0 24 24"
                                                        >
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                strokeWidth={2}
                                                                d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                                                            />
                                                        </svg>
                                                        <div>
                                                            <div className="font-semibold text-[#0B192C] break-all">
                                                                {doc.file_name}
                                                            </div>
                                                            <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-400">
                                                                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                                                                    {doc.classification || 'no_clasificado'}
                                                                </span>
                                                                {doc.source && (
                                                                    <span>Origen: {doc.source}</span>
                                                                )}
                                                                {fileSize && <span>· {fileSize}</span>}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Columna 2: Proyecto Asignado */}
                                                <td className="py-4 px-6">
                                                    {doc.project ? (
                                                        <div>
                                                            <span className="inline-block px-2 py-0.5 rounded bg-violet-50 text-[#6D28D9] font-mono text-xs font-bold border border-violet-100 mb-1">
                                                                {doc.project.code}
                                                            </span>
                                                            <div className="font-medium text-[#0B192C]">
                                                                {doc.project.name}
                                                            </div>
                                                        </div>
                                                    ) : doc.project_name ? (
                                                        <div className="font-medium text-[#0B192C]">
                                                            {doc.project_code && (
                                                                <span className="font-mono text-xs text-[#6D28D9] mr-1.5">
                                                                    [{doc.project_code}]
                                                                </span>
                                                            )}
                                                            {doc.project_name}
                                                        </div>
                                                    ) : doc.project_id ? (
                                                        <span className="font-mono text-xs font-semibold text-[#0B192C] bg-slate-100 px-2.5 py-1 rounded-md">
                                                            Proyecto ID #{doc.project_id}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs italic text-slate-400">
                                                            Sin proyecto vinculado
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Columna 3: Acción (Select + Botón Guardar Clasificación) */}
                                                <td className="py-4 px-6">
                                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                                        <select
                                                            value={selectedValue}
                                                            onChange={(e) =>
                                                                handleSelectChange(doc.id, e.target.value)
                                                            }
                                                            className="border border-slate-300 rounded-lg py-2 px-3 text-sm bg-[#FFFFFF] text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:border-[#00A896] min-w-[230px]"
                                                        >
                                                            <option value="" disabled>
                                                                Seleccionar clasificación...
                                                            </option>
                                                            {CLASSIFICATION_OPTIONS.map((opt) => (
                                                                <option key={opt.value} value={opt.value}>
                                                                    {opt.value}
                                                                </option>
                                                            ))}
                                                        </select>

                                                        <button
                                                            type="button"
                                                            disabled={!selectedValue || isSaving}
                                                            onClick={() => handleSaveClassification(doc)}
                                                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#00A896] hover:bg-teal-700 active:bg-teal-800 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#00A896] focus:ring-offset-1 whitespace-nowrap"
                                                        >
                                                            <svg
                                                                className="w-4 h-4"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                viewBox="0 0 24 24"
                                                            >
                                                                <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    strokeWidth={2}
                                                                    d="M5 13l4 4L19 7"
                                                                />
                                                            </svg>
                                                            <span>
                                                                {isSaving
                                                                    ? 'Guardando...'
                                                                    : 'Guardar Clasificación'}
                                                            </span>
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

                {/* Resumen inferior */}
                {unclassifiedDocuments.length > 0 && (
                    <div className="text-xs text-slate-500 text-right pr-2">
                        Mostrando{' '}
                        <span className="font-semibold text-[#0B192C]">
                            {unclassifiedDocuments.length}
                        </span>{' '}
                        documentos con estado <code className="text-[#6D28D9]">no_clasificado</code>.
                    </div>
                )}
            </div>
        </div>
    );
}

