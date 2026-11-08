<?php

namespace App\Services\Imap\Data;

final readonly class ImapMessage
{
    /**
     * @param  list<ImapAttachment>  $attachments
     */
    public function __construct(
        public int $uid,
        public string $messageId,
        public string $subject,
        public string $body,
        public ?string $fromEmail,
        public ?string $fromName,
        public array $attachments = [],
    ) {}

    public function key(): string
    {
        return hash('sha256', $this->messageId !== '' ? $this->messageId : (string) $this->uid);
    }
}
