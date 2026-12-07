<?php

namespace App\Http\Controllers;

use App\Models\BillingMilestone;
use App\Models\OperationalBudget;
use App\Models\Project;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;

class SalesPortalController extends Controller
{
    private const SALES_ROLE_SLUGS = ['vendedor', 'ejecutivo_comercial'];

    private const BOM_STATUSES = ['autorizado', 'ajustes_solicitados'];

    private const BUDGET_STATUSES = ['autorizado', 'rechazado'];

    public function index(Request $request): InertiaResponse
    {
        $user = $this->assertSalesAccess($request);
        $projectQuery = $this->projectQueryFor($user);
        $projectIds = (clone $projectQuery)->pluck('projects.id');
        $projects = (clone $projectQuery)
            ->with([
                'status:id,code,name,color_hex',
                'bomAuthorizedBy:id,name',
                'materialRequests' => fn (Relation $query) => $query
                    ->with('materialRequestItems')
                    ->latest('id'),
                'operationalBudgets' => fn (Relation $query) => $query
                    ->with('authorizedBy:id,name')
                    ->latest('id'),
                'billingMilestones' => fn (Relation $query) => $query
                    ->where('status', 'pendiente_pase')
                    ->whereHas('dailyReport', fn (Builder $reportQuery) => $reportQuery
                        ->where('status', 'aprobado')
                        ->whereNotNull('audited_by'))
                    ->with([
                        'dailyReport:id,project_id,reporter_id,report_date,status,audited_by,approved_by',
                        'dailyReport.auditor:id,name',
                    ])
                    ->latest('id'),
            ])
            ->latest('projects.id')
            ->get();

        $projects->each(fn (Project $project) => $project->setAttribute(
            'margin_percentage',
            $this->marginPercentage($project),
        ));

        return Inertia::render('PortalVendedor', [
            'projects' => $projects,
            'kpis' => $this->kpis($projectQuery, $projectIds),
        ]);
    }

    public function authorizeBom(Request $request, Project $project): JsonResponse|RedirectResponse
    {
        $user = $this->assertSalesAccess($request);
        $this->assertProjectAccess($user, $project);
        $this->mergeActionInput($request, 'comments', 'comment');
        $request->merge(['status' => $request->input('status', $request->input('decision'))]);

        $validated = $request->validate([
            'status' => ['required', Rule::in(self::BOM_STATUSES)],
            'comments' => ['nullable', 'string', 'max:5000', 'required_if:status,ajustes_solicitados'],
            'estimated_bom_cost' => ['nullable', 'numeric', 'gte:0'],
            'amount' => ['nullable', 'numeric', 'gte:0'],
        ]);

        $updatedProject = DB::transaction(function () use ($project, $user, $validated): Project {
            $lockedProject = Project::query()->lockForUpdate()->findOrFail($project->id);
            abort_if(
                $lockedProject->commercial_status === 'autorizado',
                409,
                'El BOM ya fue autorizado y no puede volver a procesarse.',
            );

            $estimatedBomCost = array_key_exists('estimated_bom_cost', $validated)
                ? $validated['estimated_bom_cost']
                : $lockedProject->estimated_bom_cost;
            $amount = array_key_exists('amount', $validated)
                ? $validated['amount']
                : $lockedProject->amount;

            if ($validated['status'] === 'autorizado' && ($estimatedBomCost === null || $amount === null)) {
                throw ValidationException::withMessages([
                    'amount' => 'El costo estimado del BOM y el monto cotizado son obligatorios para autorizar.',
                ]);
            }

            $calculatedMargin = $estimatedBomCost !== null && $amount !== null
                ? round((float) $amount - (float) $estimatedBomCost, 2)
                : null;

            $lockedProject->update([
                'estimated_bom_cost' => $estimatedBomCost,
                'amount' => $amount,
                'calculated_margin' => $calculatedMargin,
                'commercial_status' => $validated['status'],
                'bom_authorized_by' => $user->id,
                'bom_authorized_at' => now(),
                'comments' => $validated['comments'] ?? null,
            ]);

            return $lockedProject->fresh()->load('bomAuthorizedBy:id,name');
        });

        $message = $validated['status'] === 'autorizado'
            ? 'BOM autorizado correctamente.'
            : 'Se solicitaron ajustes al BOM correctamente.';

        return $this->actionResponse($request, $message, $updatedProject);
    }

    public function authorizeBudget(Request $request, int $id): JsonResponse|RedirectResponse
    {
        $user = $this->assertSalesAccess($request);
        $this->mergeActionInput($request, 'rejection_reason', 'comments');
        $request->merge(['status' => $request->input('status', $request->input('decision'))]);

        $validated = $request->validate([
            'status' => ['required', Rule::in(self::BUDGET_STATUSES)],
            'rejection_reason' => ['nullable', 'string', 'max:5000', 'required_if:status,rechazado'],
        ]);
        $budget = OperationalBudget::query()->with('project')->findOrFail($id);
        $this->assertProjectAccess($user, $budget->project);

        $updatedBudget = DB::transaction(function () use ($budget, $user, $validated): OperationalBudget {
            $lockedBudget = OperationalBudget::query()->lockForUpdate()->findOrFail($budget->id);
            abort_if(
                $lockedBudget->status !== 'pendiente',
                409,
                'El presupuesto operativo ya fue procesado.',
            );

            $lockedBudget->update([
                'status' => $validated['status'],
                'budget_authorized_by' => $user->id,
                'budget_authorized_at' => now(),
                'rejection_reason' => $validated['rejection_reason'] ?? null,
            ]);

            return $lockedBudget->fresh()->load(['project', 'authorizedBy:id,name']);
        });

        $message = $validated['status'] === 'autorizado'
            ? 'Presupuesto operativo autorizado correctamente.'
            : 'Presupuesto operativo rechazado correctamente.';

        return $this->actionResponse($request, $message, $updatedBudget);
    }

    public function authorizeBilling(Request $request, int $id): JsonResponse|RedirectResponse
    {
        $user = $this->assertSalesAccess($request);
        $this->mergeActionInput($request, 'commercial_notes', 'notes');
        $validated = $request->validate([
            'commercial_notes' => ['nullable', 'string', 'max:5000'],
        ]);
        $milestone = BillingMilestone::query()
            ->with(['project', 'dailyReport'])
            ->findOrFail($id);
        $this->assertProjectAccess($user, $milestone->project);

        $updatedMilestone = DB::transaction(function () use ($milestone, $user, $validated): BillingMilestone {
            $lockedMilestone = BillingMilestone::query()->lockForUpdate()->findOrFail($milestone->id);
            abort_if(
                $lockedMilestone->status !== 'pendiente_pase',
                409,
                'El hito ya fue procesado para facturación.',
            );

            $report = $lockedMilestone->load('dailyReport')->dailyReport;
            abort_unless(
                $report !== null
                    && $report->project_id === $lockedMilestone->project_id
                    && $report->status === 'aprobado'
                    && $report->audited_by !== null,
                422,
                'El hito solo puede pasar a facturación después de una validación técnica aprobada.',
            );

            $lockedMilestone->update([
                'status' => 'autorizado_facturacion',
                'billing_authorized_by' => $user->id,
                'billing_authorized_at' => now(),
                'commercial_notes' => $validated['commercial_notes'] ?? null,
            ]);

            return $lockedMilestone->fresh()->load(['project', 'dailyReport', 'authorizedBy:id,name']);
        });

        return $this->actionResponse(
            $request,
            'Pase a facturación autorizado correctamente.',
            $updatedMilestone,
        );
    }

    private function assertSalesAccess(Request $request): User
    {
        $user = $request->user();
        abort_unless(
            $user instanceof User
                && $user->is_active
                && ! $user->hasRole('project_manager')
                && $user->roles()->where(function (Builder $query) {
                    $query->where('slug', 'admin_global')->orWhereIn('slug', self::SALES_ROLE_SLUGS);
                })->exists(),
            403,
            'Solo vendedores, ejecutivos comerciales y administradores globales pueden acceder a este módulo.',
        );

        return $user;
    }

    private function assertProjectAccess(User $user, Project $project): void
    {
        if ($this->isAdmin($user)) {
            return;
        }

        abort_unless(
            $project->assignments()
                ->where('user_id', $user->id)
                ->where('is_active', true)
                ->exists(),
            403,
            'El proyecto no está asignado al vendedor autenticado.',
        );
    }

    private function projectQueryFor(User $user): Builder
    {
        return Project::query()->when(
            ! $this->isAdmin($user),
            fn (Builder $query) => $query->whereHas('assignments', fn (Builder $assignmentQuery) => $assignmentQuery
                ->where('user_id', $user->id)
                ->where('is_active', true)),
        );
    }

    private function kpis(Builder $projectQuery, Collection $projectIds): array
    {
        $pendingBillingQuery = BillingMilestone::query()
            ->whereIn('project_id', $projectIds->all())
            ->where('status', 'pendiente_pase')
            ->whereHas('dailyReport', fn (Builder $query) => $query
                ->where('status', 'aprobado')
                ->whereNotNull('audited_by'));
        $budgetQuery = OperationalBudget::query()->whereIn('project_id', $projectIds->all());

        $margin = (clone $projectQuery)
            ->selectRaw('COALESCE(SUM(COALESCE(calculated_margin, amount - estimated_bom_cost)), 0) AS total_margin')
            ->value('total_margin');

        return [
            'total_projects' => (clone $projectQuery)->count(),
            'pending_boms' => (clone $projectQuery)->where('commercial_status', 'pendiente')->count(),
            'boms_requiring_adjustments' => (clone $projectQuery)->where('commercial_status', 'ajustes_solicitados')->count(),
            'authorized_boms' => (clone $projectQuery)->where('commercial_status', 'autorizado')->count(),
            'total_quoted_amount' => $this->money($projectQuery->sum('amount')),
            'total_calculated_margin' => $this->money($margin),
            'pending_operational_budgets' => (clone $budgetQuery)->where('status', 'pendiente')->count(),
            'authorized_operational_budgets' => (clone $budgetQuery)->where('status', 'autorizado')->count(),
            'rejected_operational_budgets' => (clone $budgetQuery)->where('status', 'rechazado')->count(),
            'pending_billing_milestones' => (clone $pendingBillingQuery)->count(),
            'authorized_billing_milestones' => BillingMilestone::query()
                ->whereIn('project_id', $projectIds->all())
                ->where('status', 'autorizado_facturacion')
                ->count(),
            'authorized_billing_amount' => $this->money(
                BillingMilestone::query()
                    ->whereIn('project_id', $projectIds->all())
                    ->where('status', 'autorizado_facturacion')
                    ->sum('amount'),
            ),
        ];
    }

    private function actionResponse(Request $request, string $message, Model $model): JsonResponse|RedirectResponse
    {
        if ($request->expectsJson()) {
            return response()->json([
                'success' => true,
                'message' => $message,
                'data' => $model,
            ]);
        }

        return back()->with('success', $message);
    }

    private function mergeActionInput(Request $request, string $target, string $alias): void
    {
        if (! $request->has($target) && $request->has($alias)) {
            $request->merge([$target => $request->input($alias)]);
        }
    }

    private function isAdmin(User $user): bool
    {
        return $user->roles()->where('slug', 'admin_global')->exists();
    }

    private function marginPercentage(Project $project): ?float
    {
        if ($project->amount === null || $project->estimated_bom_cost === null || (float) $project->amount === 0.0) {
            return null;
        }

        return round((((float) $project->amount - (float) $project->estimated_bom_cost) / (float) $project->amount) * 100, 2);
    }

    private function money(mixed $value): float
    {
        return round((float) ($value ?? 0), 2);
    }
}
