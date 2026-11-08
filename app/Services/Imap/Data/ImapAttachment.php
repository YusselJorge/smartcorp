<?php

namespace App\Services\Imap\Data;

final readonly class ImapAttachment
{
    public function __construct(
        public string $partNumber,
        public string $fileName,
        public string $mimeType,
        public string $contents,
    ) {}
}
