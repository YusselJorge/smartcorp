# Módulos operativos

La navegación compartida está en `resources/js/Components/Sidebar.jsx`. Los permisos se calculan en `app/Support/ModuleAccess.php` y se comparten mediante Inertia; los endpoints de administración, cuadrillas, auditoría, almacén y entregas también validan autorización en el servidor.

- **Configuración:** alta de usuarios, departamento y roles; eliminación mediante baja lógica (`is_active = false`), revocación de sesiones y bloqueo de acceso. La autoría histórica permanece. Se impide eliminar la propia cuenta o quitarse el rol administrador.
- **Equipo operativo:** directorio activo y cuadrillas reales con líder, integrantes y proyecto asignado. El líder se incluye entre los integrantes. La nueva cuadrilla aparece inmediatamente y persiste al recargar.
- **Proyectos:** listado JSON de la base de datos dentro del mismo diseño; detalles en modal y exportación CSV.
- **Departamentos:** personal activo agrupado por su departamento registrado.
- **Almacén:** solicitudes con materiales, cantidades y unidades; almacén y administrador pueden surtir o rechazar una solicitud pendiente. Este módulo administra solicitudes, no un inventario de existencias.
- **App móvil / Instaladores:** nodos, reportes diarios y entregables. Los archivos entregados se almacenan en disco privado y se incorporan al expediente.
- **Incorporación:** selector de proyecto, cuadrillas, documentos, tareas urgentes o vencidas e historial de reportes y nodos. El historial pertenece al proyecto y permanece disponible al asignar una nueva cuadrilla.
- **Auditoría:** revisión de evidencias de reportes y nodos por auditor o administrador; aprobación u observaciones persistidas.
- **Cierre:** consulta de conformidad y último reporte aprobado; generación de enlace firmado para obtener la firma del cliente. La firma actualiza el estado mediante el flujo existente de conformidad.

Los permisos son por módulo/rol. No se introduce filtrado de proyectos exclusivamente por pertenencia a una cuadrilla. El departamento organiza el directorio; los roles autorizan acciones.

## Instalación en otro entorno

Ejecutar `php artisan migrate` para crear `crews` y `crew_user`, y `npm run build` para compilar las vistas. No ejecutar seeders ni reinicializar la base para esta actualización.

## Validación

`tests/Feature/WorkspaceModulesTest.php` cubre alta y baja de usuarios, permisos, cuadrillas, incorporación, entrega y descarga de archivos, solicitudes de almacén y tareas urgentes. Las pruebas usan una base separada de la aplicación.
