<?php

namespace Database\Seeders;

use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DocumentSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $project = Project::query()->oldest('id')->first();

            if ($project === null) {
                $status = ProjectStatus::firstOrCreate(
                    ['code' => 'FLOW-02'],
                    [
                        'name' => 'Proyecto creado',
                        'description' => 'Estado del flujo operativo para proyectos creados por IMAP.',
                    ],
                );

                $project = Project::create([
                    'code' => 'SC-DEMO-001',
                    'name' => 'Implementación CCTV y cableado estructurado',
                    'client_name' => 'Cliente de demostración Smart.corp',
                    'status_id' => $status->id,
                    'source' => 'imap_email',
                ]);
            }

            $documents = [
                [
                    'external_id' => 'seed:document-workspace:plano-nodos',
                    'file_name' => 'Plano_Nodos_Planta_Baja.pdf',
                    'file_path' => 'imap/demo/Plano_Nodos_Planta_Baja.pdf',
                    'file_size_bytes' => 2458112,
                    'mime_type' => 'application/pdf',
                ],
                [
                    'external_id' => 'seed:document-workspace:cotizacion-cctv',
                    'file_name' => 'Cotizacion_Proveedor_CCTV.xlsx',
                    'file_path' => 'imap/demo/Cotizacion_Proveedor_CCTV.xlsx',
                    'file_size_bytes' => 184320,
                    'mime_type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                ],
                [
                    'external_id' => 'seed:document-workspace:memoria-tecnica',
                    'file_name' => 'Memoria_Tecnica_Cableado_Estructurado.docx',
                    'file_path' => 'imap/demo/Memoria_Tecnica_Cableado_Estructurado.docx',
                    'file_size_bytes' => 934112,
                    'mime_type' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                ],
            ];

            foreach ($documents as $document) {
                Document::updateOrCreate(
                    ['external_id' => $document['external_id']],
                    [
                        ...$document,
                        'project_id' => $project->id,
                        'source' => 'imap_email',
                        'classification' => 'no_clasificado',
                    ],
                );
            }
        });
    }
}
