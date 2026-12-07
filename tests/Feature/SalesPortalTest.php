<?php

namespace Tests\Feature;

use App\Models\DailyReport;
use App\Models\Project;
use App\Models\ProjectAssignment;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SalesPortalTest extends TestCase
{
    use RefreshDatabase;

    public function test_seller_only_sees_assigned_projects_and_real_commercial_data(): void
    {
        [$admin, $seller] = $this->usersWithRoles();
        $assignedProject = $this->project('SC-SALES-001');
        $this->project('SC-SALES-002');
        $this->assign($assignedProject, $seller, $admin);

        $assignedProject->update([
            'estimated_bom_cost' => 800,
            'amount' => 1000,
            'commercial_status' => 'pendiente',
        ]);
        $assignedProject->materialRequests()->create(['status' => 'pendiente'])
            ->materialRequestItems()->create([
                'material_name' => 'Panel solar',
                'quantity' => 2,
                'unit' => 'pieza',
            ]);
        $assignedProject->operationalBudgets()->create([
            'amount' => 250,
            'justification' => 'Viáticos de instalación',
        ]);
        $report = DailyReport::create([
            'project_id' => $assignedProject->id,
            'reporter_id' => $seller->id,
            'report_date' => '2026-12-01',
            'work_hours' => 8,
            'progress_increment' => 25,
            'summary_activities' => 'Instalación de estructura',
            'status' => 'aprobado',
            'audited_by' => $admin->id,
            'approved_by' => $admin->id,
        ]);
        $assignedProject->billingMilestones()->create([
            'daily_report_id' => $report->id,
            'name' => 'Avance de estructura',
            'amount' => 500,
            'progress_percentage' => 25,
        ]);

        $this->actingAs($seller)->withoutVite()->get('/portal-vendedor')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PortalVendedor', false)
                ->has('projects', 1)
                ->where('projects.0.id', $assignedProject->id)
                ->has('projects.0.material_requests', 1)
                ->has('projects.0.operational_budgets', 1)
                ->has('projects.0.billing_milestones', 1)
                ->where('projects.0.margin_percentage', 20)
                ->where('kpis.total_projects', 1)
                ->where('kpis.pending_operational_budgets', 1)
                ->where('kpis.pending_billing_milestones', 1)
                ->where('kpis.total_quoted_amount', 1000)
                ->where('kpis.total_calculated_margin', 200));

    }

    public function test_project_manager_cannot_access_or_authorize_the_sales_portal(): void
    {
        [$admin, $seller] = $this->usersWithRoles();
        $managerRole = Role::create(['name' => 'Project Manager', 'slug' => 'project_manager']);
        $manager = User::factory()->hasAttached($managerRole, [], 'roles')->create();
        $project = $this->project('SC-SALES-003');
        $this->assign($project, $seller, $admin);

        $this->actingAs($manager)->get('/portal-vendedor')->assertForbidden();
        $this->actingAs($manager)->postJson("/portal-vendedor/proyectos/{$project->id}/bom", [
            'status' => 'autorizado',
            'estimated_bom_cost' => 100,
            'amount' => 150,
        ])->assertForbidden();
    }

    public function test_seller_authorizes_bom_and_persists_margin_traceability(): void
    {
        [$admin, $seller] = $this->usersWithRoles();
        $project = $this->project('SC-SALES-004');
        $this->assign($project, $seller, $admin);

        $this->actingAs($seller)->postJson("/portal-vendedor/proyectos/{$project->id}/bom", [
            'status' => 'autorizado',
            'estimated_bom_cost' => 800,
            'amount' => 1000,
        ])->assertOk()->assertJsonPath('data.commercial_status', 'autorizado');

        $this->assertDatabaseHas('projects', [
            'id' => $project->id,
            'commercial_status' => 'autorizado',
            'estimated_bom_cost' => 800,
            'amount' => 1000,
            'calculated_margin' => 200,
            'bom_authorized_by' => $seller->id,
        ]);
        $this->assertNotNull($project->fresh()->bom_authorized_at);
    }

    public function test_adjustments_and_budget_rejection_require_and_persist_comments(): void
    {
        [$admin, $seller] = $this->usersWithRoles();
        $project = $this->project('SC-SALES-005');
        $this->assign($project, $seller, $admin);
        $budget = $project->operationalBudgets()->create([
            'amount' => 350,
            'justification' => 'Herramientas adicionales',
        ]);

        $this->actingAs($seller)->postJson("/portal-vendedor/proyectos/{$project->id}/bom", [
            'status' => 'ajustes_solicitados',
        ])->assertUnprocessable()->assertJsonValidationErrors('comments');

        $this->actingAs($seller)->postJson("/portal-vendedor/presupuestos/{$budget->id}/autorizar", [
            'status' => 'rechazado',
        ])->assertUnprocessable()->assertJsonValidationErrors('rejection_reason');

        $this->actingAs($seller)->postJson("/portal-vendedor/presupuestos/{$budget->id}/autorizar", [
            'status' => 'rechazado',
            'rejection_reason' => 'El gasto no está justificado.',
        ])->assertOk();

        $this->assertDatabaseHas('operational_budgets', [
            'id' => $budget->id,
            'status' => 'rechazado',
            'budget_authorized_by' => $seller->id,
            'rejection_reason' => 'El gasto no está justificado.',
        ]);
        $this->assertNotNull($budget->fresh()->budget_authorized_at);
    }

    public function test_billing_requires_a_technically_approved_daily_report(): void
    {
        [$admin, $seller] = $this->usersWithRoles();
        $project = $this->project('SC-SALES-006');
        $this->assign($project, $seller, $admin);
        $report = DailyReport::create([
            'project_id' => $project->id,
            'reporter_id' => $seller->id,
            'report_date' => '2026-12-02',
            'work_hours' => 8,
            'progress_increment' => 10,
            'summary_activities' => 'Trabajo pendiente de auditoría',
            'status' => 'enviado',
        ]);
        $milestone = $project->billingMilestones()->create([
            'daily_report_id' => $report->id,
            'name' => 'Hito no validado',
            'amount' => 600,
            'progress_percentage' => 10,
        ]);

        $this->actingAs($seller)->postJson("/portal-vendedor/hitos/{$milestone->id}/facturacion")
            ->assertUnprocessable();
        $this->assertDatabaseHas('billing_milestones', [
            'id' => $milestone->id,
            'status' => 'pendiente_pase',
            'billing_authorized_by' => null,
        ]);

        $report->update([
            'status' => 'aprobado',
            'audited_by' => $admin->id,
            'approved_by' => $admin->id,
        ]);

        $this->actingAs($seller)->postJson("/portal-vendedor/hitos/{$milestone->id}/facturacion", [
            'commercial_notes' => 'Enviar a facturación del mes.',
        ])->assertOk()->assertJsonPath('data.status', 'autorizado_facturacion');

        $this->assertDatabaseHas('billing_milestones', [
            'id' => $milestone->id,
            'status' => 'autorizado_facturacion',
            'billing_authorized_by' => $seller->id,
            'commercial_notes' => 'Enviar a facturación del mes.',
        ]);
    }

    public function test_inertia_actions_share_flash_messages_and_sales_permission_follows_role(): void
    {
        [$admin, $seller] = $this->usersWithRoles();
        $managerRole = Role::create(['name' => 'Project Manager', 'slug' => 'project_manager']);
        $manager = User::factory()->hasAttached($managerRole, [], 'roles')->create();

        $project = $this->project('SC-SALES-007');
        $this->assign($project, $seller, $admin);
        $budget = $project->operationalBudgets()->create([
            'amount' => 400,
            'justification' => 'Equipo de medición',
        ]);

        $this->actingAs($manager)->withoutVite()->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('permissions.sales', false));

        $this->actingAs($admin)->withoutVite()->get('/portal-vendedor')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PortalVendedor')
                ->where('permissions.sales', true));

        $this->actingAs($seller)->withoutVite()->get('/portal-vendedor')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PortalVendedor')
                ->where('permissions.sales', true));

        $response = $this->actingAs($seller)->from('/portal-vendedor')
            ->post("/portal-vendedor/presupuestos/{$budget->id}/autorizar", [
                'status' => 'autorizado',
            ]);

        $response->assertRedirect('/portal-vendedor')
            ->assertSessionHas('success', 'Presupuesto operativo autorizado correctamente.');

        $this->actingAs($seller)->withoutVite()->get('/portal-vendedor')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PortalVendedor')
                ->where('flash.success', 'Presupuesto operativo autorizado correctamente.')
                ->where('kpis.authorized_operational_budgets', 1));
    }

    /**
     * @return array{0: User, 1: User}
     */
    private function usersWithRoles(): array
    {
        $adminRole = Role::create(['name' => 'Administrador Global', 'slug' => 'admin_global']);
        $sellerRole = Role::create(['name' => 'Vendedor', 'slug' => 'vendedor']);

        return [
            User::factory()->hasAttached($adminRole, [], 'roles')->create(),
            User::factory()->hasAttached($sellerRole, [], 'roles')->create(),
        ];
    }

    private function project(string $code): Project
    {
        $status = ProjectStatus::firstOrCreate(['code' => '05'], ['name' => 'En curso']);

        return Project::create([
            'code' => $code,
            'name' => 'Proyecto comercial '.$code,
            'client_name' => 'Cliente de prueba',
            'status_id' => $status->id,
        ]);
    }

    private function assign(Project $project, User $seller, User $admin): void
    {
        ProjectAssignment::create([
            'project_id' => $project->id,
            'user_id' => $seller->id,
            'project_role' => 'vendedor',
            'assigned_by' => $admin->id,
            'assigned_at' => now(),
            'is_active' => true,
        ]);
    }
}
