# Conformidad del cliente

El flujo de API vive en `ProjectController`. La consulta del portal devuelve JSON para un frontend de cliente; el panel de operaciones existente ya puede enviar una firma dibujada como imagen real.

## Obtener acceso

Un usuario autenticado con `admin_global`, `director_operaciones`, `project_manager` o `encargado_proyecto` solicita:

```http
POST /api/v1/projects/{id}/client-portal-link
```

La respuesta contiene `portal_url` y `expires_at`. El enlace dura siete días y permite acceder sin una cuenta interna. Quien posee el enlace puede consultar ese proyecto y registrar su conformidad; debe compartirse con el cliente correspondiente. No se envía automáticamente ningún mensaje.

## Consultar el proyecto

```http
GET /api/v1/projects/{id}/client-portal?expires=...&signature=...
```

Usar exactamente `portal_url`, conservando sus parámetros. El middleware `signed` rechaza enlaces alterados o caducados con HTTP 403. La respuesta incluye:

- `project`: código, nombre, cliente, ubicación, fechas, avance y estado.
- `latest_validated_report`: último reporte con `status = aprobado` y `audited_by` no nulo, ordenado por `report_date` e ID descendentes. Incluye actividades, reportero y evidencias con descripciones y enlaces. Es `null` si no existe un reporte validado.
- `conformity`: comentarios y fecha de una conformidad existente, o `null`.
- `sign_url`: enlace firmado para enviar la firma; conserva la caducidad del enlace del portal y es `null` cuando el proyecto ya tiene conformidad.

La respuesta evita exponer campos internos del proyecto, notas de auditoría, la imagen privada de firma o su ruta.

## Registrar la firma

Enviar `multipart/form-data` mediante POST a `sign_url`:

```js
const signature = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
if (!signature) throw new Error('No se pudo obtener la firma.');
const data = new FormData();
data.append('signature_image', signature, 'firma.png');
data.append('client_comments', comments || '');
await axios.post(signUrl, data);
```

Se valida `signature_image` como imagen JPEG/PNG obligatoria de hasta 5 MiB y `client_comments` como texto opcional. Se eligió la modalidad de imagen: un hash enviado por el cliente no sustituye a la firma. El servidor calcula SHA-256 de los bytes recibidos y lo conserva como huella de integridad.

También se registra PATCH en la misma ruta `/api/v1/projects/{id}/conformity`. Para subir archivos desde el navegador usar POST, ya que PHP no procesa de forma general los archivos multipart enviados mediante PATCH.

La imagen se guarda en el disco privado `local`, bajo `conformities/{id}`. La tabla `project_conformities` conserva comentarios, ruta, huella, fecha y la referencia al último reporte aprobado, si existe. No se exige un reporte previo para firmar.

Dentro de una transacción se bloquea el proyecto, se registra la conformidad y se asigna el ID del estado con código **`FLOW-13`**, creando el estado «Conformidad recibida» si falta. El número 13 del flujo no es un ID de base de datos; el código literal `13` del catálogo actual corresponde a «En curso (regreso)».

Una conformidad existente no se sobrescribe: un segundo envío recibe HTTP 409. Un fallo de persistencia revierte los registros y elimina la imagen recién almacenada. El log registra la huella y la fecha, no el contenido de la firma.

El endpoint anterior que aceptaba una cadena `signature` sin enlace firmado fue sustituido. El panel ahora envía el proyecto abierto, muestra sus datos reales, convierte el trazo a PNG y solo confirma el éxito después de recibir la respuesta del servidor.

## Despliegue y verificación

Configurar `APP_URL` con el dominio público correcto y mantener estable `APP_KEY`, utilizada por Laravel para firmar los enlaces. Un proxy debe preservar el esquema y host configurados. El almacenamiento privado debe ser persistente y tener permisos de escritura.

```sh
php artisan migrate --path=database/migrations/2026_11_11_000001_create_project_conformities_table.php
docker compose exec -T laravel.test php artisan test --compact tests/Feature/ProjectConformityTest.php tests/Feature/FinalOperationsApiTest.php
```

## Portal web firmado

El endpoint de generación devuelve también `portal_page_url`, dirigido a
`/proyectos/{id}/conformidad?expires=...&signature=...`. Esta es la URL que debe
abrir el cliente en el navegador. `portal_url` conserva la representación JSON.
Ambas rutas requieren firma válida y no necesitan sesión.

El portal React recibe `project`, `conformity`, `latest_validated_report` y
`sign_url`. Envía la imagen a `sign_url` y usa el ID y fecha de la conformidad
persistida para la confirmación; los errores de la API no se convierten en éxito.
El último reporte aprobado incluye un `pdf_url` firmado con la misma caducidad.
Las rutas genéricas `/portal-cliente` y `/conformidad-cliente` no muestran un
proyecto arbitrario: indican al visitante que abra el enlace proporcionado.
