<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Process;
use RuntimeException;

class ShortEvidenceVideo implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! $value instanceof UploadedFile) {
            return;
        }

        $extension = strtolower($value->getClientOriginalExtension());
        $isVideo = str_starts_with($value->getMimeType() ?? '', 'video/')
            || in_array($extension, ['mp4', 'mov', 'avi'], true);

        if (! $isVideo) {
            return;
        }

        try {
            $result = Process::timeout(15)->run([
                'ffprobe', '-v', 'error', '-protocol_whitelist', 'file,pipe',
                '-select_streams', 'v:0',
                '-show_entries', 'format=duration:stream=codec_type,duration',
                '-of', 'json', $value->getRealPath(),
            ]);
        } catch (RuntimeException $exception) {
            report($exception);
            $fail('No se pudo comprobar la duración del video. Inténtalo de nuevo.');

            return;
        }

        $metadata = json_decode($result->output(), true);
        $duration = $metadata['format']['duration'] ?? null;

        if (! $result->successful() || ! is_numeric($duration)
            || ! is_finite((float) $duration) || (float) $duration <= 0
            || ($metadata['streams'][0]['codec_type'] ?? null) !== 'video') {
            $fail('El video no es válido o no se pudo comprobar su duración.');

            return;
        }

        $streamDuration = $metadata['streams'][0]['duration'] ?? 0;

        if ((float) $duration >= 300 || (is_numeric($streamDuration) && (float) $streamDuration >= 300)) {
            $fail('El video debe durar menos de 5 minutos.');
        }
    }
}
