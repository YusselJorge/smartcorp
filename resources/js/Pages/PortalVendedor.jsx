import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import OperationalLayout from '@/Layouts/OperationalLayout';
import {
    Alert,
    Badge,
    DetailList,
    Dialog,
    EmptyState,
    Field,
    Icon,
    Spinner,
    StatusBadge,
} from '@/Components/UI';
import {
    button,
    danger,
    dangerOutline,
    focusRing,
    formatDate,
    input,
    secondary,
    td,
    th,
    thead,
    tr,
} from '@/Support/ui';

const subtleScrollbar =
    '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full';

const surfaceCard =
    'rounded-2xl border border-slate-200 bg-white shadow-sm';

const LOW_MARGIN_THRESHOLD = 15;

function safeRoute(name, params, fallback) {
    try {
        if (typeof route === 'function') {
            return route(name, params);
        }
    } catch {
        // Fallback cuando Ziggy no está disponible en pruebas aisladas.
    }
    return fallback;
}

function formatCurrency(value) {
    if (value === null || value === undefined || value === '') {
        return 'Por definir';
    }
    const number = Number(value);
    if (Number.isNaN(number)) {
        return '—';
    }
    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(number);
}

function formatPercent(value) {
    if (value === null || value === undefined || value === '') {
        return '—';
    }
    const number = Number(value);
    if (Number.isNaN(number)) {
        return '—';
    }
    return `${number.toFixed(1)}%`;
}

function resolveMargin(project) {
    const hasAmount = project?.amount !== null && project?.amount !== undefined && project?.amount !== '';
    const hasCost =
        project?.estimated_bom_cost !== null &&
        project?.estimated_bom_cost !== undefined &&
        project?.estimated_bom_cost !== '';

    const marginAmount =
        project?.calculated_margin !== null && project?.calculated_margin !== undefined
            ? Number(project.calculated_margin)
            : hasAmount && hasCost
              ? Number(project.amount) - Number(project.estimated_bom_cost)
              : null;

    const marginPct =
        project?.margin_percentage !== null && project?.margin_percentage !== undefined
            ? Number(project.margin_percentage)
            : null;

    return { marginAmount, marginPct };
}

function MarginAlertBadge({ marginPct }) {
    if (marginPct === null || marginPct === undefined || Number.isNaN(Number(marginPct))) {
        return null;
    }
    const pct = Number(marginPct);
    if (pct < 0) {
        return (
            <Badge tone="rose" icon="alert">
                Margen negativo
            </Badge>
        );
    }
    if (pct < LOW_MARGIN_THRESHOLD) {
        return (
            <Badge tone="amber" icon="alert">
                Margen bajo (&lt;{LOW_MARGIN_THRESHOLD}%)
            </Badge>
        );
    }
    return (
        <Badge tone="green" icon="checkCircle">
            Margen saludable
        </Badge>
    );
}

function KpiCard({ label, value, helper, icon, tone = 'teal' }) {
    const toneStyles = {
        teal: 'bg-[#00A896]/10 text-[#00A896]',
        navy: 'bg-[#0B192C]/10 text-[#0B192C]',
        violet: 'bg-[#6D28D9]/10 text-[#6D28D9]',
        amber: 'bg-amber-100 text-amber-700',
    };

    return (
        <div className={`${surfaceCard} flex flex-col justify-between p-5 transition-shadow hover:shadow-md`}>
            <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {label}
                </p>
                <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneStyles[tone] || toneStyles.teal}`}
                >
                    <Icon name={icon} className="h-5 w-5" />
                </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold tabular-nums text-[#0B192C]">
                {value ?? 0}
            </p>
            {helper && (
                <p className="mt-2 truncate text-xs text-slate-500" title={helper}>
                    {helper}
                </p>
            )}
        </div>
    );
}

export default function PortalVendedor({ projects = [], kpis = {} }) {
    const { flash = {}, errors: pageErrors = {} } = usePage().props;

    // Estado de mensajes flash reales y errores globales
    const [flashSuccess, setFlashSuccess] = useState(flash?.success || '');
    const [flashError, setFlashError] = useState(flash?.error || '');

    useEffect(() => {
        setFlashSuccess(flash?.success || '');
        setFlashError(flash?.error || '');
    }, [flash]);

    // Navegación de pestañas y filtros de búsqueda
    const [activeTab, setActiveTab] = useState('bom'); // 'bom' | 'budgets' | 'billing'
    const [searchQuery, setSearchQuery] = useState('');
    const [bomStatusFilter, setBomStatusFilter] = useState('todos');
    const [budgetStatusFilter, setBudgetStatusFilter] = useState('todos');

    // Estado Modal BOM (Pestaña 1)
    const [selectedBomProject, setSelectedBomProject] = useState(null);
    const [bomAction, setBomAction] = useState(null);
    const [localBomCommentError, setLocalBomCommentError] = useState('');
    const bomCommentsRef = useRef(null);

    const bomForm = useForm({
        status: 'autorizado',
        comments: '',
        estimated_bom_cost: '',
        amount: '',
    });

    // Estado Presupuestos Operativos (Pestaña 2)
    const [authorizingBudgetId, setAuthorizingBudgetId] = useState(null);
    const [budgetActionError, setBudgetActionError] = useState('');
    const [rejectingBudget, setRejectingBudget] = useState(null);

    const rejectBudgetForm = useForm({
        status: 'rechazado',
        rejection_reason: '',
    });

    // Estado Pase a Facturación (Pestaña 3)
    const [authorizingMilestone, setAuthorizingMilestone] = useState(null);
    const billingForm = useForm({
        commercial_notes: '',
    });

    // Cálculos reales para KPI #4 y listados derivados
    const portfolioMargin = useMemo(() => {
        const valid = projects.filter(
            (p) =>
                p.margin_percentage !== null &&
                p.margin_percentage !== undefined &&
                !Number.isNaN(Number(p.margin_percentage)),
        );
        if (!valid.length) return null;
        const avg = valid.reduce((acc, p) => acc + Number(p.margin_percentage), 0) / valid.length;
        return Number(avg.toFixed(1));
    }, [projects]);

    const normalizedSearch = searchQuery.trim().toLowerCase();

    const matchesProjectSearch = (project) => {
        if (!normalizedSearch) return true;
        const haystack = [
            project?.code,
            project?.sap_id,
            project?.name,
            project?.client_name,
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        return haystack.includes(normalizedSearch);
    };

    // Datos filtrados Pestaña 1: Proyectos / BOMs
    const filteredBomProjects = useMemo(() => {
        return projects.filter((project) => {
            if (!matchesProjectSearch(project)) return false;
            if (bomStatusFilter === 'todos') return true;
            return (project.commercial_status || 'pendiente') === bomStatusFilter;
        });
    }, [projects, normalizedSearch, bomStatusFilter]);

    // Datos aplanados Pestaña 2: Presupuestos Operativos por proyecto
    const allBudgets = useMemo(() => {
        const rows = [];
        projects.forEach((project) => {
            (project.operational_budgets || []).forEach((budget) => {
                rows.push({ ...budget, project });
            });
        });
        return rows.sort((a, b) => {
            if (a.status === 'pendiente' && b.status !== 'pendiente') return -1;
            if (a.status !== 'pendiente' && b.status === 'pendiente') return 1;
            return b.id - a.id;
        });
    }, [projects]);

    const filteredBudgets = useMemo(() => {
        return allBudgets.filter((budget) => {
            const matchText =
                matchesProjectSearch(budget.project) ||
                (budget.justification || '').toLowerCase().includes(normalizedSearch);
            if (!matchText) return false;
            if (budgetStatusFilter === 'todos') return true;
            return budget.status === budgetStatusFilter;
        });
    }, [allBudgets, normalizedSearch, budgetStatusFilter]);

    // Datos aplanados Pestaña 3: Hitos Validados listos para Pase a Facturación
    const allBillingMilestones = useMemo(() => {
        const rows = [];
        projects.forEach((project) => {
            (project.billing_milestones || []).forEach((milestone) => {
                rows.push({ ...milestone, project });
            });
        });
        return rows.sort((a, b) => b.id - a.id);
    }, [projects]);

    const filteredMilestones = useMemo(() => {
        return allBillingMilestones.filter((milestone) => {
            if (!normalizedSearch) return true;
            return (
                matchesProjectSearch(milestone.project) ||
                (milestone.name || '').toLowerCase().includes(normalizedSearch)
            );
        });
    }, [allBillingMilestones, normalizedSearch]);

    // Manejadores BOM Modal
    const openBomModal = (project) => {
        bomForm.clearErrors();
        setLocalBomCommentError('');
        setBomAction(null);
        bomForm.setData({
            status: 'autorizado',
            comments: project.comments || '',
            estimated_bom_cost: project.estimated_bom_cost ?? '',
            amount: project.amount ?? '',
        });
        setSelectedBomProject(project);
    };

    const closeBomModal = () => {
        if (bomForm.processing) return;
        bomForm.clearErrors();
        setLocalBomCommentError('');
        setBomAction(null);
        setSelectedBomProject(null);
    };

    const submitBomDecision = (decision) => {
        if (!selectedBomProject || bomForm.processing) return;

        if (decision === 'ajustes_solicitados' && !bomForm.data.comments?.trim()) {
            setLocalBomCommentError('Las observaciones son obligatorias para solicitar ajustes al BOM.');
            bomCommentsRef.current?.focus();
            return;
        }

        setLocalBomCommentError('');
        bomForm.clearErrors();
        setBomAction(decision);

        const targetUrl = safeRoute(
            'ventas.bom.authorize',
            selectedBomProject.id,
            `/portal-vendedor/proyectos/${selectedBomProject.id}/bom`,
        );

        bomForm.transform((data) => ({
            status: decision,
            comments: data.comments?.trim() || null,
            estimated_bom_cost: data.estimated_bom_cost === '' ? null : data.estimated_bom_cost,
            amount: data.amount === '' ? null : data.amount,
        }));

        bomForm.post(targetUrl, {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedBomProject(null);
                setBomAction(null);
                bomForm.reset();
            },
            onFinish: () => {
                setBomAction(null);
            },
        });
    };

    // Vista previa de margen en vivo dentro del modal BOM
    const modalLiveMargin = useMemo(() => {
        if (!selectedBomProject) return { marginAmount: null, marginPct: null };
        if (selectedBomProject.commercial_status === 'autorizado') {
            return resolveMargin(selectedBomProject);
        }
        const amt = bomForm.data.amount === '' ? null : Number(bomForm.data.amount);
        const cost =
            bomForm.data.estimated_bom_cost === ''
                ? null
                : Number(bomForm.data.estimated_bom_cost);
        if (amt === null || cost === null || Number.isNaN(amt) || Number.isNaN(cost)) {
            return { marginAmount: null, marginPct: null };
        }
        const diff = amt - cost;
        const pct = amt !== 0 ? (diff / amt) * 100 : null;
        return {
            marginAmount: Math.round(diff * 100) / 100,
            marginPct: pct !== null ? Math.round(pct * 100) / 100 : null,
        };
    }, [selectedBomProject, bomForm.data.amount, bomForm.data.estimated_bom_cost]);

    // Manejadores Presupuestos Operativos
    const handleAuthorizeBudget = (budget) => {
        if (authorizingBudgetId || rejectBudgetForm.processing) return;
        setBudgetActionError('');

        const targetUrl = safeRoute(
            'ventas.budget.authorize',
            budget.id,
            `/portal-vendedor/presupuestos/${budget.id}/autorizar`,
        );

        router.post(
            targetUrl,
            { status: 'autorizado' },
            {
                preserveScroll: true,
                onStart: () => setAuthorizingBudgetId(budget.id),
                onError: (errors) => {
                    const messages = Object.values(errors || {}).flat().filter(Boolean);
                    setBudgetActionError(
                        messages.length
                            ? messages.join(' ')
                            : 'No se pudo autorizar el presupuesto operativo.',
                    );
                },
                onFinish: () => setAuthorizingBudgetId(null),
            },
        );
    };

    const openRejectBudgetModal = (budget) => {
        rejectBudgetForm.clearErrors();
        rejectBudgetForm.reset();
        setRejectingBudget(budget);
    };

    const closeRejectBudgetModal = () => {
        if (rejectBudgetForm.processing) return;
        rejectBudgetForm.clearErrors();
        rejectBudgetForm.reset();
        setRejectingBudget(null);
    };

    const submitRejectBudget = (event) => {
        event.preventDefault();
        if (!rejectingBudget || rejectBudgetForm.processing) return;

        const targetUrl = safeRoute(
            'ventas.budget.authorize',
            rejectingBudget.id,
            `/portal-vendedor/presupuestos/${rejectingBudget.id}/autorizar`,
        );

        rejectBudgetForm.transform((data) => ({
            status: 'rechazado',
            rejection_reason: data.rejection_reason?.trim() || '',
        }));

        rejectBudgetForm.post(targetUrl, {
            preserveScroll: true,
            onSuccess: () => {
                setRejectingBudget(null);
                rejectBudgetForm.reset();
            },
        });
    };

    // Manejadores Pase a Facturación
    const openBillingModal = (milestone) => {
        billingForm.clearErrors();
        billingForm.reset();
        setAuthorizingMilestone(milestone);
    };

    const closeBillingModal = () => {
        if (billingForm.processing) return;
        billingForm.clearErrors();
        billingForm.reset();
        setAuthorizingMilestone(null);
    };

    const submitBillingPass = (event) => {
        event.preventDefault();
        if (!authorizingMilestone || billingForm.processing) return;

        const targetUrl = safeRoute(
            'ventas.billing.authorize',
            authorizingMilestone.id,
            `/portal-vendedor/hitos/${authorizingMilestone.id}/facturacion`,
        );

        billingForm.transform((data) => ({
            commercial_notes: data.commercial_notes?.trim() || null,
        }));

        billingForm.post(targetUrl, {
            preserveScroll: true,
            onSuccess: () => {
                setAuthorizingMilestone(null);
                billingForm.reset();
            },
        });
    };

    const tabs = [
        {
            id: 'bom',
            label: 'Márgenes y Listas de Materiales (BOM)',
            shortLabel: 'Márgenes y BOM',
            count: kpis.pending_boms ?? projects.filter((p) => (p.commercial_status || 'pendiente') === 'pendiente').length,
            badgeTone: 'teal',
        },
        {
            id: 'budgets',
            label: 'Presupuestos Operativos',
            shortLabel: 'Presupuestos',
            count: kpis.pending_operational_budgets ?? allBudgets.filter((b) => b.status === 'pendiente').length,
            badgeTone: 'teal',
        },
        {
            id: 'billing',
            label: 'Pase a Facturación (Hitos Validados)',
            shortLabel: 'Pase a Facturación',
            count: kpis.pending_billing_milestones ?? allBillingMilestones.length,
            badgeTone: 'violet',
        },
    ];

    const pageErrorMessages = Object.values(pageErrors || {}).flat().filter(Boolean);

    return (
        <OperationalLayout
            title="Portal del Vendedor"
            breadcrumbParent="Comercial"
            eyebrow="UI 1.2 · ÁREA COMERCIAL"
            description="Revisión de márgenes BOM, autorización de presupuestos operativos y pase a facturación de hitos validados."
            shellClassName="bg-[#F8FAFC]"
        >
            {/* Mensajes flash reales del backend */}
            {flashSuccess && (
                <Alert tone="success" onDismiss={() => setFlashSuccess('')}>
                    {flashSuccess}
                </Alert>
            )}
            {flashError && (
                <Alert tone="error" onDismiss={() => setFlashError('')}>
                    {flashError}
                </Alert>
            )}
            {budgetActionError && (
                <Alert tone="error" onDismiss={() => setBudgetActionError('')}>
                    {budgetActionError}
                </Alert>
            )}
            {pageErrorMessages.length > 0 && !selectedBomProject && !rejectingBudget && !authorizingMilestone && (
                <Alert tone="error">{pageErrorMessages.join(' ')}</Alert>
            )}

            {/* 4 Tarjetas KPI superiores */}
            <section
                aria-label="Indicadores comerciales"
                className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4"
            >
                <KpiCard
                    label="BOMs por autorizar"
                    value={kpis.pending_boms ?? 0}
                    icon="document"
                    tone="teal"
                    helper={`${kpis.boms_requiring_adjustments ?? 0} con ajustes · ${kpis.authorized_boms ?? 0} autorizados`}
                />
                <KpiCard
                    label="Presupuestos pendientes"
                    value={kpis.pending_operational_budgets ?? 0}
                    icon="box"
                    tone="amber"
                    helper={`${kpis.authorized_operational_budgets ?? 0} autorizados · ${kpis.rejected_operational_budgets ?? 0} rechazados`}
                />
                <KpiCard
                    label="Hitos listos para facturar"
                    value={kpis.pending_billing_milestones ?? 0}
                    icon="receipt"
                    tone="violet"
                    helper={`${kpis.authorized_billing_milestones ?? 0} emitidos · ${formatCurrency(kpis.authorized_billing_amount ?? 0)}`}
                />
                <KpiCard
                    label="Margen promedio del portafolio (%)"
                    value={portfolioMargin !== null ? `${portfolioMargin.toFixed(1)}%` : '—'}
                    icon="chart"
                    tone={portfolioMargin !== null && portfolioMargin < LOW_MARGIN_THRESHOLD ? 'amber' : 'navy'}
                    helper={
                        portfolioMargin !== null
                            ? `Margen acumulado: ${formatCurrency(kpis.total_calculated_margin ?? 0)}`
                            : 'Sin montos y costos completos'
                    }
                />
            </section>

            {/* Contenedor Principal de Pestañas */}
            <div className={`${surfaceCard} overflow-hidden`}>
                {/* Barra de pestañas + buscador */}
                <div className="border-b border-slate-200 px-4 pt-3 sm:px-6">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div
                            role="tablist"
                            aria-label="Secciones del Portal del Vendedor"
                            className={`flex gap-2 overflow-x-auto pb-0 ${subtleScrollbar}`}
                        >
                            {tabs.map((tab) => {
                                const isActive = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        id={`tab-${tab.id}`}
                                        role="tab"
                                        type="button"
                                        aria-selected={isActive}
                                        aria-controls={`tabpanel-${tab.id}`}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`group relative flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold transition-colors ${focusRing} ${
                                            isActive
                                                ? 'border-[#00A896] text-[#0B192C]'
                                                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                                        }`}
                                    >
                                        <span>{tab.label}</span>
                                        <span
                                            className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                                                isActive
                                                    ? tab.badgeTone === 'violet'
                                                        ? 'bg-[#6D28D9]/10 text-[#6D28D9]'
                                                        : 'bg-[#00A896]/15 text-[#007f72]'
                                                    : 'bg-slate-100 text-slate-600'
                                            }`}
                                        >
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Buscador y filtros por pestaña */}
                        <div className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center lg:pb-2">
                            <div className="relative w-full sm:w-64">
                                <Icon
                                    name="search"
                                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                                />
                                <input
                                    type="search"
                                    aria-label="Buscar por proyecto, SAP o cliente"
                                    placeholder="Buscar proyecto, SAP o cliente…"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className={`${input} pl-9 py-1.5 text-xs`}
                                />
                            </div>

                            {activeTab === 'bom' && (
                                <select
                                    aria-label="Filtrar estado BOM"
                                    value={bomStatusFilter}
                                    onChange={(e) => setBomStatusFilter(e.target.value)}
                                    className={`${input} py-1.5 text-xs sm:w-44`}
                                >
                                    <option value="todos">Todos los estados</option>
                                    <option value="pendiente">Por autorizar</option>
                                    <option value="ajustes_solicitados">Ajustes solicitados</option>
                                    <option value="autorizado">Autorizados</option>
                                </select>
                            )}

                            {activeTab === 'budgets' && (
                                <select
                                    aria-label="Filtrar estado de presupuestos"
                                    value={budgetStatusFilter}
                                    onChange={(e) => setBudgetStatusFilter(e.target.value)}
                                    className={`${input} py-1.5 text-xs sm:w-44`}
                                >
                                    <option value="todos">Todos los estados</option>
                                    <option value="pendiente">Pendientes</option>
                                    <option value="autorizado">Autorizados</option>
                                    <option value="rechazado">Rechazados</option>
                                </select>
                            )}
                        </div>
                    </div>
                </div>

                {/* ========================================================= */}
                {/* PESTAÑA 1: MÁRGENES Y LISTAS DE MATERIALES (BOM)          */}
                {/* ========================================================= */}
                {activeTab === 'bom' && (
                    <div
                        id="tabpanel-bom"
                        role="tabpanel"
                        aria-labelledby="tab-bom"
                        className="p-4 sm:p-6"
                    >
                        {filteredBomProjects.length > 0 ? (
                            <>
                                {/* Tabla Desktop */}
                                <div className={`hidden overflow-x-auto rounded-xl border border-slate-200 md:block ${subtleScrollbar}`}>
                                    <table className="w-full min-w-full text-left text-sm">
                                        <caption className="sr-only">
                                            Márgenes y listas de materiales por proyecto
                                        </caption>
                                        <thead>
                                            <tr className={thead}>
                                                <th scope="col" className={th}>Proyecto</th>
                                                <th scope="col" className={th}>Cliente</th>
                                                <th scope="col" className={`${th} text-right`}>Monto Cotizado</th>
                                                <th scope="col" className={`${th} text-right`}>Costo BOM</th>
                                                <th scope="col" className={th}>Margen ($ y %)</th>
                                                <th scope="col" className={th}>Estado</th>
                                                <th scope="col" className={`${th} text-right`}>Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredBomProjects.map((project) => {
                                                const { marginAmount, marginPct } = resolveMargin(project);
                                                const requestsCount = project.material_requests?.length || 0;
                                                const itemsCount = (project.material_requests || []).reduce(
                                                    (sum, req) => sum + (req.material_request_items?.length || 0),
                                                    0,
                                                );
                                                const statusKey = project.commercial_status || 'pendiente';
                                                const isLowMargin =
                                                    marginPct !== null && Number(marginPct) < LOW_MARGIN_THRESHOLD;

                                                return (
                                                    <tr key={project.id} className={tr}>
                                                        <td className={td}>
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <span className="font-mono text-xs font-bold text-[#0B192C]">
                                                                    {project.sap_id ? `SAP ${project.sap_id}` : project.code}
                                                                </span>
                                                                {project.sap_id && (
                                                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                                                                        {project.code}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="mt-0.5 font-semibold text-slate-900">
                                                                {project.name}
                                                            </p>
                                                            <p className="mt-0.5 text-xs text-slate-500">
                                                                {requestsCount} {requestsCount === 1 ? 'lista' : 'listas'} · {itemsCount}{' '}
                                                                {itemsCount === 1 ? 'partida' : 'partidas'}
                                                            </p>
                                                        </td>
                                                        <td className={`${td} font-medium text-slate-700`}>
                                                            {project.client_name || '—'}
                                                        </td>
                                                        <td className={`${td} text-right font-semibold tabular-nums text-[#0B192C]`}>
                                                            {formatCurrency(project.amount)}
                                                        </td>
                                                        <td className={`${td} text-right font-medium tabular-nums text-slate-700`}>
                                                            {formatCurrency(project.estimated_bom_cost)}
                                                        </td>
                                                        <td className={td}>
                                                            {marginAmount !== null && marginPct !== null ? (
                                                                <div className="space-y-1">
                                                                    <div className="flex items-baseline gap-1.5">
                                                                        <span
                                                                            className={`font-bold tabular-nums ${
                                                                                marginPct < 0
                                                                                    ? 'text-rose-700'
                                                                                    : isLowMargin
                                                                                      ? 'text-amber-700'
                                                                                      : 'text-[#007f72]'
                                                                            }`}
                                                                        >
                                                                            {formatCurrency(marginAmount)}
                                                                        </span>
                                                                        <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                                                            ({formatPercent(marginPct)})
                                                                        </span>
                                                                    </div>
                                                                    <MarginAlertBadge marginPct={marginPct} />
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs italic text-slate-400">
                                                                    Sin calcular
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className={td}>
                                                            <div className="space-y-1">
                                                                <StatusBadge
                                                                    status={statusKey}
                                                                    label={statusKey === 'pendiente' ? 'Por autorizar' : undefined}
                                                                />
                                                                {project.bom_authorized_by?.name && (
                                                                    <p className="text-[11px] text-slate-500">
                                                                        {project.bom_authorized_by.name}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className={`${td} text-right whitespace-nowrap`}>
                                                            <button
                                                                type="button"
                                                                onClick={() => openBomModal(project)}
                                                                className={`${
                                                                    statusKey === 'autorizado' ? secondary : button
                                                                } text-xs`}
                                                            >
                                                                <Icon name="eye" className="h-4 w-4" />
                                                                {statusKey === 'autorizado'
                                                                    ? 'Ver partidas BOM'
                                                                    : 'Revisar BOM'}
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Tarjetas Móvil */}
                                <div className="space-y-3 md:hidden">
                                    {filteredBomProjects.map((project) => {
                                        const { marginAmount, marginPct } = resolveMargin(project);
                                        const statusKey = project.commercial_status || 'pendiente';
                                        const itemsCount = (project.material_requests || []).reduce(
                                            (sum, req) => sum + (req.material_request_items?.length || 0),
                                            0,
                                        );

                                        return (
                                            <article
                                                key={project.id}
                                                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="font-mono text-xs font-bold text-[#007f72]">
                                                            {project.sap_id ? `SAP ${project.sap_id}` : project.code}
                                                        </p>
                                                        <h3 className="text-sm font-bold text-[#0B192C]">
                                                            {project.name}
                                                        </h3>
                                                        <p className="text-xs text-slate-500">
                                                            {project.client_name} · {itemsCount} partidas BOM
                                                        </p>
                                                    </div>
                                                    <StatusBadge
                                                        status={statusKey}
                                                        label={statusKey === 'pendiente' ? 'Por autorizar' : undefined}
                                                    />
                                                </div>

                                                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                                                    <div>
                                                        <span className="text-slate-500 block">Monto cotizado</span>
                                                        <span className="font-bold text-[#0B192C] tabular-nums">
                                                            {formatCurrency(project.amount)}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-slate-500 block">Costo BOM</span>
                                                        <span className="font-semibold text-slate-800 tabular-nums">
                                                            {formatCurrency(project.estimated_bom_cost)}
                                                        </span>
                                                    </div>
                                                    <div className="col-span-2 pt-1 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                                                        <div>
                                                            <span className="text-slate-500 mr-1.5">Margen:</span>
                                                            <span className="font-bold text-[#0B192C] tabular-nums">
                                                                {marginAmount !== null
                                                                    ? `${formatCurrency(marginAmount)} (${formatPercent(marginPct)})`
                                                                    : 'Sin calcular'}
                                                            </span>
                                                        </div>
                                                        <MarginAlertBadge marginPct={marginPct} />
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => openBomModal(project)}
                                                    className={`${statusKey === 'autorizado' ? secondary : button} w-full text-xs`}
                                                >
                                                    <Icon name="eye" className="h-4 w-4" />
                                                    {statusKey === 'autorizado' ? 'Ver partidas BOM' : 'Revisar BOM'}
                                                </button>
                                            </article>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <EmptyState
                                icon="document"
                                title="No hay BOMs pendientes en esta vista"
                                description={
                                    projects.length > 0
                                        ? 'Ajusta el buscador o el filtro de estado para visualizar otros proyectos.'
                                        : 'Aún no tienes proyectos comerciales asignados para revisión de márgenes y listas de materiales.'
                                }
                            />
                        )}
                    </div>
                )}

                {/* ========================================================= */}
                {/* PESTAÑA 2: PRESUPUESTOS OPERATIVOS                        */}
                {/* ========================================================= */}
                {activeTab === 'budgets' && (
                    <div
                        id="tabpanel-budgets"
                        role="tabpanel"
                        aria-labelledby="tab-budgets"
                        className="p-4 sm:p-6"
                    >
                        {filteredBudgets.length > 0 ? (
                            <div className="grid gap-4 lg:grid-cols-2">
                                {filteredBudgets.map((budget) => {
                                    const projectAmount =
                                        budget.project?.amount !== null && budget.project?.amount !== undefined
                                            ? Number(budget.project.amount)
                                            : null;
                                    const requestedAmount = Number(budget.amount || 0);
                                    const budgetRatio =
                                        projectAmount && projectAmount > 0
                                            ? (requestedAmount / projectAmount) * 100
                                            : null;
                                    const isAuthorizing = authorizingBudgetId === budget.id;
                                    const isPending = budget.status === 'pendiente';

                                    return (
                                        <article
                                            key={budget.id}
                                            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
                                        >
                                            <div className="space-y-3">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="font-mono text-xs font-bold text-[#007f72] bg-[#00A896]/10 px-2 py-0.5 rounded">
                                                                {budget.project?.sap_id
                                                                    ? `SAP ${budget.project.sap_id}`
                                                                    : budget.project?.code}
                                                            </span>
                                                            <span className="text-xs text-slate-400">
                                                                Presupuesto #{budget.id}
                                                            </span>
                                                        </div>
                                                        <h3 className="mt-1 text-base font-bold text-[#0B192C]">
                                                            {budget.project?.name}
                                                        </h3>
                                                        <p className="text-xs text-slate-500">
                                                            Cliente: {budget.project?.client_name || '—'}
                                                        </p>
                                                    </div>
                                                    <StatusBadge status={budget.status} />
                                                </div>

                                                {/* Concepto / Justificación */}
                                                <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5">
                                                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                        Concepto / Justificación
                                                    </p>
                                                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
                                                        {budget.justification}
                                                    </p>
                                                </div>

                                                {/* Monto Solicitado vs. Presupuesto de Venta */}
                                                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                                                    <div className="grid grid-cols-2 gap-3 text-xs">
                                                        <div>
                                                            <span className="text-slate-500 block">
                                                                Monto Solicitado
                                                            </span>
                                                            <span className="mt-0.5 block text-base font-extrabold tabular-nums text-[#0B192C]">
                                                                {formatCurrency(budget.amount)}
                                                            </span>
                                                        </div>
                                                        <div className="text-right">
                                                            <span className="text-slate-500 block">
                                                                Presupuesto de Venta
                                                            </span>
                                                            <span className="mt-0.5 block text-base font-bold tabular-nums text-slate-700">
                                                                {formatCurrency(budget.project?.amount)}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {budgetRatio !== null && (
                                                        <div className="space-y-1 pt-1">
                                                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                                                                <span>Proporción sobre venta cotizada</span>
                                                                <span className={budgetRatio > 35 ? 'text-amber-700' : 'text-[#007f72]'}>
                                                                    {budgetRatio.toFixed(1)}%
                                                                </span>
                                                            </div>
                                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                                <div
                                                                    className={`h-full transition-all ${
                                                                        budgetRatio > 50 ? 'bg-amber-500' : 'bg-[#00A896]'
                                                                    }`}
                                                                    style={{ width: `${Math.min(100, Math.max(0, budgetRatio))}%` }}
                                                                />
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {budget.status === 'rechazado' && budget.rejection_reason && (
                                                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                                                        <strong className="block font-bold">Motivo de rechazo:</strong>
                                                        <p className="mt-0.5 whitespace-pre-wrap">{budget.rejection_reason}</p>
                                                    </div>
                                                )}

                                                {!isPending && budget.authorized_by?.name && (
                                                    <p className="text-xs text-slate-500">
                                                        Resuelto por <strong className="text-slate-700">{budget.authorized_by.name}</strong>{' '}
                                                        el {formatDate(budget.budget_authorized_at, true)}
                                                    </p>
                                                )}
                                            </div>

                                            {isPending && (
                                                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                                                    <button
                                                        type="button"
                                                        disabled={Boolean(authorizingBudgetId) || rejectBudgetForm.processing}
                                                        onClick={() => openRejectBudgetModal(budget)}
                                                        className={`${dangerOutline} text-xs`}
                                                    >
                                                        <Icon name="xCircle" className="h-4 w-4" />
                                                        Rechazar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={Boolean(authorizingBudgetId) || rejectBudgetForm.processing}
                                                        onClick={() => handleAuthorizeBudget(budget)}
                                                        className={`${button} text-xs`}
                                                    >
                                                        {isAuthorizing ? (
                                                            <>
                                                                <Spinner label="Autorizando presupuesto" />
                                                                Autorizando…
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Icon name="checkCircle" className="h-4 w-4" />
                                                                Autorizar Presupuesto
                                                            </>
                                                        )}
                                                    </button>
                                                </div>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        ) : (
                            <EmptyState
                                icon="box"
                                title="No hay presupuestos operativos registrados"
                                description={
                                    allBudgets.length > 0
                                        ? 'No hay presupuestos que coincidan con el filtro seleccionado.'
                                        : 'Las solicitudes de presupuesto operativo asociadas a tus proyectos aparecerán aquí.'
                                }
                            />
                        )}
                    </div>
                )}

                {/* ========================================================= */}
                {/* PESTAÑA 3: PASE A FACTURACIÓN (HITOS VALIDADOS)           */}
                {/* ========================================================= */}
                {activeTab === 'billing' && (
                    <div
                        id="tabpanel-billing"
                        role="tabpanel"
                        aria-labelledby="tab-billing"
                        className="p-4 sm:p-6"
                    >
                        {filteredMilestones.length > 0 ? (
                            <>
                                {/* Tabla Desktop */}
                                <div className={`hidden overflow-x-auto rounded-xl border border-slate-200 md:block ${subtleScrollbar}`}>
                                    <table className="w-full min-w-full text-left text-sm">
                                        <caption className="sr-only">
                                            Hitos validados listos para pase a facturación
                                        </caption>
                                        <thead>
                                            <tr className={thead}>
                                                <th scope="col" className={th}>Proyecto</th>
                                                <th scope="col" className={th}>Hito / Avance validado</th>
                                                <th scope="col" className={th}>Fecha de validación técnica</th>
                                                <th scope="col" className={`${th} text-right`}>Monto a facturar</th>
                                                <th scope="col" className={th}>Estado comercial</th>
                                                <th scope="col" className={`${th} text-right`}>Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredMilestones.map((milestone) => (
                                                <tr key={milestone.id} className={tr}>
                                                    <td className={td}>
                                                        <span className="font-mono text-xs font-bold text-[#0B192C]">
                                                            {milestone.project?.sap_id
                                                                ? `SAP ${milestone.project.sap_id}`
                                                                : milestone.project?.code}
                                                        </span>
                                                        <p className="mt-0.5 font-semibold text-slate-900">
                                                            {milestone.project?.name}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            {milestone.project?.client_name}
                                                        </p>
                                                    </td>
                                                    <td className={td}>
                                                        <p className="font-semibold text-[#0B192C]">
                                                            {milestone.name}
                                                        </p>
                                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                                            <Badge tone="green" icon="shield">
                                                                Avance {formatPercent(milestone.progress_percentage)}
                                                            </Badge>
                                                            {milestone.daily_report?.auditor?.name && (
                                                                <span>
                                                                    Auditado por{' '}
                                                                    <strong className="text-slate-800">
                                                                        {milestone.daily_report.auditor.name}
                                                                    </strong>
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className={`${td} whitespace-nowrap text-xs font-medium text-slate-700`}>
                                                        {formatDate(
                                                            milestone.daily_report?.report_date || milestone.created_at,
                                                        )}
                                                    </td>
                                                    <td className={`${td} text-right font-extrabold tabular-nums text-[#0B192C]`}>
                                                        {formatCurrency(milestone.amount)}
                                                    </td>
                                                    <td className={td}>
                                                        <StatusBadge status={milestone.status} />
                                                    </td>
                                                    <td className={`${td} text-right whitespace-nowrap`}>
                                                        <button
                                                            type="button"
                                                            onClick={() => openBillingModal(milestone)}
                                                            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#5b21b6] ${focusRing}`}
                                                        >
                                                            <Icon name="receipt" className="h-4 w-4" />
                                                            Emitir Pase a Facturación
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Tarjetas Móvil */}
                                <div className="space-y-3 md:hidden">
                                    {filteredMilestones.map((milestone) => (
                                        <article
                                            key={milestone.id}
                                            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="font-mono text-xs font-bold text-[#6D28D9]">
                                                        {milestone.project?.sap_id
                                                            ? `SAP ${milestone.project.sap_id}`
                                                            : milestone.project?.code}
                                                    </p>
                                                    <h3 className="text-sm font-bold text-[#0B192C]">
                                                        {milestone.name}
                                                    </h3>
                                                    <p className="text-xs text-slate-500">
                                                        {milestone.project?.name}
                                                    </p>
                                                </div>
                                                <StatusBadge status={milestone.status} />
                                            </div>

                                            <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                                                <div>
                                                    <span className="text-slate-500 block">Validación técnica</span>
                                                    <span className="font-semibold text-slate-800">
                                                        {formatDate(
                                                            milestone.daily_report?.report_date || milestone.created_at,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-slate-500 block">Monto a facturar</span>
                                                    <span className="font-extrabold text-[#0B192C] tabular-nums">
                                                        {formatCurrency(milestone.amount)}
                                                    </span>
                                                </div>
                                                <div className="col-span-2 flex items-center justify-between pt-1 border-t border-slate-200/70">
                                                    <Badge tone="green" icon="shield">
                                                        Avance {formatPercent(milestone.progress_percentage)}
                                                    </Badge>
                                                    {milestone.daily_report?.auditor?.name && (
                                                        <span className="text-slate-600">
                                                            {milestone.daily_report.auditor.name}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => openBillingModal(milestone)}
                                                className={`inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#5b21b6] ${focusRing}`}
                                            >
                                                <Icon name="receipt" className="h-4 w-4" />
                                                Emitir Pase a Facturación
                                            </button>
                                        </article>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <EmptyState
                                icon="receipt"
                                title="No hay hitos listos para facturar"
                                description={
                                    allBillingMilestones.length > 0
                                        ? 'No hay hitos que coincidan con el término de búsqueda.'
                                        : 'Solo los hitos vinculados a reportes diarios aprobados técnicamente aparecen en esta bandeja para emisión a facturación.'
                                }
                            />
                        )}
                    </div>
                )}
            </div>

            {/* ============================================================= */}
            {/* MODAL 1: DETALLE DE PARTIDAS DEL BOM Y AUTORIZACIÓN           */}
            {/* ============================================================= */}
            <Dialog
                open={Boolean(selectedBomProject)}
                onClose={closeBomModal}
                closeDisabled={bomForm.processing}
                size="xl"
                title={
                    selectedBomProject
                        ? `Lista de Materiales (BOM) · ${selectedBomProject.code}`
                        : ''
                }
                description={
                    selectedBomProject
                        ? `${selectedBomProject.name} · ${selectedBomProject.client_name || 'Sin cliente'}`
                        : ''
                }
                footer={
                    selectedBomProject && selectedBomProject.commercial_status !== 'autorizado' ? (
                        <>
                            <button
                                type="button"
                                disabled={bomForm.processing}
                                onClick={closeBomModal}
                                className={secondary}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                disabled={bomForm.processing}
                                onClick={() => submitBomDecision('ajustes_solicitados')}
                                className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 shadow-sm transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                            >
                                {bomForm.processing && bomAction === 'ajustes_solicitados' ? (
                                    <>
                                        <Spinner label="Solicitando ajustes" />
                                        Solicitando ajustes…
                                    </>
                                ) : (
                                    <>
                                        <Icon name="alert" className="h-4 w-4" />
                                        Solicitar Ajustes
                                    </>
                                )}
                            </button>
                            <button
                                type="button"
                                disabled={bomForm.processing}
                                onClick={() => submitBomDecision('autorizado')}
                                className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#00A896] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#008f80] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                            >
                                {bomForm.processing && bomAction === 'autorizado' ? (
                                    <>
                                        <Spinner label="Autorizando BOM" />
                                        Autorizando BOM…
                                    </>
                                ) : (
                                    <>
                                        <Icon name="checkCircle" className="h-4 w-4" />
                                        Autorizar BOM
                                    </>
                                )}
                            </button>
                        </>
                    ) : (
                        <button type="button" onClick={closeBomModal} className={secondary}>
                            Cerrar
                        </button>
                    )
                }
            >
                {selectedBomProject && (
                    <div className="space-y-6">
                        {/* Errores de validación del backend */}
                        {Object.keys(bomForm.errors).length > 0 && (
                            <Alert tone="error">
                                {Object.values(bomForm.errors).flat().join(' ')}
                            </Alert>
                        )}

                        {/* Resumen Comercial del Proyecto */}
                        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <StatusBadge
                                        status={selectedBomProject.commercial_status || 'pendiente'}
                                        label={
                                            (selectedBomProject.commercial_status || 'pendiente') === 'pendiente'
                                                ? 'Por autorizar'
                                                : undefined
                                        }
                                    />
                                    <MarginAlertBadge marginPct={modalLiveMargin.marginPct} />
                                </div>
                                {selectedBomProject.bom_authorized_by?.name && (
                                    <span className="text-xs text-slate-500">
                                        Última revisión: <strong>{selectedBomProject.bom_authorized_by.name}</strong>{' '}
                                        ({formatDate(selectedBomProject.bom_authorized_at, true)})
                                    </span>
                                )}
                            </div>

                            {selectedBomProject.commercial_status === 'autorizado' ? (
                                <DetailList
                                    columns={3}
                                    items={[
                                        ['Código SAP / Interno', selectedBomProject.sap_id || selectedBomProject.code],
                                        ['Monto Cotizado', formatCurrency(selectedBomProject.amount)],
                                        ['Costo BOM Estimado', formatCurrency(selectedBomProject.estimated_bom_cost)],
                                        [
                                            'Margen Calculado',
                                            modalLiveMargin.marginAmount !== null
                                                ? `${formatCurrency(modalLiveMargin.marginAmount)} (${formatPercent(modalLiveMargin.marginPct)})`
                                                : 'Sin calcular',
                                        ],
                                        ['Estado de Obra', selectedBomProject.status?.name || '—'],
                                    ]}
                                />
                            ) : (
                                <div className="grid gap-4 sm:grid-cols-3">
                                    <Field
                                        label="Monto Cotizado (MXN)"
                                        required
                                        error={bomForm.errors.amount}
                                    >
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="0.00"
                                            className={input}
                                            value={bomForm.data.amount}
                                            onChange={(e) => bomForm.setData('amount', e.target.value)}
                                        />
                                    </Field>
                                    <Field
                                        label="Costo BOM Estimado (MXN)"
                                        required
                                        error={bomForm.errors.estimated_bom_cost}
                                    >
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            placeholder="0.00"
                                            className={input}
                                            value={bomForm.data.estimated_bom_cost}
                                            onChange={(e) =>
                                                bomForm.setData('estimated_bom_cost', e.target.value)
                                            }
                                        />
                                    </Field>
                                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 flex flex-col justify-center">
                                        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                            Margen Resultante
                                        </span>
                                        <p className="mt-1 text-lg font-extrabold tabular-nums text-[#0B192C]">
                                            {modalLiveMargin.marginAmount !== null
                                                ? formatCurrency(modalLiveMargin.marginAmount)
                                                : '—'}
                                        </p>
                                        <p className="text-xs font-semibold text-slate-600 tabular-nums">
                                            {modalLiveMargin.marginPct !== null
                                                ? `${formatPercent(modalLiveMargin.marginPct)} de utilidad`
                                                : 'Ingresa monto y costo'}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {selectedBomProject.comments && selectedBomProject.commercial_status === 'ajustes_solicitados' && (
                                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                                    <strong className="block font-bold">Últimas observaciones enviadas:</strong>
                                    <p className="mt-0.5 whitespace-pre-wrap">{selectedBomProject.comments}</p>
                                </div>
                            )}
                        </div>

                        {/* Partidas del BOM (Listas de Materiales registradas en el proyecto) */}
                        <div className="space-y-3">
                            <h4 className="text-sm font-bold text-[#0B192C]">
                                Detalle de Partidas del BOM
                            </h4>

                            {selectedBomProject.material_requests?.length > 0 ? (
                                <div className="space-y-3">
                                    {selectedBomProject.material_requests.map((request) => (
                                        <div
                                            key={request.id}
                                            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono font-bold text-[#0B192C]">
                                                        Requisición #{request.id}
                                                    </span>
                                                    <span className="text-slate-500">
                                                        {formatDate(request.created_at)}
                                                    </span>
                                                </div>
                                                <StatusBadge status={request.status} />
                                            </div>

                                            {request.material_request_items?.length > 0 ? (
                                                <div className={`overflow-x-auto ${subtleScrollbar}`}>
                                                    <table className="w-full text-left text-xs">
                                                        <thead>
                                                            <tr className="border-b border-slate-100 text-slate-500">
                                                                <th scope="col" className="px-4 py-2 font-semibold">
                                                                    Material / Partida
                                                                </th>
                                                                <th scope="col" className="px-4 py-2 text-right font-semibold">
                                                                    Cantidad
                                                                </th>
                                                                <th scope="col" className="px-4 py-2 font-semibold">
                                                                    Unidad
                                                                </th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100">
                                                            {request.material_request_items.map((item) => (
                                                                <tr key={item.id}>
                                                                    <td className="px-4 py-2.5 font-medium text-slate-800">
                                                                        {item.material_name}
                                                                    </td>
                                                                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#0B192C]">
                                                                        {Number(item.quantity).toLocaleString('es-MX', {
                                                                            minimumFractionDigits: 0,
                                                                            maximumFractionDigits: 2,
                                                                        })}
                                                                    </td>
                                                                    <td className="px-4 py-2.5 text-slate-600">
                                                                        {item.unit}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            ) : (
                                                <p className="px-4 py-3 text-xs text-slate-500">
                                                    Esta requisición no contiene partidas registradas.
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <EmptyState
                                    icon="box"
                                    title="Sin partidas de materiales registradas"
                                    description="Este proyecto no cuenta con requisiciones de materiales capturadas en la lista BOM."
                                />
                            )}
                        </div>

                        {/* Observaciones de decisión comercial */}
                        {selectedBomProject.commercial_status !== 'autorizado' ? (
                            <Field
                                label="Observaciones / Motivo de ajuste"
                                error={localBomCommentError || bomForm.errors.comments}
                                help="Obligatorio si solicitas ajustes al BOM. Puedes dejar notas comerciales opcionales al autorizar."
                            >
                                <textarea
                                    ref={bomCommentsRef}
                                    rows={3}
                                    maxLength={5000}
                                    placeholder="Describe ajustes requeridos en cantidades, especificaciones o costos del BOM…"
                                    className={input}
                                    value={bomForm.data.comments}
                                    onChange={(e) => {
                                        if (localBomCommentError) setLocalBomCommentError('');
                                        bomForm.setData('comments', e.target.value);
                                    }}
                                />
                            </Field>
                        ) : (
                            selectedBomProject.comments && (
                                <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-700">
                                    <p className="font-bold uppercase tracking-wider text-slate-500">
                                        Notas de autorización
                                    </p>
                                    <p className="mt-1 whitespace-pre-wrap">{selectedBomProject.comments}</p>
                                </div>
                            )
                        )}
                    </div>
                )}
            </Dialog>

            {/* ============================================================= */}
            {/* MODAL 2: CONFIRMACIÓN Y MOTIVO DE RECHAZO DE PRESUPUESTO      */}
            {/* ============================================================= */}
            <Dialog
                open={Boolean(rejectingBudget)}
                onClose={closeRejectBudgetModal}
                closeDisabled={rejectBudgetForm.processing}
                size="md"
                title="Rechazar Presupuesto Operativo"
                description={
                    rejectingBudget
                        ? `${rejectingBudget.project?.code} · ${rejectingBudget.project?.name}`
                        : ''
                }
            >
                {rejectingBudget && (
                    <form onSubmit={submitRejectBudget} className="space-y-4">
                        {Object.keys(rejectBudgetForm.errors).length > 0 && (
                            <Alert tone="error">
                                {Object.values(rejectBudgetForm.errors).flat().join(' ')}
                            </Alert>
                        )}

                        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-500">Monto Solicitado:</span>
                                <span className="text-base font-extrabold tabular-nums text-[#0B192C]">
                                    {formatCurrency(rejectingBudget.amount)}
                                </span>
                            </div>
                            <p className="text-slate-600">
                                <strong>Concepto:</strong> {rejectingBudget.justification}
                            </p>
                        </div>

                        <Field
                            label="Motivo del rechazo"
                            required
                            error={rejectBudgetForm.errors.rejection_reason}
                            help="Indica de forma clara por qué se rechaza este gasto para que operación realice las correcciones."
                        >
                            <textarea
                                required
                                rows={3}
                                maxLength={5000}
                                placeholder="Ej. El monto excede el margen comercial asignado o carece de justificación técnica…"
                                className={input}
                                value={rejectBudgetForm.data.rejection_reason}
                                onChange={(e) =>
                                    rejectBudgetForm.setData('rejection_reason', e.target.value)
                                }
                            />
                        </Field>

                        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                disabled={rejectBudgetForm.processing}
                                onClick={closeRejectBudgetModal}
                                className={secondary}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={rejectBudgetForm.processing}
                                className={danger}
                            >
                                {rejectBudgetForm.processing ? (
                                    <>
                                        <Spinner label="Rechazando presupuesto" />
                                        Rechazando…
                                    </>
                                ) : (
                                    <>
                                        <Icon name="xCircle" className="h-4 w-4" />
                                        Confirmar Rechazo
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </Dialog>

            {/* ============================================================= */}
            {/* MODAL 3: CONFIRMACIÓN DE PASE A FACTURACIÓN                   */}
            {/* ============================================================= */}
            <Dialog
                open={Boolean(authorizingMilestone)}
                onClose={closeBillingModal}
                closeDisabled={billingForm.processing}
                size="md"
                title="Emitir Pase a Facturación"
                description={
                    authorizingMilestone
                        ? `${authorizingMilestone.project?.code} · ${authorizingMilestone.project?.name}`
                        : ''
                }
            >
                {authorizingMilestone && (
                    <form onSubmit={submitBillingPass} className="space-y-4">
                        {Object.keys(billingForm.errors).length > 0 && (
                            <Alert tone="error">
                                {Object.values(billingForm.errors).flat().join(' ')}
                            </Alert>
                        )}

                        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                            <DetailList
                                columns={2}
                                items={[
                                    ['Hito validado', authorizingMilestone.name],
                                    ['Avance aprobado', formatPercent(authorizingMilestone.progress_percentage)],
                                    [
                                        'Validación técnica',
                                        formatDate(
                                            authorizingMilestone.daily_report?.report_date ||
                                                authorizingMilestone.created_at,
                                        ),
                                    ],
                                    ['Monto a facturar', formatCurrency(authorizingMilestone.amount)],
                                ]}
                            />
                            {authorizingMilestone.daily_report?.auditor?.name && (
                                <p className="border-t border-slate-100 pt-2 text-xs text-slate-600">
                                    Validado técnicamente por{' '}
                                    <strong className="text-slate-900">
                                        {authorizingMilestone.daily_report.auditor.name}
                                    </strong>
                                    .
                                </p>
                            )}
                        </div>

                        <Field
                            label="Nota para Finanzas / Administración (opcional)"
                            error={billingForm.errors.commercial_notes}
                            help="Agrega referencias de orden de compra, periodo de cobro o indicaciones administrativas."
                        >
                            <textarea
                                rows={3}
                                maxLength={5000}
                                placeholder="Ej. Emitir factura correspondiente al avance aprobado con orden de compra adjunta…"
                                className={input}
                                value={billingForm.data.commercial_notes}
                                onChange={(e) =>
                                    billingForm.setData('commercial_notes', e.target.value)
                                }
                            />
                        </Field>

                        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                disabled={billingForm.processing}
                                onClick={closeBillingModal}
                                className={secondary}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={billingForm.processing}
                                className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5b21b6] disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                            >
                                {billingForm.processing ? (
                                    <>
                                        <Spinner label="Emitiendo pase a facturación" />
                                        Emitiendo pase…
                                    </>
                                ) : (
                                    <>
                                        <Icon name="receipt" className="h-4 w-4" />
                                        Confirmar Pase a Facturación
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </Dialog>
        </OperationalLayout>
    );
}
