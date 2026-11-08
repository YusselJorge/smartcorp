<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class IntegrationController extends Controller
{
    public function syncHubspot(): JsonResponse
    {
        // Mock local de la API v3: no utiliza credenciales ni realiza llamadas HTTP.
        $project = DB::transaction(function (): Project {
            $status = ProjectStatus::firstOrCreate(
                ['code' => 'FLOW-02'],
                ['name' => 'Proyecto creado']
            );
            $identifier = (string) Str::ulid();

            return Project::create([
                'code' => 'HS-'.$identifier,
                'hubspot_id' => 'mock-'.$identifier,
                'name' => 'Proyecto de prueba importado desde HubSpot',
                'client_name' => 'Cliente Extraído HubSpot',
                'status_id' => $status->id,
                'source' => 'hubspot_mock',
            ]);
        });

        return response()->json([
            'success' => true,
            'simulated' => true,
            'message' => 'Sincronización HubSpot simulada correctamente. Proyecto de prueba creado.',
            'data' => $project->fresh()->load('status'),
        ]);
    }

    public function syncImap(): JsonResponse
    {
        $project = Project::findOrFail(1);
        $identifier = (string) Str::ulid();

        // Solo se crea el registro de prueba; no se conecta al buzón ni se descarga un archivo.
        $document = Document::create([
            'project_id' => $project->id,
            'file_name' => 'documento-sap-'.$identifier.'.pdf',
            'file_path' => 'mocks/sap/documento-'.$identifier.'.pdf',
            'file_size_bytes' => 0,
            'mime_type' => 'application/pdf',
            'classification' => 'no_clasificado',
            'source' => 'sap_email_mock',
            'external_id' => 'imap-mock-'.$identifier,
        ]);

        return response()->json([
            'success' => true,
            'simulated' => true,
            'message' => 'Sincronización IMAP simulada correctamente. Documento de prueba creado.',
            'data' => $document->fresh(),
        ]);
    }
}
