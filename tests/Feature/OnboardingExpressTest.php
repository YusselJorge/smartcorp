<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class OnboardingExpressTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role): User
    {
        return User::factory()->hasAttached(Role::firstOrCreate(['slug' => $role], ['name' => $role]), [], 'roles')->create();
    }

    private function project(?User $user = null): Project
    {
        $project = Project::create(['code' => fake()->unique()->bothify('SC-########'), 'name' => 'Obra', 'client_name' => 'Cliente',
            'sap_id' => fake()->uuid(), 'status_id' => ProjectStatus::firstOrCreate(['code' => '05'], ['name' => 'En curso'])->id]);
        if ($user) {
            $project->assignments()->create(['user_id' => $user->id, 'assigned_by' => $user->id, 'project_role' => 'lider_cuadrilla', 'is_active' => true]);
        }

        return $project;
    }

    public function test_access_scope_selection_and_empty_state(): void
    {
        $user = $this->user('lider_cuadrilla');
        $own = $this->project($user);
        $other = $this->project();
        $this->get('/incorporacion')->assertRedirect('/login');
        $this->get('/proyectos/'.$own->id.'/onboarding')->assertRedirect('/login');
        $this->actingAs($user)->withoutVite()->get('/incorporacion')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('OnboardingExpress')->has('projects', 1)->where('project.id', $own->id)
            ->where('kanbanSummary.counts.por_hacer', 0)->has('weeklyReports', 0));
        $this->get('/incorporacion?project_id='.$other->id)->assertForbidden();
        $this->get('/proyectos/'.$other->id.'/onboarding')->assertForbidden();
        $this->get('/proyectos/'.$own->id.'/onboarding?project_id='.$other->id)->assertOk()
            ->assertInertia(fn (Assert $p) => $p->where('project.id', $own->id));
        $own->assignments()->update(['is_active' => false]);
        $this->get('/incorporacion')->assertOk()->assertInertia(fn (Assert $p) => $p->has('projects', 0)->where('project', null));
        $this->get('/proyectos/'.$own->id.'/onboarding')->assertForbidden();
        $this->get('/incorporacion?project_id=invalid')->assertSessionHasErrors('project_id');
    }

    #[TestWith(['admin_global'])]
    #[TestWith(['project_manager'])]
    #[TestWith(['encargado_proyecto'])]
    #[TestWith(['lider_cuadrilla'])]
    #[TestWith(['apoyo_tecnico'])]
    public function test_document_allowlist_applies_to_every_role_and_download(string $role): void
    {
        Storage::fake('public');
        $user = $this->user($role);
        $project = $this->project($user);
        $other = $this->project();
        $documents = [];
        foreach (['tecnico_ingenieria', 'operativo_instalaciones', 'facturacion_finanzas', 'contratos_comercial', 'no_clasificado'] as $classification) {
            $documents[] = $project->documents()->create(['file_name' => $classification.'.pdf', 'file_path' => 'documents/'.$classification.'.pdf',
                'file_size_bytes' => 10, 'source' => 'manual_upload', 'classification' => $classification]);
        }
        Storage::disk('public')->put($documents[0]->file_path, 'technical');
        $this->actingAs($user)->withoutVite()->get('/proyectos/'.$project->id.'/onboarding')->assertOk()
            ->assertInertia(fn (Assert $p) => $p->has('technicalDocuments', 2)
                ->where('project.sap_id', $project->sap_id)->missing('project.amount')
                ->has('project.assignments.0.user.roles')->has('technicalDocuments.0.download_url'));
        $base = '/proyectos/'.$project->id.'/onboarding/documentos/';
        $this->get($base.$documents[0]->id)->assertOk()->assertDownload($documents[0]->file_name);
        foreach (array_slice($documents, 2) as $document) {
            $this->get($base.$document->id)->assertNotFound();
        }
        $this->get('/proyectos/'.$other->id.'/onboarding/documentos/'.$documents[0]->id)
            ->assertStatus(in_array($role, ['admin_global', 'project_manager', 'encargado_proyecto']) ? 404 : 403);
        if (in_array($role, ['admin_global', 'project_manager', 'encargado_proyecto'])) {
            $this->get('/incorporacion?project_id='.$other->id)->assertOk()->assertInertia(fn (Assert $p) => $p->has('projects', 2));
        }
    }

    public function test_weekly_history_boundaries_evidence_and_project_scoped_summaries(): void
    {
        $this->travelTo(now()->setDate(2026, 12, 7)->setTime(14, 30));
        $user = $this->user('lider_cuadrilla');
        $project = $this->project($user);
        $other = $this->project();
        foreach (['2026-11-29', '2026-11-30', '2026-12-07', '2026-12-08'] as $date) {
            $report = $project->dailyReports()->create(['reporter_id' => $user->id, 'report_date' => $date, 'work_hours' => 8, 'progress_increment' => 10, 'issues_encountered' => 'Lluvia']);
            $report->evidences()->create(['photo_evidence_path' => 'reports/evidence.png', 'caption' => 'Obra']);
        }
        $other->dailyReports()->create(['reporter_id' => $user->id, 'report_date' => '2026-12-07', 'work_hours' => 8, 'progress_increment' => 10]);
        foreach (['por_hacer', 'en_progreso', 'terminado'] as $status) {
            $project->tasks()->create(['title' => $status, 'status' => $status, 'priority' => 'media']);
        }
        $project->tasks()->create(['title' => 'Prioritaria', 'priority' => 'alta']);
        $other->tasks()->create(['title' => 'Ajena', 'priority' => 'alta', 'status' => 'en_progreso']);
        foreach (['pendiente', 'entregado', 'rechazado'] as $status) {
            $project->pendingDocuments()->create(['title' => $status, 'status' => $status, 'due_date' => '2026-12-09', 'responsible_user_id' => $user->id, 'created_by' => $user->id]);
        }
        foreach (range(1, 21) as $i) {
            $project->nodeVerifications()->create(['node_label' => 'N'.$i, 'verified_by' => $user->id, 'verified_at' => now()->subMinutes(22 - $i), 'cable_meters' => 10]);
        }
        $this->actingAs($user)->withoutVite()->get('/incorporacion')->assertOk()->assertInertia(fn (Assert $p) => $p
            ->has('weeklyReports', 2)->where('weeklyReports.0.report_date', '2026-12-07')->where('weeklyReports.1.report_date', '2026-11-30')
            ->where('weeklyReports.0.reporter.id', $user->id)->where('weeklyReports.0.issues_encountered', 'Lluvia')
            ->has('weeklyReports.0.evidences.0.url')->where('weeklyReports.0.work_hours', '8.00')
            ->where('kanbanSummary.counts', ['por_hacer' => 2, 'en_progreso' => 1, 'terminado' => 1])->has('kanbanSummary.tasks', 2)
            ->has('pendingDocuments', 1)->where('pendingDocuments.0.status', 'pendiente')
            ->has('recentNodes', 20)->where('recentNodes.0.node_label', 'N21'));

    }
}
