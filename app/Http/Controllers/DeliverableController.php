<?php

namespace App\Http\Controllers;

use App\Models\Document;
use App\Models\PendingDocument;
use App\Support\ModuleAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class DeliverableController extends Controller
{
    public function deliver(Request $request, int $id)
    {
        $pending = PendingDocument::findOrFail($id);
        if ($request->user()->hasRole('encargado_proyecto')) {
            app(DocumentController::class)->projectAccess($request, $pending->project_id);
        }
        abort_unless($pending->responsible_user_id === $request->user()->id || ModuleAccess::allows($request->user(), 'team'), 403);
        $request->validate(['file' => ['required', 'file', 'mimes:pdf,doc,docx,xls,xlsx,jpg,jpeg,png', 'max:20480']]);
        $path = null;
        try {
            $pending = DB::transaction(function () use ($request, $id, &$path) {
                $pending = PendingDocument::lockForUpdate()->findOrFail($id);
                abort_if($pending->status === 'entregado', 409, 'El entregable ya fue registrado.');
                $file = $request->file('file');
                $path = $file->store('deliverables/'.$pending->project_id, 'local');
                abort_if($path === false, 500, 'No se pudo guardar el archivo.');
                $doc = Document::create([
                    'project_id' => $pending->project_id, 'file_name' => $file->getClientOriginalName(),
                    'file_path' => $path, 'file_size_bytes' => $file->getSize(), 'mime_type' => $file->getMimeType(),
                    'classification' => 'operativo_instalaciones', 'source' => 'entregable',
                    'classified_by' => $request->user()->id, 'classified_at' => now(),
                ]);
                $pending->update(['status' => 'entregado', 'delivered_document_id' => $doc->id]);

                return $pending;
            });
        } catch (Throwable $error) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }
            throw $error;
        }

        return response()->json(['data' => $pending->load(['deliveredDocument', 'responsibleUser'])]);
    }

    public function download(Request $request, int $id)
    {
        $document = Document::findOrFail($id);
        if ($document->project_id && $request->user()->hasRole('encargado_proyecto')) {
            app(DocumentController::class)->projectAccess($request, $document->project_id);
        }
        $disk = $document->source === 'manual_upload' ? 'public' : 'local';
        abort_unless(Storage::disk($disk)->exists($document->file_path), 404, 'Archivo no disponible.');

        return Storage::disk($disk)->download($document->file_path, $document->file_name);
    }
}
