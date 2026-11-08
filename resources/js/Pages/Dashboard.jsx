import React, { useState } from 'react';
import axios from 'axios';
import { Link, router } from '@inertiajs/react';

export default function Dashboard({
    stats,
    unassignedProjects = null,
    availableManagers = null,
}) {
    const data = stats || {
        total_obras: 28,
        en_curso: 14,
        sin_encargado: 3,
        pausadas: 2,
    };

    const projectsList =
        Array.isArray(unassignedProjects) && unassignedProjects.length > 0
            ? unassignedProjects
            : [
                  { id: 1, code: 'SC-2026-001', name: 'Instalación Red de Fibra y CCTV Nave Industrial' },
                  { id: 2, code: 'SC-2026-002', name: 'Cableado Estructurado y Control de Acceso Corporativo' },
                  { id: 3, code: 'SC-2026-003', name: 'Automatización y Domótica Salas de Juntas' },
              ];

    const managersList =
        Array.isArray(availableManagers) && availableManagers.length > 0
            ? availableManagers
            : [
                  { id: 1, name: 'Darwin Bernal Martínez (Encargado de Proyecto)' },
                  { id: 2, name: 'Alejandro Morelos Zaragoza González' },
                  { id: 3, name: 'Coordinador Operativo de Obra' },
              ];

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedProjectId, setSelectedProjectId] = useState('');
    const [selectedUserId, setSelectedUserId] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState({ type: '', message: '' });

    const openModal = () => {
        setFeedback({ type: '', message: '' });
        setSelectedProjectId('');
        setSelectedUserId('');
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (submitting) return;
        setIsModalOpen(false);
    };

    const handleAssignSubmit = async (e) => {
        e.preventDefault();

        if (!selectedProjectId || !selectedUserId) {
            setFeedback({
                type: 'error',
                message: 'Por favor selecciona una obra sin asignar y un encargado disponible.',
            });
            return;
        }

        setSubmitting(true);
        setFeedback({ type: '', message: '' });

        try {
            await axios.post(`/api/v1/projects/${selectedProjectId}/assignments`, {
                user_id: Number(selectedUserId),
                project_role: 'encargado_proyecto',
            });

            setFeedback({
                type: 'success',
                message: 'Encargado asignado correctamente a la obra.',
            });

            setTimeout(() => {
                setIsModalOpen(false);
                router.reload({ only: ['stats', 'unassignedProjects'] });
            }, 900);
        } catch (error) {
            const errorMsg =
                error.response?.data?.message ||
                'No se pudo completar la asignación. Verifica tu sesión o los datos seleccionados.';
            setFeedback({
                type: 'error',
                message: errorMsg,
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] p-8 font-sans">
            <div className="max-w-6xl mx-auto">

                {/* Banner superior de permisos */}
                <div className="bg-[#00A896]/10 text-[#00A896] px-4 py-3 rounded-lg mb-8 flex justify-between items-center text-sm font-medium border border-[#00A896]/20">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#00A896]"></div>
                        <span>Vista según permisos: Dirección de Operaciones</span>
                    </div>
                    <Link href="/" className="text-xs font-semibold underline hover:text-teal-800">
                        ← Volver al Panel Global
                    </Link>
                </div>

                {/* Encabezado y botón exclusivo */}
                <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4 mb-8">
                    <div>
                        <h2 className="text-sm font-bold text-[#00A896] tracking-wider mb-1">VISTA GENERAL</h2>
                        <h1 className="text-4xl font-extrabold text-[#0B192C] mb-2">Dashboard de operaciones</h1>
                        <p className="text-gray-500">Todo lo que ocurre en tus proyectos, en un solo lugar.</p>
                    </div>
                    <button
                        type="button"
                        onClick={openModal}
                        className="bg-[#6D28D9] hover:bg-violet-800 text-white px-6 py-3 rounded-xl font-medium shadow-md transition-colors flex items-center gap-2 self-start sm:self-auto"
                    >
                        <span>+</span> Asignar encargado
                    </button>
                </div>

                {/* Grid de Métricas */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-[#00A896]/5 rounded-bl-full -mr-4 -mt-4"></div>
                        <span className="block text-sm font-semibold text-gray-500 mb-2">Obras totales</span>
                        <span className="block text-5xl font-bold text-[#0B192C] mb-2">{data.total_obras}</span>
                        <span className="text-sm text-gray-400">+12% vs. mes anterior</span>
                    </div>

                    <div className="bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-gray-50 rounded-bl-full -mr-4 -mt-4"></div>
                        <span className="block text-sm font-semibold text-gray-500 mb-2">En curso</span>
                        <span className="block text-5xl font-bold text-[#0B192C] mb-2">{data.en_curso}</span>
                        <span className="text-sm text-gray-400">50% del portafolio</span>
                    </div>

                    <div className="bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-[#6D28D9]/5 rounded-bl-full -mr-4 -mt-4"></div>
                        <span className="block text-sm font-semibold text-gray-500 mb-2">Sin encargado</span>
                        <span className="block text-5xl font-bold text-[#0B192C] mb-2">{data.sin_encargado}</span>
                        <span className="text-sm text-[#6D28D9] font-medium">Requieren atención</span>
                    </div>

                    <div className="bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-24 h-24 bg-gray-50 rounded-bl-full -mr-4 -mt-4"></div>
                        <span className="block text-sm font-semibold text-gray-500 mb-2">Pausadas</span>
                        <span className="block text-5xl font-bold text-[#0B192C] mb-2">{data.pausadas}</span>
                        <span className="text-sm text-gray-400">-1 vs. mes anterior</span>
                    </div>
                </div>
            </div>

            {isModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
                    onClick={closeModal}
                >
                    <div
                        className="bg-[#FFFFFF] w-full max-w-lg rounded-2xl shadow-xl border border-gray-100 p-6 sm:p-8 text-[#0B192C]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between mb-6">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-[#6D28D9]">
                                    Dirección de Operaciones
                                </span>
                                <h3 className="text-2xl font-extrabold text-[#0B192C] mt-0.5">
                                    Asignar encargado de proyecto
                                </h3>
                                <p className="text-sm text-gray-500 mt-1">
                                    Selecciona la obra pendiente y el responsable que llevará su control documental y Kanban.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeModal}
                                className="text-gray-400 hover:text-[#0B192C] p-1 rounded-lg transition-colors"
                                aria-label="Cerrar modal"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleAssignSubmit} className="space-y-5">
                            <div>
                                <label
                                    htmlFor="unassigned-project"
                                    className="block text-sm font-semibold text-[#0B192C] mb-2"
                                >
                                    Obra sin asignar
                                </label>
                                <select
                                    id="unassigned-project"
                                    value={selectedProjectId}
                                    onChange={(e) => setSelectedProjectId(e.target.value)}
                                    required
                                    className="w-full rounded-xl border border-gray-300 bg-[#FFFFFF] px-4 py-2.5 text-sm text-[#0B192C] focus:border-[#00A896] focus:outline-none focus:ring-2 focus:ring-[#00A896]"
                                >
                                    <option value="" disabled>
                                        Selecciona una obra sin asignar...
                                    </option>
                                    {projectsList.map((project) => (
                                        <option key={project.id} value={project.id}>
                                            {project.code ? `${project.code} - ${project.name}` : project.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label
                                    htmlFor="available-manager"
                                    className="block text-sm font-semibold text-[#0B192C] mb-2"
                                >
                                    Encargado disponible
                                </label>
                                <select
                                    id="available-manager"
                                    value={selectedUserId}
                                    onChange={(e) => setSelectedUserId(e.target.value)}
                                    required
                                    className="w-full rounded-xl border border-gray-300 bg-[#FFFFFF] px-4 py-2.5 text-sm text-[#0B192C] focus:border-[#00A896] focus:outline-none focus:ring-2 focus:ring-[#00A896]"
                                >
                                    <option value="" disabled>
                                        Selecciona un encargado disponible...
                                    </option>
                                    {managersList.map((manager) => (
                                        <option key={manager.id} value={manager.id}>
                                            {manager.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {feedback.message && (
                                <div
                                    className={`p-3 rounded-xl text-xs font-medium border ${
                                        feedback.type === 'success'
                                            ? 'bg-teal-50 text-[#00A896] border-[#00A896]/30'
                                            : 'bg-red-50 text-red-700 border-red-200'
                                    }`}
                                >
                                    {feedback.message}
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={submitting}
                                    className="px-5 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="bg-[#00A896] hover:bg-teal-700 text-white px-6 py-2.5 rounded-xl text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
                                >
                                    {submitting ? 'Guardando...' : 'Guardar asignación'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
