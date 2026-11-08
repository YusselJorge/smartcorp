<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class ProcessIMAPEmailsJob implements ShouldQueue
{
    use Queueable;

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        sleep(2);

        Log::info('Simulación IMAP: Correo extraído, adjuntos descargados y guardado como documento no clasificado.');
    }
}
