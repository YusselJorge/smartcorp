<?php

return [
    'host' => env('IMAP_HOST'),
    'port' => (int) env('IMAP_PORT', 993),
    'encryption' => env('IMAP_ENCRYPTION', 'ssl'),
    'validate_cert' => env('IMAP_VALIDATE_CERT', true),
    'username' => env('IMAP_USER', env('IMAP_USERNAME')),
    'password' => env('IMAP_PASS', env('IMAP_PASSWORD')),
    'mailbox' => env('IMAP_MAILBOX', 'INBOX'),
    'max_messages' => (int) env('IMAP_MAX_MESSAGES', 50),
    'max_attachment_bytes' => (int) env('IMAP_MAX_ATTACHMENT_BYTES', 26214400),
    'timeout' => (int) env('IMAP_TIMEOUT', 30),
];
