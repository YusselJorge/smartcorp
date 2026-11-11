<?php

namespace App\Http\Controllers;

use App\Models\Crew;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CrewController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:crews,name'],
            'leader_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'project_id' => ['nullable', 'integer', 'exists:projects,id'],
            'member_ids' => ['present', 'array'],
            'member_ids.*' => ['integer', 'distinct', Rule::exists('users', 'id')->where('is_active', true)],
        ]);
        $crew = DB::transaction(function () use ($data, $request) {
            $crew = Crew::create([
                'name' => $data['name'], 'leader_id' => $data['leader_id'],
                'project_id' => $data['project_id'] ?? null, 'created_by' => $request->user()->id,
            ]);
            $crew->members()->sync(array_unique([...$data['member_ids'], $data['leader_id']]));

            return $crew;
        });

        return response()->json(['data' => $crew->load(['leader', 'members', 'project.status'])], 201);
    }

    public function assignProject(Request $request, int $id)
    {
        $data = $request->validate(['project_id' => ['nullable', 'integer', 'exists:projects,id']]);
        $crew = Crew::findOrFail($id);
        $crew->update(['project_id' => $data['project_id'] ?? null]);

        return response()->json(['data' => $crew->load(['leader', 'members', 'project.status'])]);
    }
}
