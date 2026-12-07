<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EncargadoWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role): User
    {
        return User::factory()->hasAttached(Role::firstOrCreate(['slug' => $role], ['name' => $role]), [], 'roles')->create();
    }

    private function project(?User $manager = null): Project
    {
        $project = Project::create(['code' => fake()->unique()->bothify('SC-########'), 'name' => 'Proyecto', 'client_name' => 'Cliente',
            'status_id' => ProjectStatus::firstOrCreate(['code' => '09'], ['name' => 'Revisión'])->id]);
        if ($manager) {
            $project->assignments()->create(['user_id' => $manager->id, 'project_role' => 'encargado_proyecto', 'assigned_by' => $manager->id, 'is_active' => true]);
        }

        return $project;
    }

    private function document(Project $project, string $classification = 'no_clasificado'): Document
    {
        return $project->documents()->create(['file_name' => 'plano.pdf', 'file_path' => 'imap/plano.pdf', 'file_size_bytes' => 100,
            'classification' => $classification, 'source' => 'imap_email']);
    }

    public function test_workspace_scopes_projects_and_alias_preserves_selection(): void
    {
        $manager = $this->user('encargado_proyecto');
        $project = $this->project($manager);
        $other = $this->project();
        $doc = $this->document($project);
        $this->document($other);
        $this->actingAs($manager)->withoutVite()->get('/workspace/encargado')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('ProjectManagerWorkspace')
                ->has('projects', 1)->where('selectedProject.id', $project->id)
                ->has('unclassifiedDocuments', 1)->where('unclassifiedDocuments.0.id', $doc->id)
                ->has('tasks', 0)->has('pendingDocuments', 0)->has('projectDocuments', 0));
        $this->get('/workspace/encargado?project_id='.$other->id)->assertForbidden();
        $this->get('/workspace-encargado?project_id='.$project->id)->assertRedirect('/workspace/encargado?project_id='.$project->id);
        $this->actingAs($this->user('admin_global'))->get('/workspace/encargado')->assertInertia(fn (Assert $page) => $page->has('projects', 2));
    }

    public function test_all_workspace_mutations_persist_and_reject_cross_project_links(): void
    {
        Storage::fake('public');
        $manager = $this->user('encargado_proyecto');
        $project = $this->project($manager);
        $other = $this->project();
        $doc = $this->document($project);
        $otherDoc = $this->document($other);
        $base = '/workspace/proyectos/'.$project->id;
        $this->actingAs($manager);
        $this->patchJson('/workspace/documentos/'.$doc->id.'/clasificar', ['project_id' => $other->id, 'classification' => 'tecnico_ingenieria'])->assertForbidden();
        $this->patchJson('/workspace/documentos/'.$doc->id.'/clasificar', ['project_id' => $project->id, 'classification' => 'tecnico_ingenieria'])->assertOk();
        $this->assertDatabaseHas('documents', ['id' => $doc->id, 'classified_by' => $manager->id, 'classification' => 'tecnico_ingenieria']);
        $this->assertNotNull($doc->fresh()->classified_at);
        $upload = $this->postJson($base.'/documentos', ['file' => UploadedFile::fake()->create('manual.pdf', 10, 'application/pdf'), 'classification' => 'operativo_instalaciones'])->assertCreated();
        Storage::disk('public')->assertExists($upload->json('data.file_path'));
        $this->assertDatabaseHas('documents', ['id' => $upload->json('data.id'), 'source' => 'manual_upload']);
        $pending = $this->postJson($base.'/pendientes', ['title' => 'Plano', 'due_date' => '2026-12-20', 'responsible_user_id' => $manager->id])->assertCreated()->json('data.id');
        $this->patchJson('/workspace/pendientes/'.$pending.'/estado', ['status' => 'entregado', 'delivered_document_id' => $otherDoc->id])->assertUnprocessable();
        $this->patchJson('/workspace/pendientes/'.$pending.'/estado', ['status' => 'entregado', 'delivered_document_id' => $doc->id])->assertOk();
        $this->assertDatabaseHas('pending_documents', ['id' => $pending, 'status' => 'entregado', 'created_by' => $manager->id, 'delivered_document_id' => $doc->id]);
        $task = $this->postJson($base.'/tareas', ['title' => 'Revisar planos', 'priority' => 'alta', 'assigned_to' => $manager->id])->assertCreated()->json('data.id');
        $this->patchJson('/workspace/tareas/'.$task.'/estado', ['status' => 'terminado'])->assertOk();
        $this->assertNotNull(Task::findOrFail($task)->completed_at);
        $this->patchJson('/workspace/tareas/'.$task.'/estado', ['status' => 'en_progreso'])->assertOk();
        $this->assertDatabaseHas('tasks', ['id' => $task, 'status' => 'en_progreso', 'completed_at' => null]);
        $this->patchJson($base.'/solicitar-auditoria')->assertUnprocessable();
        $project->dailyReports()->create(['reporter_id' => $manager->id, 'report_date' => '2026-12-07', 'work_hours' => 8, 'progress_increment' => 10]);
        $this->patchJson($base.'/solicitar-auditoria')->assertOk()->assertJsonPath('data.status.code', '09');
        $this->postJson('/workspace/proyectos/'.$other->id.'/tareas', ['title' => 'Intrusión', 'priority' => 'alta'])->assertForbidden();
    }

    public function test_pm_and_field_cannot_access_inbox_or_mutate_workspace(): void
    {
        $project = $this->project();
        $doc = $this->document($project);
        $this->get('/workspace/encargado')->assertRedirect('/login');
        foreach (['project_manager', 'lider_cuadrilla', 'apoyo_tecnico'] as $role) {
            $this->actingAs($this->user($role));
            foreach (['/workspace/encargado', '/workspace-encargado', '/workspace/documentos', '/api/v1/documents/unclassified'] as $url) {
                $this->getJson($url)->assertForbidden();
            }
            $this->patchJson('/api/v1/documents/'.$doc->id.'/classify', ['classification' => 'tecnico_ingenieria'])->assertForbidden();
            $this->patchJson('/workspace/documentos/'.$doc->id.'/clasificar')->assertForbidden();
            foreach (['documentos', 'pendientes', 'tareas'] as $action) {
                $this->postJson('/workspace/proyectos/'.$project->id.'/'.$action)->assertForbidden();
            }
            $this->patchJson('/workspace/proyectos/'.$project->id.'/solicitar-auditoria')->assertForbidden();
            $this->postJson('/api/v1/integrations/imap/trigger-sync')->assertForbidden();
        }
    }

    public function test_field_queries_and_downloads_exclude_financial_documents(): void
    {
        $project = $this->project();
        $technical = $this->document($project, 'tecnico_ingenieria');
        $financial = $this->document($project, 'facturacion_finanzas');
        $commercial = $this->document($project, 'contratos_comercial');
        $field = $this->user('lider_cuadrilla');
        $project->pendingDocuments()->create(['title' => 'Entrega', 'due_date' => '2026-12-20', 'responsible_user_id' => $field->id, 'created_by' => $field->id, 'delivered_document_id' => $financial->id]);
        foreach ([$field, $this->user('apoyo_tecnico')] as $user) {
            $project->assignments()->create(['user_id' => $user->id, 'assigned_by' => $user->id, 'project_role' => 'apoyo_tecnico', 'is_active' => true]);
            $this->actingAs($user)->withoutVite()->get('/incorporacion?project_id='.$project->id)
                ->assertInertia(fn (Assert $page) => $page->has('technicalDocuments', 1)->where('technicalDocuments.0.id', $technical->id));
            $this->getJson('/api/v1/projects/'.$project->id.'/pending-documents')->assertOk()->assertJsonPath('0.delivered_document', null);
            foreach ([$financial, $commercial] as $document) {
                $this->getJson('/api/v1/documents/'.$document->id.'/download')->assertNotFound();
            }
        }
    }
}
