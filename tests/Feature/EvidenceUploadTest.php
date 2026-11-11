<?php

namespace Tests\Feature;

use App\Models\DailyReportEvidence;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Mockery;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use RuntimeException;
use Tests\TestCase;

class EvidenceUploadTest extends TestCase
{
    use RefreshDatabase;

    private Project $project;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->actingAs(User::factory()->create());
        $status = ProjectStatus::create(['code' => 'FLOW-02', 'name' => 'Proyecto creado']);
        $this->project = Project::create([
            'code' => 'SC-EVIDENCE-001', 'name' => 'Evidencias',
            'client_name' => 'Cliente', 'status_id' => $status->id,
        ]);
    }

    public static function acceptedFiles(): array
    {
        $cases = [];

        foreach (['nodes', 'daily-reports'] as $endpoint) {
            foreach (['jpg', 'jpeg', 'png', 'mp4', 'mov', 'avi', 'MOV'] as $extension) {
                $cases["{$endpoint}-{$extension}"] = [$endpoint, $extension];
            }
        }

        return $cases;
    }

    #[DataProvider('acceptedFiles')]
    public function test_uploads_images_and_short_videos_with_the_original_extension(string $endpoint, string $extension): void
    {
        $video = in_array(strtolower($extension), ['mp4', 'mov', 'avi'], true);
        $file = $video
            ? UploadedFile::fake()->createWithContent('evidencia.'.$extension, file_get_contents(base_path('tests/Fixtures/videos/short.'.strtolower($extension))))
            : UploadedFile::fake()->image('evidencia.'.$extension);

        $response = $this->postJson($this->url($endpoint), $this->payload($endpoint) + ['evidence' => $file]);

        $response->assertCreated();
        $path = $response->json($endpoint === 'nodes' ? 'data.photo_evidence_path' : 'data.evidences.0.photo_evidence_path');
        $this->assertStringStartsWith('evidences/'.$this->project->id.'/', $path);
        $this->assertStringEndsWith('.'.$extension, $path);
        Storage::disk('public')->assertExists($path);

        if ($endpoint === 'daily-reports') {
            $this->assertDatabaseHas('daily_report_evidences', [
                'daily_report_id' => $response->json('data.id'), 'photo_evidence_path' => $path,
            ]);
            $this->getJson($this->url($endpoint))->assertOk()
                ->assertJsonPath('0.evidences.0.photo_evidence_path', $path);
        } else {
            $this->assertDatabaseHas('node_verifications', [
                'id' => $response->json('data.id'), 'photo_evidence_path' => $path,
            ]);
        }
    }

    public static function invalidFiles(): array
    {
        $cases = [];

        foreach (['nodes', 'daily-reports'] as $endpoint) {
            foreach (['missing', 'oversized', 'pdf', 'disguised', 'unsafe-extension', 'five-minutes', 'corrupt'] as $type) {
                $cases["{$endpoint}-{$type}"] = [$endpoint, $type];
            }
        }

        return $cases;
    }

    #[DataProvider('invalidFiles')]
    public function test_invalid_evidence_is_rejected_before_storage(string $endpoint, string $type): void
    {
        $file = match ($type) {
            'missing' => null,
            'oversized' => UploadedFile::fake()->create('large.mp4', 76801, 'video/mp4'),
            'pdf' => UploadedFile::fake()->create('document.pdf', 1, 'application/pdf'),
            'disguised' => UploadedFile::fake()->createWithContent('fake.mp4', 'This is not a video.'),
            'unsafe-extension' => UploadedFile::fake()->createWithContent('script.php', file_get_contents(base_path('tests/Fixtures/videos/short.mp4'))),
            'five-minutes' => UploadedFile::fake()->createWithContent('long.mp4', file_get_contents(base_path('tests/Fixtures/videos/five-minutes.mp4'))),
            'corrupt' => UploadedFile::fake()->create('corrupt.mp4', 1, 'video/mp4'),
        };

        $this->postJson($this->url($endpoint), $this->payload($endpoint) + ['evidence' => $file])
            ->assertUnprocessable()->assertJsonValidationErrors('evidence');

        $this->assertDatabaseCount('node_verifications', 0);
        $this->assertDatabaseCount('daily_reports', 0);
        $this->assertDatabaseCount('daily_report_evidences', 0);
        Storage::disk('public')->assertDirectoryEmpty('/');
    }

    #[TestWith(['nodes'])]
    #[TestWith(['daily-reports'])]
    public function test_a_file_at_the_size_limit_is_accepted(string $endpoint): void
    {
        $this->postJson($this->url($endpoint), $this->payload($endpoint) + [
            'evidence' => UploadedFile::fake()->image('limit.jpg')->size(76800),
        ])->assertCreated();
    }

    public function test_failure_to_save_report_evidence_rolls_back_the_report_and_removes_the_file(): void
    {
        Exceptions::fake();
        DailyReportEvidence::creating(function (): void {
            throw new RuntimeException('Cannot save report evidence.');
        });

        $this->postJson($this->url('daily-reports'), $this->payload('daily-reports') + [
            'evidence' => UploadedFile::fake()->image('report.jpg'),
        ])->assertInternalServerError();

        $this->assertDatabaseCount('daily_reports', 0);
        $this->assertDatabaseCount('daily_report_evidences', 0);
        Storage::disk('public')->assertDirectoryEmpty('/');
        Exceptions::assertReported(RuntimeException::class);
    }

    public function test_storage_failure_does_not_create_a_report(): void
    {
        Storage::shouldReceive('disk')->with('public')->once()->andReturnSelf();
        Storage::shouldReceive('putFileAs')->once()->andReturn(false);

        $this->postJson($this->url('daily-reports'), $this->payload('daily-reports') + [
            'evidence' => UploadedFile::fake()->image('report.jpg'),
        ])->assertInternalServerError();

        $this->assertDatabaseCount('daily_reports', 0);
        $this->assertDatabaseCount('daily_report_evidences', 0);
    }

    #[TestWith(['nodes'])]
    #[TestWith(['daily-reports'])]
    public function test_probe_failure_rejects_the_video(string $endpoint): void
    {
        Process::fake(['*' => Process::result(exitCode: 127)]);

        $this->postJson($this->url($endpoint), $this->payload($endpoint) + [
            'evidence' => UploadedFile::fake()->create('short.mp4', 10, 'video/mp4'),
        ])->assertUnprocessable()->assertJsonValidationErrors('evidence');

        Storage::disk('public')->assertDirectoryEmpty('/');
    }

    public function test_a_report_accepts_multiple_files_and_optional_captions(): void
    {
        $response = $this->postJson($this->url('daily-reports'), $this->payload('daily-reports') + [
            'evidences' => [
                ['file' => UploadedFile::fake()->image('first.jpg'), 'caption' => str_repeat('a', 255)],
                ['file' => UploadedFile::fake()->image('second.png')],
                ['file' => UploadedFile::fake()->createWithContent('video.mov', file_get_contents(base_path('tests/Fixtures/videos/short.mov'))), 'caption' => 'Prueba de funcionamiento'],
            ],
        ])->assertCreated()->assertJsonCount(3, 'data.evidences')
            ->assertJsonPath('data.evidences.0.caption', str_repeat('a', 255))
            ->assertJsonPath('data.evidences.1.caption', null)
            ->assertJsonPath('data.evidences.2.caption', 'Prueba de funcionamiento');

        foreach ($response->json('data.evidences') as $evidence) {
            Storage::disk('public')->assertExists($evidence['photo_evidence_path']);
            $this->assertDatabaseHas('daily_report_evidences', [
                'id' => $evidence['id'], 'daily_report_id' => $response->json('data.id'),
                'caption' => $evidence['caption'],
            ]);
        }
    }

    #[TestWith(['missing-file', 'evidences.1.file'])]
    #[TestWith(['long-caption', 'evidences.1.caption'])]
    #[TestWith(['invalid-caption', 'evidences.1.caption'])]
    #[TestWith(['unsupported-file', 'evidences.1.file'])]
    #[TestWith(['oversized', 'evidences.1.file'])]
    #[TestWith(['long-video', 'evidences.1.file'])]
    #[TestWith(['empty-array', 'evidences'])]
    #[TestWith(['not-array', 'evidences'])]
    #[TestWith(['both-contracts', 'evidence'])]
    public function test_invalid_arrays_are_rejected_before_any_file_is_saved(string $case, string $field): void
    {
        $second = ['file' => UploadedFile::fake()->image('second.jpg')];
        switch ($case) {
            case 'missing-file': $second = ['caption' => 'Sin archivo'];
                break;
            case 'long-caption': $second['caption'] = str_repeat('a', 256);
                break;
            case 'invalid-caption': $second['caption'] = ['invalid'];
                break;
            case 'unsupported-file': $second['file'] = UploadedFile::fake()->create('file.pdf', 1, 'application/pdf');
                break;
            case 'oversized': $second['file'] = UploadedFile::fake()->image('large.jpg')->size(76801);
                break;
            case 'long-video': $second['file'] = UploadedFile::fake()->createWithContent('long.mp4', file_get_contents(base_path('tests/Fixtures/videos/five-minutes.mp4')));
                break;
        }
        $payload = $this->payload('daily-reports') + ['evidences' => [
            ['file' => UploadedFile::fake()->image('first.jpg')], $second,
        ]];
        if ($case === 'empty-array') {
            $payload['evidences'] = [];
        } elseif ($case === 'not-array') {
            $payload['evidences'] = 'invalid';
        } elseif ($case === 'both-contracts') {
            $payload['evidence'] = UploadedFile::fake()->image('legacy.jpg');
        }

        $this->postJson($this->url('daily-reports'), $payload)->assertUnprocessable()->assertJsonValidationErrors($field);

        $this->assertDatabaseCount('daily_reports', 0);
        $this->assertDatabaseCount('daily_report_evidences', 0);
        Storage::disk('public')->assertDirectoryEmpty('/');
    }

    public function test_failure_on_the_second_evidence_removes_all_files_and_database_records(): void
    {
        Exceptions::fake();
        $created = 0;
        DailyReportEvidence::creating(function () use (&$created): void {
            if (++$created === 2) {
                throw new RuntimeException('Cannot save second evidence.');
            }
        });

        $this->postJson($this->url('daily-reports'), $this->payload('daily-reports') + ['evidences' => [
            ['file' => UploadedFile::fake()->image('first.jpg'), 'caption' => 'Primera'],
            ['file' => UploadedFile::fake()->image('second.jpg'), 'caption' => 'Segunda'],
        ]])->assertInternalServerError();

        $this->assertDatabaseCount('daily_reports', 0);
        $this->assertDatabaseCount('daily_report_evidences', 0);
        Storage::disk('public')->assertDirectoryEmpty('/');
    }

    public function test_failure_to_store_the_second_file_cleans_up_the_first(): void
    {
        $disk = Mockery::mock(FilesystemAdapter::class);
        Storage::shouldReceive('disk')->with('public')->andReturn($disk);
        $disk->shouldReceive('putFileAs')->twice()->andReturn('evidences/first.jpg', false);
        $disk->shouldReceive('delete')->once()->with(['evidences/first.jpg'])->andReturn(true);

        $this->postJson($this->url('daily-reports'), $this->payload('daily-reports') + ['evidences' => [
            ['file' => UploadedFile::fake()->image('first.jpg')],
            ['file' => UploadedFile::fake()->image('second.jpg')],
        ]])->assertInternalServerError();

        $this->assertDatabaseCount('daily_reports', 0);
        $this->assertDatabaseCount('daily_report_evidences', 0);
    }

    private function url(string $endpoint): string
    {
        return '/api/v1/projects/'.$this->project->id.'/'.$endpoint;
    }

    private function payload(string $endpoint): array
    {
        return $endpoint === 'nodes'
            ? ['node_label' => 'N-01', 'cable_meters' => 10]
            : ['work_hours' => 8, 'progress_increment' => 10, 'report_date' => '2026-11-09', 'summary_activities' => 'Cableado.'];
    }
}
