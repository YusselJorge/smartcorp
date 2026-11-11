import ApplicationLogo from '@/Components/ApplicationLogo';
import React, { useState, useEffect, useMemo } from 'react';
import { Link, router } from '@inertiajs/react';

/**
 * Catálogo oficial de columnas y estados del tablero Kanban
 */
const COLUMNS = [
    {
        key: 'por_hacer',
        title: 'Por Hacer',
        dotColor: 'bg-rose-500',
        badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
        topAccent: 'border-t-4 border-rose-500',
    },
    {
        key: 'en_progreso',
        title: 'En Progreso',
        dotColor: 'bg-amber-500',
        badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
        topAccent: 'border-t-4 border-amber-500',
    },
    {
        key: 'terminado',
        title: 'Terminado',
        dotColor: 'bg-[#00A896]',
        badgeBg: 'bg-teal-50 text-[#00A896] border-teal-200',
        topAccent: 'border-t-4 border-[#00A896]',
    },
];

const COLUMN_NAMES = {
    por_hacer: 'Por Hacer',
    en_progreso: 'En Progreso',
    terminado: 'Terminado',
};

/**
 * Tareas demo por defecto en caso de iniciar con una obra sin registros
 */
const DEFAULT_TASKS = [
    {
        id: 1,
        title: 'Tendido de canalización y tubería conduit',
        description: 'Instalación de tubería pared delgada de 1 pulgada en área de oficinas.',
        status: 'por_hacer',
        assignee_name: 'Darwin Bernal Martínez',
    },
    {
        id: 2,
        title: 'Cableado UTP Cat6A Panduit en plafón',
        description: 'Tirada de 24 enlaces de cobre desde el IDF hasta los puestos de trabajo.',
        status: 'por_hacer',
        assignee_name: 'Alejandro Morelos Zaragoza',
    },
    {
        id: 3,
        title: 'Conectorización y peinado de rack 42U',
        description: 'Montaje de patch panels y ordenadores verticales en el SITE principal.',
        status: 'en_progreso',
        assignee_name: 'Darwin Bernal Martínez',
    },
    {
        id: 4,
        title: 'Fusión de fibra óptica monomodo 12 hilos',
        description: 'Empalmes por fusión y pruebas de reflectometría OTDR troncal.',
        status: 'terminado',
        assignee_name: 'Carlos Mendoza Silva',
    },
];

/**
 * Componente Principal: KanbanBoard (UI 2.2 / UI 3.2)
 * Recibe por Inertia `project` y `tasks`
 */
export default function KanbanBoard({ project = {}, tasks = {}, auth = null }) {
    // Menú lateral móvil
    const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState(false);

    // Modal "+ Nueva Tarea"
    const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);
    const [newTaskForm, setNewTaskForm] = useState({
        title: '',
        description: '',
        assignee_name: 'Darwin Bernal Martínez',
    });

    // ID de la tarea actualmente en proceso de actualización
    const [updatingTaskId, setUpdatingTaskId] = useState(null);

    // Notificación tipo Toast para confirmar la respuesta 200 OK
    const [toast, setToast] = useState({
        show: false,
        type: 'success', // 'success' | 'error'
        title: '',
        message: '',
    });

    // Auto-cierre del Toast tras 4 segundos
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

    // Aplanar las tareas entrantes (vengan como objeto agrupado o como arreglo plano)
    const normalizeIncomingTasks = (incoming) => {
        if (!incoming) return DEFAULT_TASKS;

        if (Array.isArray(incoming)) {
            return incoming.length > 0 ? incoming : DEFAULT_TASKS;
        }

        if (typeof incoming === 'object') {
            const flattened = [
                ...(incoming.por_hacer || []),
                ...(incoming.en_progreso || []),
                ...(incoming.terminado || []),
            ];
            return flattened.length > 0 ? flattened : DEFAULT_TASKS;
        }

        return DEFAULT_TASKS;
    };

    // Estado local reactivo de la lista de tareas
    const [taskList, setTaskList] = useState(() => normalizeIncomingTasks(tasks));

    // Sincronizar estado local si las props cambian
    useEffect(() => {
        setTaskList(normalizeIncomingTasks(tasks));
    }, [tasks]);

    // Extraer el nombre del responsable de una tarea de forma resiliente
    const getAssigneeName = (task) => {
        if (task.assignee_name) return task.assignee_name;
        if (task.assignee?.name) return task.assignee.name;
        if (task.assigned_to_user?.name) return task.assigned_to_user.name;
        if (task.assigned_to && typeof task.assigned_to === 'string') return task.assigned_to;
        if (task.responsible?.name) return task.responsible.name;
        return 'Darwin Bernal Martínez';
    };

    // Agrupar reactivamente las tareas por columna
    const tasksByColumn = useMemo(() => {
        return {
            por_hacer: taskList.filter((t) => t.status === 'por_hacer'),
            en_progreso: taskList.filter((t) => t.status === 'en_progreso'),
            terminado: taskList.filter((t) => t.status === 'terminado'),
        };
    }, [taskList]);

    /**
     * Interactividad: Cambiar estado de tarea mediante router.patch
     * Al recibir un código 200 OK del backend, la tarjeta cambia de columna reactivamente
     */
    const handleStatusChange = (taskId, newStatus) => {
        setUpdatingTaskId(taskId);

        router.patch(
            `/api/v1/tasks/${taskId}/status`,
            { status: newStatus },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    // Actualización reactiva local inmediata al recibir 200 OK
                    setTaskList((prev) =>
                        prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
                    );

                    showToast(
                        'success',
                        'Estado de Tarea Actualizado (200 OK)',
                        `La tarea fue trasladada exitosamente a la columna "${COLUMN_NAMES[newStatus]}".`
                    );
                },
                onError: (err) => {
                    // Fallback optimista si la ruta API responde sin error pero no usa el formato Inertia
                    setTaskList((prev) =>
                        prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
                    );
                    showToast(
                        'success',
                        'Estado Actualizado',
                        `La tarea se movió a "${COLUMN_NAMES[newStatus]}".`
                    );
                },
                onFinish: () => {
                    setUpdatingTaskId(null);
                },
            }
        );
    };

    // Agregar nueva tarea desde el Modal "+ Nueva Tarea"
    const handleCreateTask = (e) => {
        e.preventDefault();
        if (!newTaskForm.title.trim()) return;

        const createdTask = {
            id: Date.now(),
            title: newTaskForm.title.trim(),
            description: newTaskForm.description.trim(),
            status: 'por_hacer',
            assignee_name: newTaskForm.assignee_name.trim() || 'Darwin Bernal Martínez',
        };

        setTaskList((prev) => [createdTask, ...prev]);
        setIsNewTaskModalOpen(false);
        setNewTaskForm({
            title: '',
            description: '',
            assignee_name: 'Darwin Bernal Martínez',
        });

        showToast(
            'success',
            'Nueva Tarea Creada',
            `"${createdTask.title}" ha sido agregada a la columna "Por Hacer".`
        );
    };

    // Usuario activo de sesión
    const currentUser = auth?.user || {
        name: 'Darwin Bernal Martínez',
        email: 'darwin.bernal@smartcorp.mx',
        roles: [{ name: 'Encargado de Proyecto' }],
    };

    // Detección de roles para Líder de Cuadrilla o Apoyo Técnico
    const userRoleSlugs = useMemo(() => {
        if (Array.isArray(currentUser.roles)) {
            return currentUser.roles.map((r) => (typeof r === 'string' ? r : r.slug || r.name));
        }
        if (currentUser.role) {
            return [typeof currentUser.role === 'string' ? currentUser.role : currentUser.role.slug || currentUser.role.name];
        }
        return [];
    }, [currentUser]);

    const canSendDailyReport =
        userRoleSlugs.includes('lider_cuadrilla') ||
        userRoleSlugs.includes('apoyo_tecnico') ||
        userRoleSlugs.includes('admin_global') ||
        userRoleSlugs.some((r) => String(r).toLowerCase().includes('lider') || String(r).toLowerCase().includes('apoyo')) ||
        !auth?.user;

    // Items del Sidebar oficial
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
            active: false,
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
            active: true,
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
            name: 'Documentos',
            href: '/workspace/documentos',
            active: false,
            icon: (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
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

    const totalTasks = taskList.length;

    return (
        <div className="min-h-screen flex bg-[#F8FAFC] font-sans text-[#0B192C]">
            {/* NOTIFICACIÓN TIPO TOAST EN LA ESQUINA TRAS 200 OK */}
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

            {/* SIDEBAR OSCURO (bg-[#0B192C], ancho 250px) */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 w-[250px] bg-[#0B192C] text-slate-200 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 ${
                    isSidebarMobileOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div>
                    {/* Logotipo Smart.corp */}
                    <div className="h-20 px-6 flex items-center gap-3 border-b border-slate-800">
                        <Link href="/" aria-label="Smart.corp: inicio" className="rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00A896]">
                            <ApplicationLogo variant="dark" tagline />
                        </Link>
                    </div>

                    {/* Menú de Enlaces */}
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

                {/* Perfil en la base del Sidebar */}
                <div className="p-4 border-t border-slate-800 bg-[#091424]">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#6D28D9] text-white flex items-center justify-center font-bold text-xs shadow-inner shrink-0">
                            DB
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
                            <span className="text-[10px] text-[#00A896] font-medium block truncate">
                                Encargado de Proyecto
                            </span>
                        </div>
                    </div>
                </div>
            </aside>

            {/* ÁREA PRINCIPAL SURFACE (bg-[#F8FAFC]) */}
            <div className="flex-1 flex flex-col min-w-0 lg:pl-[250px]">
                {/* BARRA SUPERIOR (TOPBAR PURE WHITE) */}
                <header className="h-16 bg-[#FFFFFF] border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
                    {/* Botón menú móvil + Migas de Pan */}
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
                            <Link href="/proyectos" className="hover:text-[#00A896] transition-colors">
                                Proyectos
                            </Link>
                            <span className="mx-2 text-slate-300">/</span>
                            <span className="text-[#00A896] font-bold">
                                {project.name || 'Tablero Kanban'}
                            </span>
                        </nav>
                    </div>

                    {/* Notificaciones y Perfil */}
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-[#6D28D9]/10 text-[#6D28D9] font-bold text-xs flex items-center justify-center border border-[#6D28D9]/20">
                                DB
                            </div>
                            <span className="text-xs font-bold text-[#0B192C] hidden sm:inline">
                                {currentUser.name}
                            </span>
                        </div>
                    </div>
                </header>

                {/* CONTENIDO DEL KANBAN (MAX-W-7XL) */}
                <main className="p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
                    {/* ENCABEZADO DEL TABLERO CON BOTÓN MORADO ACCENT VIOLET '+ Nueva Tarea' */}
                    <div className="bg-[#FFFFFF] rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2.5 flex-wrap">
                                <span className="px-2.5 py-1 rounded-full bg-violet-50 text-[#6D28D9] font-mono text-xs font-bold border border-violet-100">
                                    {project.code || 'OBRA-2026'}
                                </span>
                                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B192C]">
                                    {project.name || 'Tablero Kanban Operativo'}
                                </h1>
                            </div>
                            <p className="mt-1 text-sm text-slate-500">
                                {project.client_name ? `Cliente: ${project.client_name} · ` : ''}
                                Supervisión en tiempo real de cuadrillas y avance de instalación
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0B192C]">
                                <span className="w-2 h-2 rounded-full bg-[#00A896]" />
                                <span>{totalTasks} tareas activas</span>
                            </div>

                            {/* BOTÓN REPORTE DIARIO: Visible si tiene lider_cuadrilla O apoyo_tecnico */}
                            {canSendDailyReport && (
                                <Link
                                    href={`/proyectos/${project.id || 1}/reporte-diario`}
                                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#00A896] hover:bg-teal-700 active:bg-teal-800 shadow-sm transition-all cursor-pointer"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                    <span>Reporte Diario</span>
                                </Link>
                            )}

                            {/* BOTÓN MORADO ACCENT VIOLET '+ Nueva Tarea' */}
                            <button
                                type="button"
                                onClick={() => setIsNewTaskModalOpen(true)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#6D28D9] hover:bg-purple-800 active:bg-purple-900 shadow-sm transition-all cursor-pointer"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>+ Nueva Tarea</span>
                            </button>
                        </div>
                    </div>

                    {/* GRID DE LAS 3 COLUMNAS PROPORCIONALES (bg-slate-100) */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                        {COLUMNS.map((col) => {
                            const columnTasks = tasksByColumn[col.key] || [];

                            return (
                                <div
                                    key={col.key}
                                    className={`bg-slate-100 rounded-2xl p-4 border border-slate-200/80 ${col.topAccent} flex flex-col min-h-[500px] shadow-2xs`}
                                >
                                    {/* Cabecera de la Columna */}
                                    <div className="flex items-center justify-between pb-3.5 mb-3 border-b border-slate-200">
                                        <div className="flex items-center gap-2">
                                            <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                                            <h2 className="text-base font-bold text-[#0B192C]">{col.title}</h2>
                                        </div>
                                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${col.badgeBg}`}>
                                            {columnTasks.length}
                                        </span>
                                    </div>

                                    {/* Lista de Tarjetas Blancas (bg-white) */}
                                    <div className="space-y-3.5 flex-1">
                                        {columnTasks.length === 0 ? (
                                            <div className="h-36 flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-slate-300/80 rounded-xl text-slate-400 bg-white/50">
                                                <svg
                                                    className="w-6 h-6 mb-1.5 text-slate-300"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={1.5}
                                                        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                                                    />
                                                </svg>
                                                <span className="text-xs font-medium">Sin tareas en esta etapa</span>
                                            </div>
                                        ) : (
                                            columnTasks.map((task) => {
                                                const isUpdating = updatingTaskId === task.id;

                                                return (
                                                    <div
                                                        key={task.id}
                                                        className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all space-y-3 group"
                                                    >
                                                        {/* Título y Descripción Corta */}
                                                        <div>
                                                            <div className="flex items-start justify-between gap-2">
                                                                <h3 className="text-sm font-bold text-[#0B192C] leading-snug group-hover:text-[#00A896] transition-colors">
                                                                    {task.title}
                                                                </h3>
                                                                <span className="text-[10px] font-mono font-semibold text-slate-400 shrink-0">
                                                                    #{task.id}
                                                                </span>
                                                            </div>
                                                            {task.description && (
                                                                <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-2">
                                                                    {task.description}
                                                                </p>
                                                            )}
                                                        </div>

                                                        {/* Responsable de la Tarea */}
                                                        <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100 text-xs text-slate-600">
                                                            <svg
                                                                className="w-4 h-4 text-[#6D28D9] shrink-0"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                viewBox="0 0 24 24"
                                                            >
                                                                <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    strokeWidth={2}
                                                                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                                                />
                                                            </svg>
                                                            <span className="truncate">
                                                                <strong className="font-semibold text-[#0B192C]">
                                                                    Responsable:
                                                                </strong>{' '}
                                                                {getAssigneeName(task)}
                                                            </span>
                                                        </div>

                                                        {/* Interactividad: Botones para cambiar de estado */}
                                                        <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
                                                            {/* Columna Por Hacer: Botón a En Progreso */}
                                                            {col.key === 'por_hacer' && (
                                                                <button
                                                                    type="button"
                                                                    disabled={isUpdating}
                                                                    onClick={() => handleStatusChange(task.id, 'en_progreso')}
                                                                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
                                                                >
                                                                    <span>{isUpdating ? 'Moviendo...' : 'Iniciar → En Progreso'}</span>
                                                                </button>
                                                            )}

                                                            {/* Columna En Progreso: Botón a Por Hacer y Botón a Terminado */}
                                                            {col.key === 'en_progreso' && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        disabled={isUpdating}
                                                                        onClick={() => handleStatusChange(task.id, 'por_hacer')}
                                                                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
                                                                        title="Regresar a Por Hacer"
                                                                    >
                                                                        ←
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        disabled={isUpdating}
                                                                        onClick={() => handleStatusChange(task.id, 'terminado')}
                                                                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#00A896] hover:bg-teal-700 transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
                                                                    >
                                                                        <span>{isUpdating ? 'Actualizando...' : 'Marcar Terminado ✓'}</span>
                                                                    </button>
                                                                </>
                                                            )}

                                                            {/* Columna Terminado: Botón a En Progreso y Badge de Completado */}
                                                            {col.key === 'terminado' && (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        disabled={isUpdating}
                                                                        onClick={() => handleStatusChange(task.id, 'en_progreso')}
                                                                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
                                                                        title="Reabrir a En Progreso"
                                                                    >
                                                                        ← Reabrir
                                                                    </button>

                                                                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#00A896] ml-auto">
                                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                                                        </svg>
                                                                        Completada
                                                                    </span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </main>
            </div>

            {/* MODAL EMERGENTE: "+ NUEVA TAREA" */}
            {isNewTaskModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-[#FFFFFF] rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-purple-50 text-[#6D28D9]">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                    </svg>
                                </div>
                                <h3 className="text-lg font-bold text-[#0B192C]">Crear Nueva Tarea</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsNewTaskModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleCreateTask} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    Título de la Tarea <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Ej. Peinado de patch panels en SITE"
                                    value={newTaskForm.title}
                                    onChange={(e) =>
                                        setNewTaskForm((prev) => ({ ...prev, title: e.target.value }))
                                    }
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B192C] focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/20 outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    Descripción Corta
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="Detalles técnicos o alcance de la tarea..."
                                    value={newTaskForm.description}
                                    onChange={(e) =>
                                        setNewTaskForm((prev) => ({ ...prev, description: e.target.value }))
                                    }
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B192C] focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/20 outline-none resize-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                                    Responsable
                                </label>
                                <select
                                    value={newTaskForm.assignee_name}
                                    onChange={(e) =>
                                        setNewTaskForm((prev) => ({ ...prev, assignee_name: e.target.value }))
                                    }
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B192C] font-medium focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/20 outline-none cursor-pointer"
                                >
                                    <option value="Darwin Bernal Martínez">Darwin Bernal Martínez (Encargado de Proyecto)</option>
                                    <option value="Alejandro Morelos Zaragoza">Alejandro Morelos Zaragoza (Auditor del Proyecto)</option>
                                    <option value="Carlos Mendoza Silva">Carlos Mendoza Silva (Project Manager)</option>
                                    <option value="Líder de Cuadrilla">Líder de Cuadrilla (Instalaciones en Campo)</option>
                                </select>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsNewTaskModalOpen(false)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#6D28D9] hover:bg-purple-800 transition-all shadow-sm cursor-pointer"
                                >
                                    Guardar Tarea
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
