<?php

namespace App\Http\Controllers;

use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DocumentController extends Controller
{
    public function index(): Response
    {
        $documents = Document::with('project')
            ->where('classification', 'no_clasificado')
            ->get();

        return Inertia::render('DocumentWorkspace', [
            'documents' => $documents,
        ]);
    }

    public function workspace(): Response
    {
        $documents = Document::with('project')
            ->where('classification', 'no_clasificado')
            ->get();

        return Inertia::render('ProjectManagerWorkspace', [
            'documents' => $documents,
        ]);
    }

    public function unclassified(): JsonResponse
    {
        return response()->json(
            Document::with('project')->where('classification', 'no_clasificado')->latest()->get(),
        );
    }

    public function classify(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'classification' => ['required', 'string', Rule::in([
                'tecnico_ingenieria',
                'operativo_instalaciones',
                'facturacion_finanzas',
                'contratos_comercial',
            ])],
        ]);

        $document = Document::findOrFail($id);
        $document->classification = $validated['classification'];
        $document->classified_by = $request->user()?->id;
        $document->classified_at = now();
        $document->save();

        return response()->json([
            'success' => true,
            'message' => 'Documento clasificado correctamente.',
            'data' => $document->fresh(),
        ]);
    }
}
