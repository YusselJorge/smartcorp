import { useState } from 'react';
import axios from 'axios';
import OperationalLayout from '@/Layouts/OperationalLayout';
import { Alert, Badge, EmptyState, Icon, Section, StatusBadge } from '@/Components/UI';
import { button, errorMessage, input, secondary } from '@/Support/ui';

export default function ReportesEjecutivos({ reports = [] }) {
    const [search, setSearch] = useState('');
    const [error, setError] = useState('');
    const [shared, setShared] = useState(null);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);

    async function share(report) {
        setBusy(true);
        setError('');
        setShared(null);
        try {
            const { data } = await axios.post(
                `/api/v1/daily-reports/${report.id}/share-link`,
            );
            setShared({ ...data, code: report.project?.code, id: report.id });
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    const copyShareUrl = () => {
        if (!shared?.pdf_url) return;
        navigator.clipboard?.writeText(shared.pdf_url);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
    };

    const filtered = reports.filter((report) =>
        `${report.project?.code} ${report.project?.name} ${report.reporter?.name}`
            .toLowerCase()
            .includes(search.toLowerCase()),
    );

    return (
        <OperationalLayout
            title="Reportes Ejecutivos"
            description="Histórico consolidado de reportes diarios, métricas de avance por jornada y exportaciones ejecutivas."
        >
            {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}

            {/* Panel de enlace compartido activo */}
            {shared && (
                <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Icon name="link" className="h-4 w-4 text-[#00A896]" />
                            <h3 className="text-sm font-bold text-[#0B192C]">
                                Enlace público generado · {shared.code}
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShared(null)}
                            className="text-slate-400 hover:text-slate-600"
                            aria-label="Cerrar panel de enlace"
                        >
                            <Icon name="x" className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                        <input
                            aria-label="Enlace público firmado"
                            className={`${input} text-xs font-mono bg-white`}
                            readOnly
                            value={shared.pdf_url}
                            onFocus={(e) => e.target.select()}
                        />
                        <button
                            type="button"
                            onClick={copyShareUrl}
                            className={`${secondary} text-xs shrink-0`}
                        >
                            {copied ? '¡Copiado!' : 'Copiar'}
                        </button>
                        <a
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#20ba59] shrink-0 transition"
                            href={`https://wa.me/?text=${encodeURIComponent(`Reporte ejecutivo de obra ${shared.code}: ${shared.pdf_url}`)}`}
                            target="_blank"
                            rel="noreferrer"
                        >
                            WhatsApp
                        </a>
                    </div>
                </div>
            )}

            {/* Búsqueda */}
            <div className="relative max-w-md">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                <input
                    className={`${input} pl-9`}
                    aria-label="Buscar reportes"
                    placeholder="Buscar por código de obra, nombre o técnico…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            {/* Catálogo de Reportes */}
            <div className="grid gap-4 lg:grid-cols-2">
                {filtered.map((report) => (
                    <article
                        key={report.id}
                        className="rounded-2xl border border-slate-300/70 bg-[#f3f7f7] p-5 shadow-sm transition hover:border-[#00A896]/60 hover:shadow-sm space-y-3.5 flex flex-col justify-between"
                    >
                        <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <span className="font-mono text-xs font-bold text-[#007f72] bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                                        {report.project?.code}
                                    </span>
                                    <h3 className="text-sm font-bold text-[#0B192C] mt-1">
                                        {report.project?.name}
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        Fecha: {report.report_date ? report.report_date.slice(0, 10) : '—'} · Por: <strong className="text-slate-700">{report.reporter?.name || 'Técnico'}</strong>
                                    </p>
                                </div>
                                <StatusBadge status={report.status} />
                            </div>

                            <p className="text-xs text-slate-700 whitespace-pre-wrap line-clamp-3 leading-relaxed">
                                {report.summary_activities}
                            </p>

                            <div className="flex items-center gap-3 text-xs text-slate-500 font-medium pt-1">
                                <span>Horas: <strong>{report.work_hours}h</strong></span>
                                <span>·</span>
                                <span>Avance: <strong className="text-[#007f72]">+{report.progress_increment}%</strong></span>
                                <span>·</span>
                                <span>Evidencias: <strong>{report.evidences?.length || 0}</strong></span>
                            </div>
                        </div>

                        {/* Botones de Exportación y Compartir */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <a
                                    className={`${secondary} text-xs py-1.5 px-3`}
                                    href={`/api/v1/daily-reports/${report.id}/export/pdf`}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <Icon name="download" className="h-3.5 w-3.5 text-rose-600" />
                                    PDF
                                </a>
                                <a
                                    className={`${secondary} text-xs py-1.5 px-3`}
                                    href={`/api/v1/daily-reports/${report.id}/export/word`}
                                >
                                    <Icon name="download" className="h-3.5 w-3.5 text-blue-600" />
                                    Word
                                </a>
                            </div>

                            <button
                                type="button"
                                className={`${button} text-xs py-1.5 px-3`}
                                disabled={busy}
                                onClick={() => share(report)}
                            >
                                <Icon name="link" className="h-3.5 w-3.5" />
                                Compartir
                            </button>
                        </div>
                    </article>
                ))}
            </div>

            {!filtered.length && (
                <EmptyState
                    icon="chart"
                    title="No se encontraron reportes"
                    description={search
                        ? 'No hay reportes que coincidan con los criterios de búsqueda.'
                        : 'Aún no se han generado reportes diarios de avance.'}
                />
            )}
        </OperationalLayout>
    );
}
