<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class OperationalWebRoutesTest extends TestCase
{
    use RefreshDatabase;

    public function test_audit_page_receives_reports_with_their_project_and_reporter(): void
    {
        $project = $this->project();
        $role = Role::create(['slug' => 'auditor_proyecto', 'name' => 'Auditor']);
        $user = User::factory()->hasAttached($role, [], 'roles')->create();
        $report = $project->dailyReports()->create([
            'reporter_id' => $user->id, 'report_date' => '2026-11-10',
            'work_hours' => 8, 'progress_increment' => 10, 'summary_activities' => 'Instalación.',
        ]);

        $this->actingAs($user)->withoutVite()->get(route('auditoria.index'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Auditoria')
                ->has('reports', 1)
                ->where('reports.0.id', $report->id)
                ->where('reports.0.project.id', $project->id)
                ->where('reports.0.reporter.id', $user->id)
                ->has('reports.0.evidences', 0));
    }

    public function test_daily_report_page_receives_the_requested_project_instead_of_a_default(): void
    {
        $this->project('FIRST');
        $project = $this->project('REQUESTED');

        $this->actingAs(User::factory()->create())->withoutVite()->get(route('projects.daily_report', ['id' => $project->id]))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('ReporteDiario')
                ->where('project.id', $project->id)->where('project.code', 'REQUESTED')
                ->where('proyecto_id', $project->id));
    }

    public function test_client_portal_routes_render_the_project_and_conformity(): void
    {
        $project = $this->project();
        $conformity = $project->conformity()->create([
            'client_comments' => 'Recibido.', 'signature_image_path' => 'conformities/signature.png',
            'signature_sha256' => str_repeat('a', 64), 'signed_at' => now(),
        ]);

        foreach ([URL::temporarySignedRoute('projects.conformity.portal', now()->addHour(), ['id' => $project->id])] as $url) {
            $this->withoutVite()->get($url)->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component('PortalCliente')
                    ->where('project.id', $project->id)
                    ->where('conformity.id', $conformity->id)
                    ->where('conformity.client_comments', 'Recibido.'));
        }
    }

    #[TestWith(['projects.daily_report'])]
    #[TestWith(['projects.conformity.portal'])]
    public function test_project_pages_return_404_for_missing_projects(string $route): void
    {
        $url = $route === 'projects.conformity.portal'
            ? URL::temporarySignedRoute($route, now()->addHour(), ['id' => 999999])
            : route($route, ['id' => 999999]);
        $this->actingAs(User::factory()->create())->withoutVite()->get($url)->assertNotFound();
    }

    private function project(string $code = 'WEB-001'): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => 'FLOW-02'], ['name' => 'Proyecto creado']);

        return Project::create([
            'code' => $code, 'name' => 'Proyecto de pruebas', 'client_name' => 'Cliente', 'status_id' => $status->id,
        ]);
    }
}
