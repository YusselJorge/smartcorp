<?php

namespace App\Services\Imap;

use App\Services\Imap\Data\ImapMessage;
use Illuminate\Support\Str;

class ProjectDataExtractor
{
    /**
     * @return array<string, string|null>
     */
    public function extract(ImapMessage $message): array
    {
        $name = $this->field($message->body, ['proyecto', 'nombre del proyecto', 'obra'])
            ?? $this->field($message->subject, ['proyecto', 'obra'])
            ?? $this->cleanSubject($message->subject);

        $clientEmail = $this->field($message->body, ['correo del cliente', 'email del cliente', 'cliente email', 'email'])
            ?? $message->fromEmail;

        if ($clientEmail !== null && filter_var($clientEmail, FILTER_VALIDATE_EMAIL) === false) {
            $clientEmail = $message->fromEmail;
        }

        $providedCode = $this->field($message->body, ['código', 'codigo', 'folio', 'folio de proyecto']);
        $code = $providedCode !== null
            ? $this->normaliseCode($providedCode)
            : 'IMAP-'.strtoupper(substr($message->key(), 0, 16));

        return [
            'code' => $code,
            'name' => Str::limit($name !== '' ? $name : 'Proyecto sin nombre', 255, ''),
            'client_name' => Str::limit(
                $this->field($message->body, ['cliente', 'razón social', 'razon social'])
                    ?? $message->fromName
                    ?? $message->fromEmail
                    ?? 'Cliente por identificar',
                255,
                '',
            ),
            'client_email' => $clientEmail !== null ? Str::limit($clientEmail, 150, '') : null,
            'address' => $this->field($message->body, ['dirección', 'direccion', 'domicilio', 'ubicación', 'ubicacion']),
            'sap_id' => $this->field($message->body, ['sap id', 'sap_id', 'id sap', 'folio sap']),
            'hubspot_id' => $this->field($message->body, ['hubspot id', 'hubspot_id', 'id hubspot']),
        ];
    }

    /**
     * @param  list<string>  $labels
     */
    private function field(string $text, array $labels): ?string
    {
        $labelsPattern = implode('|', array_map(
            static fn (string $label): string => preg_quote($label, '/'),
            $labels,
        ));

        if (preg_match('/^[\t ]*(?:'.$labelsPattern.')[\t ]*[:=-][\t ]*(.+)$/imu', $text, $matches) !== 1) {
            return null;
        }

        $value = trim($matches[1]);

        return $value !== '' ? $value : null;
    }

    private function cleanSubject(string $subject): string
    {
        $subject = preg_replace('/^(?:(?:re|rv|fw|fwd)[\t ]*:[\t ]*)+/iu', '', trim($subject)) ?? trim($subject);
        $subject = preg_replace('/^\[(?:proyecto|obra)\][\t ]*/iu', '', $subject) ?? $subject;

        return trim($subject);
    }

    private function normaliseCode(string $code): string
    {
        $code = Str::ascii($code);
        $code = preg_replace('/[^A-Za-z0-9._-]+/', '-', $code) ?? '';
        $code = trim($code, '-_.');

        return Str::limit($code !== '' ? strtoupper($code) : 'IMAP-SIN-FOLIO', 30, '');
    }
}
