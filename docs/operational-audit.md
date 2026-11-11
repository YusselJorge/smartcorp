# Auditoría de reportes diarios y nodos

Rutas bajo `auth:sanctum`:

- `PATCH /api/v1/daily-reports/{id}/audit` → `DailyReportController::audit`.
- `PATCH /api/v1/nodes/{id}/audit` → `NodeVerificationController::auditNode`.

Ambos métodos autorizan a usuarios con `auditor_proyecto` o `admin_global` usando la relación múltiple `User::roles`. Un invitado recibe 401; otro usuario autenticado recibe 403. La creación de reportes sigue disponible para los perfiles que ya podían enviarlos, incluidos `lider_cuadrilla` y `apoyo_tecnico`.

## Solicitud

```json
{
  "status": "con_observaciones",
  "auditor_comments": "Corregir la identificación del cable y adjuntar una foto nueva."
}
```

`status` es obligatorio y admite únicamente `aprobado` o `con_observaciones`. `auditor_comments` es texto opcional: omitirlo conserva el comentario anterior; enviarlo como `null` lo borra. Los datos inválidos reciben 422 y un registro inexistente recibe 404 para un auditor autorizado.

El servidor asigna siempre `audited_by` al usuario autenticado. Los campos enviados como `audited_by`, `reporter_id`, `verified_by`, `approved_by`, `project_id` y otros ajenos a la auditoría se ignoran. La actualización solo afecta `status`, `auditor_comments`, `audited_by` y `updated_at`.

La respuesta incluye `success`, `message` y el registro actualizado en `data`, con la relación `auditor` (`id`, `name`). Los nodos incluyen también `verifier`.

## Esquema y compatibilidad

La migración `2026_11_11_000000_add_audit_fields_to_operational_records.php` añade `auditor_comments` (TEXT nullable) a ambas tablas, y `audited_by` (FK nullable hacia `users`) a `node_verifications`. `daily_reports` ya tenía `audited_by`.

```sh
php artisan migrate --path=database/migrations/2026_11_11_000000_add_audit_fields_to_operational_records.php
```

El antiguo endpoint de reportes delegaba en `OperationsController::auditReport`; ahora apunta al controlador específico. Las solicitudes nuevas usan `con_observaciones` en lugar de `rechazado`; los registros históricos conservan su estado. El botón del panel de operaciones se actualizó para enviar el nuevo valor. El API admite comentarios; añadir un formulario para escribirlos queda como trabajo de interfaz separado.

## Pruebas

```sh
docker compose exec -T laravel.test php artisan test --compact tests/Feature/OperationalAuditTest.php tests/Feature/OperationsApiTest.php tests/Feature/NodeVerificationApiTest.php tests/Feature/DailyReportExportTest.php
```
