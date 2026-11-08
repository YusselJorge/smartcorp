<?php

namespace App\Services\Imap;

use App\Services\Imap\Contracts\ImapMailboxClient;
use App\Services\Imap\Data\ImapAttachment;
use App\Services\Imap\Data\ImapMessage;
use IMAP\Connection;
use RuntimeException;
use stdClass;
use Throwable;

class NativeImapMailboxClient implements ImapMailboxClient
{
    private ?Connection $connection = null;

    /**
     * @param  array<string, mixed>  $config
     */
    public function __construct(private readonly array $config) {}

    public function unreadMessages(int $limit): array
    {
        $connection = $this->connection();
        $uids = imap_search($connection, 'UNSEEN', SE_UID);

        if ($uids === false) {
            return [];
        }

        rsort($uids, SORT_NUMERIC);
        $uids = array_slice($uids, 0, max(1, $limit));

        return array_map(fn (int $uid): ImapMessage => $this->message($uid), $uids);
    }

    public function markAsRead(int $uid): void
    {
        if (! imap_setflag_full($this->connection(), (string) $uid, '\\Seen', ST_UID)) {
            throw new RuntimeException("No se pudo marcar como leído el correo IMAP UID {$uid}.");
        }
    }

    public function close(): void
    {
        if ($this->connection !== null) {
            imap_close($this->connection);
            $this->connection = null;
        }
    }

    public function __destruct()
    {
        $this->close();
    }

    private function connection(): Connection
    {
        if ($this->connection !== null) {
            return $this->connection;
        }

        foreach (['host', 'username', 'password'] as $key) {
            if (! is_string($this->config[$key] ?? null) || trim($this->config[$key]) === '') {
                throw new RuntimeException('Falta configurar IMAP_'.strtoupper($key).'.');
            }
        }

        if (function_exists('imap_open') === false) {
            throw new RuntimeException('La extensión PHP IMAP no está instalada.');
        }

        $timeout = max(1, (int) ($this->config['timeout'] ?? 30));
        imap_timeout(IMAP_OPENTIMEOUT, $timeout);
        imap_timeout(IMAP_READTIMEOUT, $timeout);

        imap_errors();
        $connection = @imap_open(
            $this->mailboxPath(),
            (string) $this->config['username'],
            (string) $this->config['password'],
            0,
            1,
        );

        if ($connection === false) {
            $errors = imap_errors();
            $detail = is_array($errors) && $errors !== [] ? end($errors) : 'error desconocido';

            throw new RuntimeException("No se pudo conectar al buzón IMAP: {$detail}");
        }

        return $this->connection = $connection;
    }

    private function mailboxPath(): string
    {
        $host = trim((string) $this->config['host']);
        $port = max(1, (int) ($this->config['port'] ?? 993));
        $encryption = strtolower((string) ($this->config['encryption'] ?? 'ssl'));
        $flags = '/imap';

        $flags .= match ($encryption) {
            'ssl' => '/ssl',
            'tls' => '/tls',
            'none', '' => '/notls',
            default => throw new RuntimeException('IMAP_ENCRYPTION debe ser ssl, tls o none.'),
        };

        if (! filter_var($this->config['validate_cert'] ?? true, FILTER_VALIDATE_BOOL)) {
            $flags .= '/novalidate-cert';
        }

        $mailbox = trim((string) ($this->config['mailbox'] ?? 'INBOX'));

        return "{{$host}:{$port}{$flags}}{$mailbox}";
    }

    private function message(int $uid): ImapMessage
    {
        $connection = $this->connection();
        $overview = imap_fetch_overview($connection, (string) $uid, FT_UID);
        $structure = imap_fetchstructure($connection, $uid, FT_UID);

        if ($overview === false || $overview === [] || $structure === false) {
            throw new RuntimeException("No se pudo leer el correo IMAP UID {$uid}.");
        }

        $overview = $overview[0];
        [$plainBody, $htmlBody, $attachments] = $this->contents($uid, $structure);
        [$fromEmail, $fromName] = $this->sender((string) ($overview->from ?? ''));
        $messageId = trim((string) ($overview->message_id ?? ''), "<> \t\n\r\0\x0B");

        return new ImapMessage(
            uid: $uid,
            messageId: $messageId,
            subject: $this->decodeMimeHeader((string) ($overview->subject ?? 'Sin asunto')),
            body: $plainBody !== '' ? $plainBody : $this->htmlToText($htmlBody),
            fromEmail: $fromEmail,
            fromName: $fromName,
            attachments: $attachments,
        );
    }

    /**
     * @return array{string, string, list<ImapAttachment>}
     */
    private function contents(int $uid, stdClass $structure): array
    {
        if (! isset($structure->parts) || ! is_array($structure->parts)) {
            $raw = imap_body($this->connection(), $uid, FT_UID | FT_PEEK);
            $decoded = $raw === false ? '' : $this->decodePart($raw, (int) ($structure->encoding ?? 0));
            $decoded = $this->convertCharset($decoded, $structure);
            $isHtml = strtoupper((string) ($structure->subtype ?? 'PLAIN')) === 'HTML';

            return $isHtml ? ['', $decoded, []] : [$decoded, '', []];
        }

        $plain = '';
        $html = '';
        $attachments = [];

        foreach ($structure->parts as $index => $part) {
            $this->readPart($uid, $part, (string) ($index + 1), $plain, $html, $attachments);
        }

        return [trim($plain), trim($html), $attachments];
    }

    /**
     * @param  list<ImapAttachment>  $attachments
     */
    private function readPart(
        int $uid,
        stdClass $part,
        string $partNumber,
        string &$plain,
        string &$html,
        array &$attachments,
    ): void {
        if (isset($part->parts) && is_array($part->parts)) {
            foreach ($part->parts as $index => $child) {
                $this->readPart($uid, $child, $partNumber.'.'.($index + 1), $plain, $html, $attachments);
            }

            return;
        }

        $raw = imap_fetchbody($this->connection(), $uid, $partNumber, FT_UID | FT_PEEK);

        if ($raw === false) {
            throw new RuntimeException("No se pudo leer la parte {$partNumber} del correo UID {$uid}.");
        }

        $content = $this->decodePart($raw, (int) ($part->encoding ?? 0));
        $fileName = $this->fileName($part);

        if ($fileName !== null) {
            $attachments[] = new ImapAttachment(
                partNumber: $partNumber,
                fileName: $fileName,
                mimeType: $this->mimeType($part),
                contents: $content,
            );

            return;
        }

        if ((int) ($part->type ?? -1) !== 0) {
            return;
        }

        $content = $this->convertCharset($content, $part);
        $subtype = strtoupper((string) ($part->subtype ?? 'PLAIN'));

        if ($subtype === 'HTML') {
            $html .= "\n{$content}";
        } else {
            $plain .= "\n{$content}";
        }
    }

    private function decodePart(string $content, int $encoding): string
    {
        return match ($encoding) {
            3 => base64_decode($content, true) ?: '',
            4 => quoted_printable_decode($content),
            default => $content,
        };
    }

    private function convertCharset(string $content, stdClass $part): string
    {
        $charset = $this->parameter($part, 'charset');

        if ($charset === null || strcasecmp($charset, 'UTF-8') === 0 || strcasecmp($charset, 'US-ASCII') === 0) {
            return $content;
        }

        try {
            return mb_convert_encoding($content, 'UTF-8', $charset);
        } catch (Throwable) {
            return $content;
        }
    }

    private function fileName(stdClass $part): ?string
    {
        $fileName = $this->parameter($part, 'filename') ?? $this->parameter($part, 'name');

        return $fileName !== null ? $this->decodeMimeHeader($fileName) : null;
    }

    private function parameter(stdClass $part, string $attribute): ?string
    {
        foreach (['dparameters', 'parameters'] as $property) {
            foreach (($part->{$property} ?? []) as $parameter) {
                if (strcasecmp((string) ($parameter->attribute ?? ''), $attribute) === 0) {
                    return (string) ($parameter->value ?? '');
                }
            }
        }

        return null;
    }

    private function mimeType(stdClass $part): string
    {
        $types = ['text', 'multipart', 'message', 'application', 'audio', 'image', 'video', 'other'];
        $type = $types[(int) ($part->type ?? 7)] ?? 'application';
        $subtype = strtolower((string) ($part->subtype ?? 'octet-stream'));

        return "{$type}/{$subtype}";
    }

    /**
     * @return array{?string, ?string}
     */
    private function sender(string $from): array
    {
        $addresses = imap_rfc822_parse_adrlist($from, '');
        $address = $addresses[0] ?? null;

        if ($address === null || ! isset($address->mailbox, $address->host)) {
            return [null, null];
        }

        $email = $address->mailbox.'@'.$address->host;
        $name = isset($address->personal) ? $this->decodeMimeHeader((string) $address->personal) : null;

        return [filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null, $name ?: null];
    }

    private function decodeMimeHeader(string $value): string
    {
        $decoded = '';
        $parts = imap_mime_header_decode($value);

        if ($parts === false) {
            return trim(imap_utf8($value));
        }

        foreach ($parts as $part) {
            $text = (string) $part->text;
            $charset = (string) $part->charset;

            if ($charset !== 'default' && strcasecmp($charset, 'UTF-8') !== 0) {
                try {
                    $text = mb_convert_encoding($text, 'UTF-8', $charset);
                } catch (Throwable) {
                    // Keep the decoded bytes if the sender declared an invalid charset.
                }
            }

            $decoded .= $text;
        }

        return trim($decoded);
    }

    private function htmlToText(string $html): string
    {
        $html = preg_replace('/<\s*br\s*\/?>/i', "\n", $html) ?? $html;
        $html = preg_replace('/<\/\s*(?:p|div|li|tr|h[1-6])\s*>/i', "\n", $html) ?? $html;
        $text = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return trim(preg_replace('/[\t ]+/', ' ', $text) ?? $text);
    }
}
