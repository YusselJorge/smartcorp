<?php

namespace Tests\Feature;

use App\Models\DailyReport;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\User;
use DOMDocument;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;
use ZipArchive;

class DailyReportExportTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_authenticated_users_can_issue_a_share_link(): void
    {
        $this->postJson('/api/v1/daily-reports/1/share-link')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->postJson('/api/v1/daily-reports/999999/share-link')->assertNotFound();
    }

    public function test_an_issued_pdf_link_can_be_opened_without_a_session(): void
    {
        $this->freezeTime();
        $report = $this->report();
        $result = $this->actingAs($report->reporter)
            ->postJson('/api/v1/daily-reports/'.$report->id.'/share-link')
            ->assertOk()->assertJsonStructure(['pdf_url', 'expires_at']);
        $this->assertSame(now()->addDays(7)->toIso8601String(), $result->json('expires_at'));

        $this->app['auth']->forgetGuards();
        $this->assertGuest();
        $response = $this->get($result->json('pdf_url'))->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $response->getContent());
    }

    public function test_shared_pdf_rejects_missing_expired_or_modified_signatures(): void
    {
        $report = $this->report();
        $this->get(route('daily-reports.shared.pdf', $report->id))->assertForbidden();
        $this->get(URL::temporarySignedRoute('daily-reports.shared.pdf', now()->subMinute(), ['id' => $report->id]))
            ->assertForbidden();
        $url = URL::temporarySignedRoute('daily-reports.shared.pdf', now()->addHour(), ['id' => $report->id]);
        $this->get(str_replace('/pdf/'.$report->id.'?', '/pdf/999999?', $url))->assertForbidden();
        $this->get($url.'&extra=changed')->assertForbidden();
        $this->get(URL::temporarySignedRoute('daily-reports.shared.pdf', now()->addHour(), ['id' => 999999]))
            ->assertNotFound();
    }

    #[TestWith(['pdf'])]
    #[TestWith(['word'])]
    public function test_exports_require_authentication(string $format): void
    {
        $this->getJson('/api/v1/daily-reports/1/export/'.$format)->assertUnauthorized();
    }

    #[TestWith(['pdf'])]
    #[TestWith(['word'])]
    public function test_missing_reports_return_404(string $format): void
    {
        $this->actingAs(User::factory()->create())->getJson('/api/v1/daily-reports/999999/export/'.$format)->assertNotFound();
    }

    public function test_pdf_is_displayed_inline_with_images_and_a_video_link(): void
    {
        $report = $this->report();
        $response = $this->actingAs($report->reporter)->get('/api/v1/daily-reports/'.$report->id.'/export/pdf');

        $response->assertOk()->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('Content-Disposition', 'inline; filename=Reporte_Diario_SC-EXPORT-001.pdf');
        $content = $response->getContent();
        $this->assertStringStartsWith('%PDF-', $content);
        $this->assertStringContainsString('%%EOF', $content);
        $this->assertStringContainsString('/Subtype /Image', $content);
        $this->assertTrue(str_contains($content, 'https://smartcorp.example/storage/evidences/video.mp4'), 'El PDF debe incluir el enlace público del video.');
    }

    public function test_pdf_view_uses_photos_and_escapes_report_text_and_captions(): void
    {
        $report = $this->report()->load(['project', 'reporter', 'photos']);
        $this->assertCount(3, $report->photos);

        $html = view('pdf.daily_report', compact('report'))->render();
        $this->assertStringContainsString('Proyecto &lt;Norte&gt; &amp; Sur', $html);
        $this->assertStringContainsString('Foto &lt;final&gt; &amp; revisión', $html);
        $this->assertStringContainsString('Archivo no disponible.', $html);
    }

    public function test_word_download_contains_valid_xml_images_captions_and_links(): void
    {
        $report = $this->report();
        $response = $this->actingAs($report->reporter)->get('/api/v1/daily-reports/'.$report->id.'/export/word');

        $response->assertOk()->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
            ->assertDownload('reporte-diario-'.$report->id.'.docx');
        $path = $response->baseResponse->getFile()->getPathname();
        $zip = new ZipArchive;

        try {
            $this->assertTrue($zip->open($path));
            $xml = $zip->getFromName('word/document.xml');
            $document = new DOMDocument;
            $this->assertTrue($document->loadXML($xml));
            $text = $document->textContent;
            foreach (['Proyecto <Norte> & Sur', 'María & José', 'Cableado <completo> & pruebas', 'Foto <final> & revisión', 'Prueba de video', 'Archivo no disponible.'] as $expected) {
                $this->assertStringContainsString($expected, $text);
            }
            $relationships = $zip->getFromName('word/_rels/document.xml.rels');
            $this->assertStringContainsString('https://smartcorp.example/storage/evidences/video.mp4', $relationships);
            $this->assertStringContainsString('relationships/image', $relationships);
        } finally {
            $zip->close();
            ob_start();
            try {
                $response->baseResponse->sendContent();
                $this->assertStringStartsWith('PK', ob_get_contents());
            } finally {
                ob_end_clean();
            }
        }

        $this->assertFileDoesNotExist($path);
    }

    #[TestWith(['pdf'])]
    #[TestWith(['word'])]
    public function test_legacy_reports_without_evidence_can_be_exported(string $format): void
    {
        $report = $this->report();
        $report->evidences()->delete();

        $response = $this->actingAs($report->reporter)->get('/api/v1/daily-reports/'.$report->id.'/export/'.$format)->assertOk();
        if ($format === 'word') {
            unlink($response->baseResponse->getFile()->getPathname());
        }
    }

    private function report(): DailyReport
    {
        Storage::fake('public', ['url' => 'https://smartcorp.example/storage']);
        // El almacenamiento aislado de pruebas puede estar fuera del directorio de la aplicación.
        config(['dompdf.options.chroot' => [base_path(), Storage::disk('public')->path('')]]);
        $user = User::factory()->create(['name' => 'María & José']);
        $status = ProjectStatus::create(['code' => 'FLOW-02', 'name' => 'Proyecto creado']);
        $project = Project::create([
            'code' => 'SC-EXPORT-001', 'name' => 'Proyecto <Norte> & Sur',
            'client_name' => 'Cliente', 'status_id' => $status->id,
        ]);
        $report = $project->dailyReports()->create([
            'reporter_id' => $user->id, 'work_hours' => 8, 'progress_increment' => 10,
            'summary_activities' => "Cableado <completo> & pruebas\nSegunda línea", 'issues_encountered' => null,
            'report_date' => '2026-11-10', 'status' => 'enviado',
        ]);
        $path = UploadedFile::fake()->image('photo.jpg', 100, 50)->store('evidences', 'public');
        Storage::disk('public')->put('evidences/video.mp4', file_get_contents(base_path('tests/Fixtures/videos/short.mp4')));
        $report->evidences()->createMany([
            ['photo_evidence_path' => $path, 'caption' => 'Foto <final> & revisión'],
            ['photo_evidence_path' => 'evidences/video.mp4', 'caption' => 'Prueba de video'],
            ['photo_evidence_path' => 'evidences/missing.jpg', 'caption' => null],
        ]);

        return $report;
    }
}
