<?php

namespace App\Services\Imap;

use App\Models\Document;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Services\Imap\Contracts\ImapMailboxClient;
use App\Services\Imap\Data\ImapAttachment;
use App\Services\Imap\Data\ImapMessage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class ImapProjectImporter
{
    public function __construct(
        private readonly ImapMailboxClient $mailbox,
        private readonly ProjectDataExtractor $extractor,
    ) {}

    /**
     * @return array{
     *     messages_found: int,
     *     messages_processed: int,
     *     projects_created: int,
     *     documents_created: int,
     *     failures: list<array{uid: int, error: string}>
     * }
     */
    public function sync(?int $limit = null, bool $existingProjectsOnly = false): array
    {
        $limit = max(1, min($limit ?? (int) config('imap.max_messages', 50), 500));

        try {
            $messages = $this->mailbox->unreadMessages($limit);
            $summary = [
                'messages_found' => count($messages),
                'messages_processed' => 0,
                'projects_created' => 0,
                'documents_created' => 0,
                'failures' => [],
            ];

            foreach ($messages as $message) {
                try {
                    $result = $this->importMessage($message, $existingProjectsOnly);
                    $summary['projects_created'] += $result['project_created'];
                    $summary['documents_created'] += $result['documents_created'];
                    $this->mailbox->markAsRead($message->uid);
                    $summary['messages_processed']++;
                } catch (Throwable $exception) {
                    Log::error('No se pudo importar un correo IMAP.', [
                        'uid' => $message->uid,
                        'message_id_hash' => $message->key(),
                        'exception' => $exception,
                    ]);

                    $summary['failures'][] = [
                        'uid' => $message->uid,
                        'error' => $exception->getMessage(),
                    ];
                }
            }
        } finally {
            $this->mailbox->close();
        }

        return $summary;
    }

    /**
     * @return array{project_created: int, documents_created: int}
     */
    private function importMessage(ImapMessage $message, bool $existingProjectsOnly): array
    {
        $storedPaths = [];

        try {
            return DB::transaction(function () use ($message, $existingProjectsOnly, &$storedPaths): array {
                $data = $this->extractor->extract($message);
                $project = $existingProjectsOnly ? $this->existingProject($data) : null;

                if ($project === null) {
                    $hasSapId = filled($data['sap_id']);
                    $status = ProjectStatus::firstOrCreate(
                        ['code' => $hasSapId ? 'FLOW-02' : 'FLOW-03'],
                        [
                            'name' => $hasSapId ? 'Proyecto creado' : 'Pendiente de alta en SAP',
                            'description' => 'Estado del flujo operativo para proyectos creados por IMAP.',
                        ],
                    );

                    $project = Project::firstOrCreate(
                        ['code' => $data['code']],
                        [
                            'name' => $data['name'],
                            'client_name' => $data['client_name'],
                            'client_email' => $data['client_email'],
                            'address' => $data['address'],
                            'sap_id' => $data['sap_id'],
                            'hubspot_id' => $data['hubspot_id'],
                            'status_id' => $status->id,
                            'source' => 'imap_email',
                            'created_by' => null,
                        ],
                    );
                }

                $documentsCreated = 0;

                foreach ($message->attachments as $attachment) {
                    $documentsCreated += $this->storeAttachment($project, $message, $attachment, $storedPaths);
                }

                return [
                    'project_created' => $project->wasRecentlyCreated ? 1 : 0,
                    'documents_created' => $documentsCreated,
                ];
            });
        } catch (Throwable $exception) {
            foreach ($storedPaths as $path) {
                Storage::disk('local')->delete($path);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, string|null>  $data
     */
    private function existingProject(array $data): Project
    {
        $query = Project::where('code', $data['code']);

        foreach (['sap_id', 'hubspot_id'] as $field) {
            if (filled($data[$field])) {
                $query->orWhere($field === 'sap_id' ? 'sap_code' : $field, $data[$field]);
            }
        }

        $projects = $query->limit(2)->get();

        if ($projects->count() !== 1) {
            throw new RuntimeException('El correo debe identificar un único proyecto existente mediante Código, SAP ID o HubSpot ID.');
        }

        return $projects->first();
    }

    /**
     * @param  list<string>  $storedPaths
     */
    private function storeAttachment(
        Project $project,
        ImapMessage $message,
        ImapAttachment $attachment,
        array &$storedPaths,
    ): int {
        $externalId = 'imap:'.$message->key().':'.$attachment->partNumber;

        if (Document::where('external_id', $externalId)->exists()) {
            return 0;
        }

        $size = strlen($attachment->contents);
        $maximum = (int) config('imap.max_attachment_bytes', 26214400);

        if ($size > $maximum) {
            throw new RuntimeException("El adjunto {$attachment->fileName} supera el límite configurado de {$maximum} bytes.");
        }

        $fileName = $this->safeFileName($attachment->fileName);
        $path = "imap/projects/{$project->id}/{$message->key()}/{$attachment->partNumber}-{$fileName}";

        if (! Storage::disk('local')->put($path, $attachment->contents)) {
            throw new RuntimeException("No se pudo guardar el adjunto {$fileName}.");
        }

        $storedPaths[] = $path;
        Document::create([
            'project_id' => $project->id,
            'file_name' => $fileName,
            'file_path' => $path,
            'file_size_bytes' => $size,
            'mime_type' => Str::limit($attachment->mimeType, 150, ''),
            'classification' => 'no_clasificado',
            'source' => 'imap_email',
            'external_id' => $externalId,
        ]);

        return 1;
    }

    private function safeFileName(string $fileName): string
    {
        $fileName = str_replace("\0", '', $fileName);
        $fileName = basename(str_replace('\\', '/', $fileName));
        $extension = strtolower((string) pathinfo($fileName, PATHINFO_EXTENSION));
        $extension = preg_replace('/[^a-z0-9]+/', '', $extension) ?? '';
        $base = (string) pathinfo($fileName, PATHINFO_FILENAME);
        $base = Str::slug($base);
        $base = Str::limit($base !== '' ? $base : 'adjunto', 180, '');

        return $extension !== '' ? "{$base}.".Str::limit($extension, 15, '') : $base;
    }
}
