import { SequencedBalanceUpdate } from '../modules/gateway/ledger-simulator.service';

export interface DurableInbox {
  append(record: { type: 'received' | 'applied'; eventId: string; accountId: string; seq: number }): Promise<void>;
}

export interface AccountSnapshot { accountId: string; balance: number; seq: number; }

export class LedgerProtocolClient {
  private readonly accounts = new Map<string, { balance: number; seq: number }>();
  private readonly pending = new Map<string, Map<number, SequencedBalanceUpdate>>();
  private readonly applied = new Set<string>();

  constructor(private readonly inbox: DurableInbox) {}

  async receive(event: SequencedBalanceUpdate): Promise<void> {
    await this.inbox.append({ type: 'received', eventId: event.order_id, accountId: event.accountId, seq: event.seq });
    if (this.applied.has(event.order_id)) return;
    const queue = this.pending.get(event.accountId) ?? new Map<number, SequencedBalanceUpdate>();
    queue.set(event.seq, event);
    this.pending.set(event.accountId, queue);
    await this.drain(event.accountId);
  }

  async applySnapshot(snapshot: AccountSnapshot): Promise<void> {
    this.accounts.set(snapshot.accountId, { balance: snapshot.balance, seq: snapshot.seq });
    await this.drain(snapshot.accountId);
  }

  getAccount(accountId: string): AccountSnapshot | null {
    const account = this.accounts.get(accountId);
    return account ? { accountId, ...account } : null;
  }

  hasGap(accountId: string): boolean {
    const account = this.accounts.get(accountId);
    const queue = this.pending.get(accountId);
    return Boolean(account && queue?.size && !queue.has(account.seq + 1));
  }

  private async drain(accountId: string): Promise<void> {
    const account = this.accounts.get(accountId);
    const queue = this.pending.get(accountId);
    if (!account || !queue) return;
    while (queue.has(account.seq + 1)) {
      const event = queue.get(account.seq + 1)!;
      queue.delete(event.seq);
      if (!this.applied.has(event.order_id)) {
        account.balance = Number((account.balance + event.credit - event.debit).toFixed(2));
        account.seq = event.seq;
        this.applied.add(event.order_id);
        await this.inbox.append({ type: 'applied', eventId: event.order_id, accountId, seq: event.seq });
      }
    }
  }
}
