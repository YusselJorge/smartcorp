<?php

namespace App\Services\Imap\Contracts;

use App\Services\Imap\Data\ImapMessage;

interface ImapMailboxClient
{
    /**
     * @return list<ImapMessage>
     */
    public function unreadMessages(int $limit): array;

    public function markAsRead(int $uid): void;

    public function close(): void;
}
