<?php

namespace Tests\Fakes;

use App\Services\Imap\Contracts\ImapMailboxClient;
use App\Services\Imap\Data\ImapMessage;

class FakeImapMailboxClient implements ImapMailboxClient
{
    /** @var list<int> */
    public array $markedAsRead = [];

    public bool $closed = false;

    public int $readCalls = 0;

    /**
     * @param  list<ImapMessage>  $messages
     */
    public function __construct(public array $messages = []) {}

    public function unreadMessages(int $limit): array
    {
        $this->readCalls++;

        return array_slice($this->messages, 0, $limit);
    }

    public function markAsRead(int $uid): void
    {
        $this->markedAsRead[] = $uid;
    }

    public function close(): void
    {
        $this->closed = true;
    }
}
