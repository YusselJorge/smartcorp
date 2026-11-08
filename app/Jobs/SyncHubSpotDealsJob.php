<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SyncHubSpotDealsJob implements ShouldQueue
{
    use Queueable;

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        sleep(2);

        Log::info("Simulación HubSpot: Negocios en etapa 'Ganado Ejecución' importados exitosamente.");
    }
}
