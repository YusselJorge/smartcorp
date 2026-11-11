<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Reporte diario #{{ $report->id }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #243247; }
        h1 { font-size: 22px; }
        h2 { font-size: 15px; margin-top: 22px; }
        p { line-height: 1.5; }
        .multiline { white-space: pre-wrap; overflow-wrap: break-word; }
        .evidence { margin: 18px 0; page-break-inside: avoid; }
        .evidence img { max-width: 480px; max-height: 300px; }
        a { color: #2358a0; }
    </style>
</head>
<body>
    <h1>Reporte diario #{{ $report->id }}</h1>
    <p><strong>Proyecto:</strong> {{ $report->project->code }} — {{ $report->project->name }}</p>
    <p><strong>Cliente:</strong> {{ $report->project->client_name }}</p>
    <p><strong>Reportado por:</strong> {{ $report->reporter->name }}</p>
    <p><strong>Fecha:</strong> {{ $report->report_date->format('d/m/Y') }}</p>
    <p><strong>Horas trabajadas:</strong> {{ $report->work_hours }}</p>
    <p><strong>Avance:</strong> {{ $report->progress_increment }}%</p>
    <p><strong>Estado:</strong> {{ $report->status }}</p>

    <h2>Actividades realizadas</h2>
    <p class="multiline">{{ $report->summary_activities }}</p>
    <h2>Incidencias</h2>
    <p class="multiline">{{ $report->issues_encountered ?: 'Sin incidencias.' }}</p>
    <h2>Evidencias</h2>
    @php
        $disk = \Illuminate\Support\Facades\Storage::disk('public');
    @endphp
    @forelse ($report->photos as $photo)
        @php
            $path = $photo->photo_evidence_path;
            $exists = $disk->exists($path);
            $imagePath = null;
            if ($exists && in_array($disk->mimeType($path), ['image/jpeg', 'image/png'], true)) {
                $candidate = $disk->path($path);
                $dimensions = @getimagesize($candidate);
                if ($dimensions && $dimensions[0] > 0 && $dimensions[1] > 0) {
                    $imagePath = $candidate;
                }
            }
            $isVideo = in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), ['mp4', 'mov', 'avi'], true);
        @endphp
        <div class="evidence">
            <p><strong>Evidencia {{ $loop->iteration }}</strong></p>
            @if ($imagePath)
                <img src="{{ $imagePath }}" alt="Evidencia {{ $loop->iteration }}">
            @endif
            @if ($photo->caption !== null)
                <p class="multiline">{{ $photo->caption }}</p>
            @endif
            @if ($exists)
                <p><a href="{{ url($disk->url($path)) }}">{{ $isVideo ? 'Ver video' : 'Ver archivo original' }}</a></p>
            @else
                <p>Archivo no disponible.</p>
            @endif
        </div>
    @empty
        <p>Sin evidencias adjuntas.</p>
    @endforelse
</body>
</html>
