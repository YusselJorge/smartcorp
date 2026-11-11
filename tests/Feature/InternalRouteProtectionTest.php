<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class InternalRouteProtectionTest extends TestCase
{
    use RefreshDatabase;

    #[TestWith(['/dashboard'])]
    #[TestWith(['/proyectos'])]
    #[TestWith(['/equipo'])]
    #[TestWith(['/workspace/documentos'])]
    #[TestWith(['/workspace/encargado'])]
    #[TestWith(['/workspace-encargado'])]
    #[TestWith(['/reportes'])]
    #[TestWith(['/auditoria'])]
    #[TestWith(['/configuracion'])]
    #[TestWith(['/configuracion-global'])]
    #[TestWith(['/almacen'])]
    #[TestWith(['/operaciones'])]
    #[TestWith(['/operaciones-globales'])]
    #[TestWith(['/reporte-diario'])]
    #[TestWith(['/verificacion-nodos'])]
    #[TestWith(['/proyectos/1/kanban'])]
    #[TestWith(['/proyectos/1/operaciones'])]
    #[TestWith(['/proyectos/1/nodos'])]
    #[TestWith(['/proyectos/1/reporte-diario'])]
    public function test_internal_pages_redirect_guests_to_login(string $url): void
    {
        $this->get($url)->assertRedirect(route('login'));
    }

    public function test_guest_cannot_create_staff_through_the_web_route(): void
    {
        $this->post('/equipo', [])->assertRedirect(route('login'));
        $this->assertDatabaseCount('users', 0);
    }

    #[TestWith(['POST', '/api/v1/users'])]
    #[TestWith(['PATCH', '/api/v1/users/1/roles'])]
    #[TestWith(['GET', '/api/v1/projects/1/material-requests'])]
    #[TestWith(['PATCH', '/api/v1/material-requests/1/status'])]
    #[TestWith(['GET', '/api/v1/projects/1/pending-documents'])]
    #[TestWith(['POST', '/api/v1/projects/1/pending-documents'])]
    public function test_internal_api_endpoints_reject_guests(string $method, string $url): void
    {
        $this->json($method, $url)->assertUnauthorized();
    }

    public function test_public_home_does_not_disclose_the_staff_directory(): void
    {
        $this->withoutVite()->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Home')->missing('users')->missing('roles'));
    }

    public function test_client_project_page_requires_a_signed_link(): void
    {
        $this->get('/proyectos/1/conformidad')->assertForbidden();
        $this->withoutVite()->get('/portal-cliente')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('PortalCliente')->missing('project'));
    }
}
