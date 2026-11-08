<?php

namespace App\Console\Commands;

use App\Services\Imap\ImapProjectImporter;
use Illuminate\Console\Command;
use Throwable;

class FetchImapEmails extends Command
{
    protected $signature = 'imap:fetch {--limit= : Número máximo de correos no leídos a procesar}';

    protected $description = 'Importa proyectos y documentos desde correos IMAP no leídos';

    public function handle(ImapProjectImporter $importer): int
    {
        $limit = $this->option('limit');

        if ($limit !== null && filter_var($limit, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) === false) {
            $this->error('La opción --limit debe ser un entero mayor que cero.');

            return self::INVALID;
        }

        try {
            $summary = $importer->sync($limit !== null ? (int) $limit : null);
        } catch (Throwable $exception) {
            report($exception);
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->table(
            ['Encontrados', 'Procesados', 'Proyectos creados', 'Documentos creados', 'Errores'],
            [[
                $summary['messages_found'],
                $summary['messages_processed'],
                $summary['projects_created'],
                $summary['documents_created'],
                count($summary['failures']),
            ]],
        );

        foreach ($summary['failures'] as $failure) {
            $this->warn("UID {$failure['uid']}: {$failure['error']}");
        }

        return $summary['failures'] === [] ? self::SUCCESS : self::FAILURE;
    }
}
