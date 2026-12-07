<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DocumentWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $role = Role::create(['slug' => 'admin_global', 'name' => 'Administrador']);
        $this->actingAs(User::factory()->hasAttached($role, [], 'roles')->create())->withoutVite();
    }

    public function test_encargado_route_renders_the_project_manager_workspace(): void
    {
        $this->get(route('workspace.encargado', absolute: false))
            ->assertRedirect(route('workspace.manager'));
        $this->get(route('workspace.manager', absolute: false))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('ProjectManagerWorkspace'));
    }

    public function test_only_unclassified_documents_are_rendered_with_their_project(): void
    {
        $status = ProjectStatus::create([
            'code' => 'FLOW-02',
            'name' => 'Proyecto creado',
        ]);
        $project = Project::create([
            'code' => 'SC-DOC-001',
            'name' => 'Proyecto con documentos',
            'client_name' => 'Cliente de prueba',
            'status_id' => $status->id,
        ]);
        $pending = Document::create([
            'project_id' => $project->id,
            'file_name' => 'plano.pdf',
            'file_path' => 'imap/projects/1/plano.pdf',
            'file_size_bytes' => 1024,
            'mime_type' => 'application/pdf',
            'classification' => 'no_clasificado',
            'source' => 'imap_email',
        ]);
        Document::create([
            'project_id' => $project->id,
            'file_name' => 'contrato.pdf',
            'file_path' => 'imap/projects/1/contrato.pdf',
            'file_size_bytes' => 2048,
            'mime_type' => 'application/pdf',
            'classification' => 'contratos_comercial',
            'source' => 'imap_email',
        ]);

        $this->get('/workspace/documentos')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('DocumentWorkspace')
                ->has('documents', 1)
                ->where('documents.0.id', $pending->id)
                ->where('documents.0.classification', 'no_clasificado')
                ->where('documents.0.project.id', $project->id)
                ->where('documents.0.project.code', 'SC-DOC-001')
            );
    }
}
