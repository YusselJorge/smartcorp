import { EmptyState, Icon } from '@/Components/UI';
import { link } from '@/Support/ui';

export default function EvidenceList({ evidences = [] }) {
    if (!evidences.length) {
        return <EmptyState icon="camera" title="Sin evidencias adjuntas" description="Este registro no incluye fotografías ni videos." />;
    }
    return (
        <ul className="grid gap-4 sm:grid-cols-2">
            {evidences.map((item, index) => {
                const path = item.photo_evidence_path;
                const url = `/storage/${path}`;
                const video = /\.(mp4|mov|avi|webm)$/i.test(path || '');
                return (
                    <li key={item.id || index}>
                        <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <div className="flex aspect-video items-center justify-center bg-slate-900/95">
                                {video ? (
                                    <video controls preload="metadata" src={url} className="h-full w-full" aria-label={item.caption || `Video de evidencia ${index + 1}`} />
                                ) : (
                                    <img loading="lazy" src={url} alt={item.caption || `Evidencia ${index + 1}`} className="h-full w-full object-contain" />
                                )}
                            </div>
                            <figcaption className="flex items-start justify-between gap-3 p-3 text-sm">
                                <span className="flex min-w-0 items-start gap-2 text-slate-700">
                                    <Icon name={video ? 'camera' : 'eye'} className="mt-0.5 h-4 w-4 text-slate-400" />
                                    <span className={item.caption ? '' : 'italic text-slate-500'}>{item.caption || 'Sin descripción'}</span>
                                </span>
                                <a href={url} target="_blank" rel="noreferrer" className={`shrink-0 text-xs ${link}`}>
                                    Abrir archivo<span className="sr-only"> {index + 1} en una pestaña nueva</span>
                                </a>
                            </figcaption>
                        </figure>
                    </li>
                );
            })}
        </ul>
    );
}
