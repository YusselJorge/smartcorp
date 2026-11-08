<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Project;
use App\Services\Imap\Data\ImapAttachment;
use App\Services\Imap\Data\ImapMessage;
use App\Services\Imap\ImapProjectImporter;
use App\Services\Imap\ProjectDataExtractor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\Fakes\FakeImapMailboxClient;
use Tests\TestCase;

class ImapProjectImporterTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_creates_projects_and_stores_attachments_from_unread_messages(): void
    {
        Storage::fake('local');
        $mailbox = new FakeImapMailboxClient([
            new ImapMessage(
                uid: 101,
                messageId: 'project-101@smartcorp.test',
                subject: '[Proyecto] Instalación de fibra',
                body: <<<'BODY'
Proyecto: Instalación de fibra Monterrey
Cliente: Industrias del Norte
Correo del cliente: proyectos@industrias.test
Dirección: Av. Industria 100
Código: SC-2026-101
SAP ID: SAP-9001
HubSpot ID: HS-42
BODY,
                fromEmail: 'diego@smartcorp.test',
                fromName: 'Diego Administración',
                attachments: [
                    new ImapAttachment('2', '../../Cotización Final.PDF', 'application/pdf', 'pdf-content'),
                ],
            ),
            new ImapMessage(
                uid: 102,
                messageId: 'project-102@smartcorp.test',
                subject: 'Proyecto: CCTV corporativo',
                body: "Cliente: Cliente Dos\nCódigo: SC-2026-102",
                fromEmail: 'ventas@smartcorp.test',
                fromName: 'Ventas Smartcorp',
            ),
        ]);

        $summary = (new ImapProjectImporter($mailbox, new ProjectDataExtractor))->sync();

        $this->assertSame(2, $summary['messages_processed']);
        $this->assertSame(2, $summary['projects_created']);
        $this->assertSame(1, $summary['documents_created']);
        $this->assertSame([], $summary['failures']);
        $this->assertSame([101, 102], $mailbox->markedAsRead);
        $this->assertTrue($mailbox->closed);

        $withSap = Project::with('status')->where('code', 'SC-2026-101')->firstOrFail();
        $withoutSap = Project::with('status')->where('code', 'SC-2026-102')->firstOrFail();

        $this->assertSame('Instalación de fibra Monterrey', $withSap->name);
        $this->assertSame('Industrias del Norte', $withSap->client_name);
        $this->assertSame('SAP-9001', $withSap->sap_id);
        $this->assertSame('Proyecto creado', $withSap->status->name);
        $this->assertSame('Pendiente de alta en SAP', $withoutSap->status->name);

        $document = Document::firstOrFail();
        $this->assertSame($withSap->id, $document->project_id);
        $this->assertSame('cotizacion-final.pdf', $document->file_name);
        $this->assertSame('imap_email', $document->source);
        $this->assertSame('no_clasificado', $document->classification);
        Storage::disk('local')->assertExists($document->file_path);
        $this->assertSame('pdf-content', Storage::disk('local')->get($document->file_path));

        $secondRun = (new ImapProjectImporter($mailbox, new ProjectDataExtractor))->sync();

        $this->assertSame(0, $secondRun['projects_created']);
        $this->assertSame(0, $secondRun['documents_created']);
        $this->assertDatabaseCount('projects', 2);
        $this->assertDatabaseCount('documents', 1);
    }
}
