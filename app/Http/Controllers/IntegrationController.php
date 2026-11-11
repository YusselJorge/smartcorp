<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\ProjectStatus;
use App\Services\Imap\ImapProjectImporter;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;
use UnexpectedValueException;

class IntegrationController extends Controller
{
    public function syncHubspot(): JsonResponse
    {
        $created = 0;
        $token = config('services.hubspot.token');

        if (blank($token)) {
            return response()->json([
                'success' => false,
                'message' => 'Falta configurar HUBSPOT_TOKEN.',
                'data' => ['projects_created' => 0],
            ], 503);
        }

        try {
            $client = Http::withToken($token)->acceptJson()->connectTimeout(10)->timeout(30);
            $pipelines = $this->hubspotPage($client, 'pipelines/deals');
            $stageIds = collect($pipelines['results'])->flatMap(fn (array $pipeline) => $pipeline['stages'] ?? [])
                ->filter(fn (array $stage) => ($stage['label'] ?? '') === 'Ganado Ejecución')
                ->pluck('id')->map(fn ($id) => (string) $id)->all();

            if ($stageIds === []) {
                return response()->json([
                    'success' => false,
                    'message' => 'No se encontró la etapa Ganado Ejecución en HubSpot.',
                    'data' => ['projects_created' => 0],
                ], 422);
            }

            $query = ['properties' => 'dealname,hubspot_owner_id,dealstage,amount', 'limit' => 100];
            $cursors = [];

            do {
                $page = $this->hubspotPage($client, 'objects/deals', $query);

                foreach ($page['results'] as $deal) {
                    if (! in_array((string) data_get($deal, 'properties.dealstage'), $stageIds, true)) {
                        continue;
                    }

                    $id = (string) ($deal['id'] ?? '');

                    if ($id === '' || strlen($id) > 100) {
                        throw new UnexpectedValueException('HubSpot devolvió un ID de negocio inválido.');
                    }

                    $project = DB::transaction(function () use ($deal, $id): Project {
                        $status = ProjectStatus::firstOrCreate(
                            ['code' => 'FLOW-02'],
                            ['name' => 'Proyecto creado'],
                        );

                        return Project::firstOrCreate(['hubspot_id' => $id], [
                            'code' => strlen($id) <= 27 ? 'HS-'.$id : 'HS-'.substr(hash('sha256', $id), 0, 27),
                            'name' => Str::limit(data_get($deal, 'properties.dealname') ?: 'Negocio '.$id, 255, ''),
                            'client_name' => 'Cliente por identificar',
                            'status_id' => $status->id,
                            'source' => 'hubspot',
                        ]);
                    });

                    $created += $project->wasRecentlyCreated ? 1 : 0;
                }

                $after = data_get($page, 'paging.next.after');

                if ($after !== null) {
                    if (! is_scalar($after) || in_array((string) $after, $cursors, true)) {
                        throw new UnexpectedValueException('HubSpot devolvió un cursor de paginación inválido.');
                    }

                    $cursors[] = $query['after'] = (string) $after;
                }
            } while ($after !== null);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'success' => false,
                'message' => 'No se pudo completar la sincronización HubSpot. Puedes reintentar sin duplicar proyectos.',
                'data' => ['projects_created' => $created],
            ], 502);
        }

        return response()->json([
            'success' => true,
            'message' => 'Sincronización HubSpot completada.',
            'data' => ['projects_created' => $created],
        ]);
    }

    public function syncImap(ImapProjectImporter $importer): JsonResponse
    {
        try {
            $summary = $importer->sync(existingProjectsOnly: true);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'success' => false,
                'message' => 'No se pudo completar la sincronización IMAP. Revisa la conexión y la configuración del buzón.',
            ], 502);
        }

        $summary['failures'] = array_map(fn (array $failure): array => [
            'uid' => $failure['uid'],
            'error' => 'No se pudo completar el correo. Revisa su referencia de proyecto y el registro del servidor.',
        ], $summary['failures']);

        return response()->json([
            'success' => $summary['failures'] === [],
            'message' => $summary['failures'] === []
                ? 'Sincronización IMAP completada.'
                : 'La sincronización terminó con correos pendientes de procesar.',
            'data' => $summary,
        ]);
    }

    /**
     * @param  array<string, int|string>  $query
     * @return array<string, mixed>
     */
    private function hubspotPage(PendingRequest $client, string $path, array $query = []): array
    {
        $response = $client->get('https://api.hubapi.com/crm/v3/'.$path, $query)->throw();
        $page = $response->json();

        if (! $response->successful() || ! is_array($page) || ! is_array($page['results'] ?? null)) {
            throw new UnexpectedValueException('HubSpot devolvió una respuesta inválida.');
        }

        return $page;
    }
}
