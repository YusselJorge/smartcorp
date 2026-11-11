<?php

namespace Tests\Feature;

use App\Models\DailyReport;
use App\Models\Project;
use App\Models\ProjectConformity;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use PHPUnit\Framework\Attributes\TestWith;
use RuntimeException;
use Tests\TestCase;

class ProjectConformityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
    }

    #[TestWith(['admin_global'])]
    #[TestWith(['director_operaciones'])]
    #[TestWith(['project_manager'])]
    #[TestWith(['encargado_proyecto'])]
    public function test_authorized_staff_can_issue_a_portal_link(string $role): void
    {
        $this->freezeTime();
        $project = $this->project();
        $response = $this->actingAs($this->user($role))->postJson("/api/v1/projects/{$project->id}/client-portal-link")
            ->assertOk()->assertJsonStructure(['portal_url', 'expires_at']);
        parse_str(parse_url($response->json('portal_url'), PHP_URL_QUERY), $query);
        $this->assertSame((string) now()->addDays(7)->timestamp, $query['expires']);
        $this->getJson($response->json('portal_url'))->assertOk()->assertJsonPath('project.id', $project->id);
    }

    public function test_guests_and_crew_cannot_issue_links(): void
    {
        $project = $this->project();
        $this->postJson("/api/v1/projects/{$project->id}/client-portal-link")->assertUnauthorized();
        $this->actingAs($this->user('apoyo_tecnico'))->postJson("/api/v1/projects/{$project->id}/client-portal-link")->assertForbidden();
    }

    public function test_portal_shows_only_the_latest_audited_approved_report_for_this_project(): void
    {
        $project = $this->project();
        $this->report($project, 'aprobado', '2026-11-01');
        $latest = $this->report($project, 'aprobado', '2026-11-02');
        $latest->evidences()->create(['photo_evidence_path' => 'evidences/test.jpg', 'caption' => 'Trabajo terminado']);
        $this->report($project, 'enviado', '2026-11-03');
        $this->report($project, 'con_observaciones', '2026-11-04');
        $this->report($project, 'aprobado', '2026-11-05')->update(['audited_by' => null]);
        $this->report($this->project('OTHER'), 'aprobado', '2026-11-06');

        $response = $this->getJson($this->portalUrl($project->id))->assertOk()
            ->assertJsonPath('latest_validated_report.id', $latest->id)
            ->assertJsonPath('latest_validated_report.evidences.0.caption', 'Trabajo terminado')
            ->assertJsonPath('conformity', null)
            ->assertJsonMissingPath('project.client_email')
            ->assertJsonMissingPath('latest_validated_report.auditor_comments');
        parse_str(parse_url($response->json('sign_url'), PHP_URL_QUERY), $signQuery);
        parse_str(parse_url($this->portalUrl($project->id), PHP_URL_QUERY), $portalQuery);
        $this->assertSame($portalQuery['expires'], $signQuery['expires']);
    }

    public function test_portal_returns_null_when_no_validated_report_exists(): void
    {
        $project = $this->project();
        $this->report($project, 'enviado', '2026-11-02');
        $this->getJson($this->portalUrl($project->id))->assertOk()->assertJsonPath('latest_validated_report', null);
    }

    public function test_unsigned_expired_and_tampered_links_are_rejected(): void
    {
        $project = $this->project();
        $other = $this->project('OTHER');
        $this->getJson("/api/v1/projects/{$project->id}/client-portal")->assertForbidden();
        $this->patchJson("/api/v1/projects/{$project->id}/conformity", [])->assertForbidden();
        $this->postJson("/api/v1/projects/{$project->id}/conformity", [])->assertForbidden();
        $this->getJson(URL::temporarySignedRoute('projects.client-portal', now()->subMinute(), ['id' => $project->id]))->assertForbidden();
        $this->postJson(URL::temporarySignedRoute('projects.conformity.sign', now()->subMinute(), ['id' => $project->id]), [
            'signature_image' => UploadedFile::fake()->image('firma.png'),
        ])->assertForbidden();
        $tampered = str_replace('/projects/'.$project->id.'/', '/projects/'.$other->id.'/', $this->portalUrl($project->id));
        $this->getJson($tampered)->assertForbidden();
        $tampered = str_replace('/projects/'.$project->id.'/', '/projects/'.$other->id.'/', $this->signUrl($project->id));
        $this->postJson($tampered, ['signature_image' => UploadedFile::fake()->image('firma.png')])->assertForbidden();
        $this->assertDatabaseCount('project_conformities', 0);
    }

    public function test_signing_persists_the_image_comments_fingerprint_and_real_flow_status_id(): void
    {
        Log::spy();
        $this->freezeTime();
        $project = $this->project();
        $report = $this->report($project, 'aprobado', '2026-11-02');
        ProjectStatus::create(['code' => '13', 'name' => 'En curso (regreso)']);
        $status = ProjectStatus::create(['code' => 'FLOW-13', 'name' => 'Conformidad recibida']);
        $this->assertNotSame(13, $status->id);
        $file = UploadedFile::fake()->image('firma.png');
        $hash = hash_file('sha256', $file->getRealPath());

        $portal = $this->getJson($this->portalUrl($project->id))->assertOk();
        $this->post($portal->json('sign_url'), [
            'signature_image' => $file, 'client_comments' => "Recibido.\nGracias.",
            'status_id' => 999999, 'project_id' => 999999, 'daily_report_id' => 999999,
            'signature_sha256' => 'forged', 'signed_at' => '2000-01-01',
        ], ['Accept' => 'application/json'])->assertOk()
            ->assertJsonPath('data.status_id', $status->id)
            ->assertJsonPath('data.status.code', 'FLOW-13')
            ->assertJsonPath('data.conformity.daily_report_id', $report->id)
            ->assertJsonMissingPath('data.conformity.signature_image_path')
            ->assertJsonMissingPath('data.conformity.signature_sha256');

        $conformity = ProjectConformity::sole();
        Storage::disk('local')->assertExists($conformity->signature_image_path);
        Storage::disk('public')->assertDirectoryEmpty('/');
        $this->assertSame($hash, $conformity->signature_sha256);
        $this->assertSame("Recibido.\nGracias.", $conformity->client_comments);
        $this->assertSame(now()->toDateTimeString(), $conformity->signed_at->toDateTimeString());
        $this->assertSame($status->id, $project->refresh()->status_id);
        $this->getJson($this->portalUrl($project->id))->assertOk()
            ->assertJsonPath('sign_url', null)->assertJsonPath('conformity.id', $conformity->id);
        Log::shouldHaveReceived('info')->once()->with('Conformidad del cliente recibida.', \Mockery::on(
            fn (array $context): bool => $context['project_id'] === $project->id && $context['signature_sha256'] === $hash && ! array_key_exists('signature_image', $context)
        ));
    }

    public function test_the_flow_status_is_created_once_and_signing_does_not_require_a_report(): void
    {
        foreach (['ONE', 'TWO'] as $code) {
            $project = $this->project($code);
            $this->patchJson($this->signUrl($project->id), ['signature_image' => UploadedFile::fake()->image('firma.jpg')])
                ->assertOk()->assertJsonPath('data.status.code', 'FLOW-13')
                ->assertJsonPath('data.conformity.daily_report_id', null);
        }
        $this->assertSame(1, ProjectStatus::where('code', 'FLOW-13')->count());
        $this->assertDatabaseCount('project_conformities', 2);
    }

    #[TestWith(['missing', 'signature_image'])]
    #[TestWith(['invalid', 'signature_image'])]
    #[TestWith(['too-large', 'signature_image'])]
    #[TestWith(['comments', 'client_comments'])]
    public function test_invalid_input_does_not_store_a_signature_or_change_status(string $case, string $field): void
    {
        $project = $this->project();
        $payload = ['signature_image' => UploadedFile::fake()->image('firma.png')];
        if ($case === 'missing') {
            $payload = ['digital_signature_hash' => str_repeat('a', 64)];
        } elseif ($case === 'invalid') {
            $payload['signature_image'] = UploadedFile::fake()->create('file.pdf', 10, 'application/pdf');
        } elseif ($case === 'too-large') {
            $payload['signature_image']->size(5121);
        } else {
            $payload['client_comments'] = ['invalid'];
        }
        $this->postJson($this->signUrl($project->id), $payload)->assertUnprocessable()->assertJsonValidationErrors($field);
        $this->assertDatabaseCount('project_conformities', 0);
        $this->assertDatabaseHas('projects', ['id' => $project->id, 'status_id' => $project->status_id]);
        Storage::disk('local')->assertDirectoryEmpty('/');
    }

    public function test_a_second_signature_does_not_overwrite_the_first(): void
    {
        $project = $this->project();
        $url = $this->signUrl($project->id);
        $this->postJson($url, ['signature_image' => UploadedFile::fake()->image('first.png'), 'client_comments' => 'Original'])->assertOk();
        $first = ProjectConformity::sole()->getAttributes();
        $this->postJson($url, ['signature_image' => UploadedFile::fake()->image('second.png'), 'client_comments' => 'Changed'])->assertConflict();
        $this->assertSame($first, ProjectConformity::sole()->getAttributes());
        $this->assertCount(1, Storage::disk('local')->allFiles());
    }

    public function test_storage_failure_does_not_change_the_project(): void
    {
        $project = $this->project();
        Storage::shouldReceive('disk')->with('local')->once()->andReturnSelf();
        Storage::shouldReceive('putFileAs')->once()->andReturn(false);
        $this->postJson($this->signUrl($project->id), ['signature_image' => UploadedFile::fake()->image('firma.png')])->assertInternalServerError();
        $this->assertDatabaseCount('project_conformities', 0);
        $this->assertDatabaseHas('projects', ['id' => $project->id, 'status_id' => $project->status_id]);
    }

    public function test_database_failure_rolls_back_the_conformity_and_deletes_the_image(): void
    {
        Exceptions::fake();
        $project = $this->project();
        Project::updating(function (): void {
            throw new RuntimeException('Cannot update project.');
        });
        $this->postJson($this->signUrl($project->id), ['signature_image' => UploadedFile::fake()->image('firma.png')])->assertInternalServerError();
        $this->assertDatabaseCount('project_conformities', 0);
        $this->assertDatabaseHas('projects', ['id' => $project->id, 'status_id' => $project->status_id]);
        Storage::disk('local')->assertDirectoryEmpty('/');
    }

    public function test_missing_projects_return_404_with_valid_links(): void
    {
        $this->getJson($this->portalUrl(999999))->assertNotFound();
        $this->postJson($this->signUrl(999999), ['signature_image' => UploadedFile::fake()->image('firma.png')])->assertNotFound();
    }

    private function portalUrl(int $id): string
    {
        return URL::temporarySignedRoute('projects.client-portal', now()->addDays(7), ['id' => $id]);
    }

    private function signUrl(int $id): string
    {
        return URL::temporarySignedRoute('projects.conformity.sign', now()->addDays(7), ['id' => $id]);
    }

    private function user(string $slug): User
    {
        $role = Role::firstOrCreate(['slug' => $slug], ['name' => $slug]);

        return User::factory()->hasAttached($role, [], 'roles')->create();
    }

    private function project(string $code = 'CONFORMITY-001'): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);

        return Project::create(['code' => $code, 'name' => 'Proyecto de prueba', 'client_name' => 'Cliente', 'status_id' => $status->id]);
    }

    private function report(Project $project, string $status, string $date): DailyReport
    {
        $user = $this->user('auditor_proyecto');

        return $project->dailyReports()->create([
            'reporter_id' => $user->id, 'audited_by' => $user->id, 'status' => $status,
            'report_date' => $date, 'work_hours' => 8, 'progress_increment' => 10, 'summary_activities' => 'Instalación finalizada.',
        ]);
    }
}
