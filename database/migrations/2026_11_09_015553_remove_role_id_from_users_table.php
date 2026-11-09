<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('role_user')->insertOrIgnoreUsing(
            ['user_id', 'role_id', 'created_at', 'updated_at'],
            DB::table('users')->select('id', 'role_id')->selectRaw('CURRENT_TIMESTAMP, CURRENT_TIMESTAMP'),
        );

        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['role_id']);
            $table->dropColumn('role_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $hasIncompatibleUsers = DB::table('users')
            ->select('users.id')
            ->leftJoin('role_user', 'users.id', '=', 'role_user.user_id')
            ->groupBy('users.id')
            ->havingRaw('COUNT(role_user.role_id) <> 1')
            ->exists();

        if ($hasIncompatibleUsers) {
            throw new RuntimeException('Cannot restore users.role_id: every user must have exactly one role.');
        }

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('role_id')->nullable()->constrained('roles')->restrictOnDelete();
        });

        DB::table('users')->update([
            'role_id' => DB::table('role_user')->select('role_id')->whereColumn('role_user.user_id', 'users.id'),
        ]);

        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('role_id')->nullable(false)->change();
        });
    }
};
