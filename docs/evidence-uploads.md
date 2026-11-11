# Evidencias de nodos y reportes diarios

Los métodos `storeNode` y `storeDailyReport` de `OperationsController` procesan las cargas. `NodeVerificationController` tiene el listado de nodos y `DailyReportController` genera los documentos PDF y Word.

## Contrato de carga

Enviar una petición autenticada `multipart/form-data` con los campos habituales y al menos una evidencia:

- `POST /api/v1/projects/{projectId}/nodes`: `node_label`, `cable_meters`, `evidence`.
- `POST /api/v1/projects/{projectId}/daily-reports`: `work_hours`, `progress_increment`, `summary_activities`, `report_date`, `evidences[0][file]`, `evidences[1][file]`, etc.; `issues_encountered` es opcional. Cada elemento admite `evidences[i][caption]`, texto opcional de hasta 255 caracteres.

El endpoint de nodos también acepta el nombre anterior `photo` cuando no se envía `evidence`. El reporte sigue aceptando `evidence` como alternativa al arreglo para clientes anteriores; no se pueden enviar ambos contratos en la misma petición. Las altas sin archivo devuelven HTTP 422. Se validan todos los elementos antes de guardar; si falla un archivo o registro durante el guardado, se revierten todos los registros y se eliminan los archivos ya almacenados.

Se aceptan JPEG/JPG, PNG, MP4, MOV y AVI, hasta 76800 KiB por archivo (75 MiB). Se validan tanto el tipo detectado por contenido como la extensión permitida. Los videos deben contener una pista de video y tener una duración positiva **menor que 300 segundos**, comprobada con `ffprobe`. Videos ilegibles, duración desconocida o fallos de comprobación devuelven HTTP 422.

El almacenamiento usa `Storage::disk('public')->putFileAs()` con un UUID y la extensión original validada, incluyendo sus mayúsculas. Las rutas tienen la forma `evidences/{projectId}/{uuid}.{ext}`. El nombre original completo nunca se usa como ruta.

`node_verifications.photo_evidence_path` ya es VARCHAR y no requiere cambios. La tabla `daily_report_evidences` guarda `daily_report_id`, `photo_evidence_path` (VARCHAR) y `caption` (VARCHAR nullable). El alta y listado de reportes incluyen la relación `evidences` con sus descripciones.

Ejemplo de carga desde JavaScript:

```js
const data = new FormData();
data.append('work_hours', '8');
data.append('progress_increment', '10');
data.append('summary_activities', 'Instalación y pruebas.');
data.append('report_date', '2026-11-10');
files.forEach(({ file, caption }, index) => {
    data.append(`evidences[${index}][file]`, file);
    if (caption) data.append(`evidences[${index}][caption]`, caption);
});
await axios.post(`/api/v1/projects/${projectId}/daily-reports`, data);
```

## Descargas PDF y Word

Ambas rutas requieren `auth:sanctum` y devuelven HTTP 404 para un reporte inexistente. Cargan `project`, `reporter` y `photos`; `photos()` es un alias de `evidences()` sobre la tabla existente:

- `GET /api/v1/daily-reports/{id}/export/pdf`: muestra en el navegador `Reporte_Diario_{codigo_proyecto}.pdf` con DomPDF y la vista `resources/views/pdf/daily_report.blade.php`. El código se normaliza para usarlo como nombre de archivo.
- `GET /api/v1/daily-reports/{id}/export/word`: descarga `reporte-diario-{id}.docx` con PHPWord. El archivo temporal se elimina después del envío.

Los documentos incluyen proyecto, cliente, reportero, fecha, horas, avance, estado, actividades, incidencias, imágenes y descripciones. Los videos se representan mediante enlaces al disco público. Evidencias eliminadas del almacenamiento se indican como no disponibles; los reportes antiguos sin evidencias también se pueden exportar. Los textos se escapan para HTML/XML y DomPDF no realiza descargas remotas.

El usuario puede adjuntar el documento descargado a WhatsApp. Para que los enlaces de video funcionen fuera del entorno local, `APP_URL` debe apuntar al dominio público y `/storage` debe ser accesible. Estos endpoints generan descargas autenticadas; no envían mensajes ni publican copias de los documentos.

Dependencias añadidas a `composer.json` y `composer.lock`: `barryvdh/laravel-dompdf` y `phpoffice/phpword`. Ejecutar `composer install` al desplegar.

## Entorno

El proceso de PHP debe poder ejecutar `ffprobe` (paquete FFmpeg) desde su PATH. La imagen Sail 8.5 utilizada por este repositorio ya lo instala. Para otras instalaciones, provisionar FFmpeg antes de habilitar las cargas de video.

Aplicar la migración nueva y crear el enlace público de almacenamiento cuando no exista:

```sh
php artisan migrate --path=database/migrations/2026_11_10_000000_create_daily_report_evidences_table.php
php artisan migrate --path=database/migrations/2026_11_10_000001_add_caption_to_daily_report_evidences_table.php
php artisan storage:link
```

Configurar `upload_max_filesize` al menos en `75M` y `post_max_size` por encima de la suma de los archivos y demás campos de una petición, además del límite del servidor HTTP/proxy y `max_file_uploads`. Sail tiene `upload_max_filesize` y `post_max_size` en `100M` en el contenedor comprobado: los 75 MiB son por archivo, pero la petición completa debe caber en 100 MiB hasta ajustar el servidor.

Los formularios React necesitan enviar los archivos reales con `FormData`, permitir los formatos nuevos y representar videos con `<video>`. El formulario ReporteDiario utiliza el contrato de múltiples evidencias; NodeVerification requiere adaptar su selector para videos.

## Verificación

```sh
docker compose exec -T laravel.test php artisan test --compact tests/Feature/EvidenceUploadTest.php tests/Feature/DailyReportExportTest.php tests/Feature/NodeVerificationApiTest.php tests/Feature/OperationsApiTest.php
```

Las muestras de `tests/Fixtures/videos` se generaron con FFmpeg a partir de cuadros negros de 16 × 16 píxeles: MP4 de 299 y 300 segundos, MOV y AVI de un segundo. Permiten comprobar MIME y duración reales, sin simular `ffprobe` en los casos de aceptación y límite de duración.

## Compartir el PDF con clientes

Con sesión iniciada, solicitar `POST /api/v1/daily-reports/{id}/share-link`.
Devuelve `pdf_url` y `expires_at`. El botón de WhatsApp de `ReporteDiario.jsx`
comparte esa URL exacta, incluidos `expires` y `signature`.

`GET /shared/pdf/{id}?expires=...&signature=...` está fuera de `auth` y protegido
por `signed` y `throttle:30,1`. El enlace caduca en siete días; una firma ausente,
modificada o caducada devuelve 403. El PDF se genera con `pdf.daily_report` al abrirlo;
no es una copia congelada. Los endpoints privados de PDF y Word siguen autenticados.
Configurar `APP_URL` con el dominio HTTPS accesible al cliente y mantener `APP_KEY`.

El formulario de reporte ahora muestra errores de validación/persistencia y solo
habilita las exportaciones cuando recibe el ID real del reporte creado. El panel
operativo enlaza al mismo formulario para incluir las evidencias obligatorias.
