<?php

namespace App\Providers;

use App\Services\Imap\Contracts\ImapMailboxClient;
use App\Services\Imap\NativeImapMailboxClient;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(
            ImapMailboxClient::class,
            fn (): NativeImapMailboxClient => new NativeImapMailboxClient(config('imap')),
        );
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Vite::prefetch(concurrency: 3);
    }
}
