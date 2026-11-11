<?php

namespace App\Http\Controllers;

use App\Models\DailyReport;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rule;
use PhpOffice\PhpWord\IOFactory;
use PhpOffice\PhpWord\PhpWord;
use PhpOffice\PhpWord\Settings;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class DailyReportController extends Controller
{
    public function createPdfShareLink(int $id): JsonResponse
    {
        DailyReport::findOrFail($id);
        $expiresAt = now()->addDays(7);

        return response()->json([
            'pdf_url' => URL::temporarySignedRoute('daily-reports.shared.pdf', $expiresAt, ['id' => $id]),
            'expires_at' => $expiresAt->toIso8601String(),
        ]);
    }

    public function audit(Request $request, int $id): JsonResponse
    {
        abort_unless(
            $request->user()->hasRole('auditor_proyecto') || $request->user()->hasRole('admin_global'),
            403,
            'No tienes permiso para auditar reportes diarios.'
        );

        $report = DailyReport::findOrFail($id);
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(DailyReport::AUDIT_STATUSES)],
            'auditor_comments' => ['nullable', 'string'],
        ]);

        $report->update([
            ...$validated,
            'audited_by' => $request->user()->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Auditoría del reporte registrada correctamente.',
            'data' => $report->fresh()->load('auditor:id,name'),
        ]);
    }

    public function exportPdf(int $id): Response
    {
        $report = DailyReport::with(['project', 'reporter', 'photos'])->findOrFail($id);
        $code = preg_replace('/[^A-Za-z0-9_-]/', '_', $report->project->code) ?: (string) $report->id;

        return Pdf::loadView('pdf.daily_report', compact('report'))
            ->setPaper('a4')
            ->setOption('isRemoteEnabled', false)
            ->stream('Reporte_Diario_'.$code.'.pdf');
    }

    public function exportWord(int $id): BinaryFileResponse
    {
        $report = DailyReport::with(['project', 'reporter', 'photos'])->findOrFail($id);
        $word = new PhpWord;
        $word->setDefaultFontName('Arial');
        $word->setDefaultFontSize(11);
        $section = $word->addSection();
        $section->addText('Reporte diario #'.$report->id, ['bold' => true, 'size' => 18]);

        foreach ([
            'Proyecto' => $report->project->code.' — '.$report->project->name,
            'Cliente' => $report->project->client_name,
            'Reportado por' => $report->reporter->name,
            'Fecha' => $report->report_date->format('d/m/Y'),
            'Horas trabajadas' => $report->work_hours,
            'Avance' => $report->progress_increment.'%',
            'Estado' => $report->status,
        ] as $label => $value) {
            $section->addText($label.': '.$value);
        }

        foreach ([
            'Actividades realizadas' => $report->summary_activities,
            'Incidencias' => $report->issues_encountered ?: 'Sin incidencias.',
        ] as $label => $value) {
            $section->addText($label, ['bold' => true]);
            foreach (preg_split('/\R/u', $value ?? '') as $line) {
                $section->addText($line);
            }
        }

        $section->addText('Evidencias', ['bold' => true]);
        $evidences = $this->exportEvidences($report);

        if ($evidences === []) {
            $section->addText('Sin evidencias adjuntas.');
        }

        foreach ($evidences as $index => $evidence) {
            $section->addText('Evidencia '.($index + 1), ['bold' => true]);

            if ($evidence['image_path'] !== null) {
                $section->addImage($evidence['image_path'], [
                    'width' => $evidence['width'], 'height' => $evidence['height'],
                ]);
            }

            if ($evidence['caption'] !== null) {
                $section->addText($evidence['caption']);
            }

            if ($evidence['exists']) {
                $section->addLink($evidence['url'], $evidence['is_video'] ? 'Ver video' : 'Ver archivo original');
            } else {
                $section->addText('Archivo no disponible.');
            }
        }

        $path = tempnam(sys_get_temp_dir(), 'daily-report-');
        abort_if($path === false, 500, 'No se pudo generar el documento Word.');
        $previousEscaping = Settings::isOutputEscapingEnabled();

        try {
            Settings::setOutputEscapingEnabled(true);
            IOFactory::createWriter($word, 'Word2007')->save($path);
            clearstatcache(true, $path);

            return response()->download($path, 'reporte-diario-'.$report->id.'.docx', [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            ])->deleteFileAfterSend(true);
        } catch (Throwable $exception) {
            @unlink($path);

            throw $exception;
        } finally {
            Settings::setOutputEscapingEnabled($previousEscaping);
        }
    }

    private function exportEvidences(DailyReport $report): array
    {
        $disk = Storage::disk('public');
        $evidences = [];

        foreach ($report->photos as $evidence) {
            $path = $evidence->photo_evidence_path;
            $exists = $disk->exists($path);
            $imagePath = null;
            $dimensions = false;

            if ($exists && in_array($disk->mimeType($path), ['image/jpeg', 'image/png'], true)) {
                $imagePath = $disk->path($path);
                $dimensions = @getimagesize($imagePath);
                if ($dimensions === false || $dimensions[0] <= 0 || $dimensions[1] <= 0) {
                    $imagePath = null;
                    $dimensions = false;
                }
            }

            $scale = $dimensions ? min(450 / $dimensions[0], 300 / $dimensions[1], 1) : 1;
            $evidences[] = [
                'caption' => $evidence->caption,
                'exists' => $exists,
                'url' => url($disk->url($path)),
                'is_video' => in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), ['mp4', 'mov', 'avi'], true),
                'image_path' => $imagePath,
                'width' => $dimensions ? $dimensions[0] * $scale : null,
                'height' => $dimensions ? $dimensions[1] * $scale : null,
            ];
        }

        return $evidences;
    }
}
