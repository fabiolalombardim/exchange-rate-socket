import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { FileLedgerRepository } from '../../storage/file-ledger.repository';
import { FixedClock, RandomSource, SeededRandom, VirtualClock } from '../../core/determinism';
import { Account } from '../account/account.schema';
import { Transaction } from '../transactions/transactions.schema';

export interface SequencedBalanceUpdate {
  accountId: string;
  seq: number;
  order_id: string;
  tx_type: '1' | '2';
  debit: number;
  credit: number;
  confirmed_date: string;
  openingBalance: number;
  newAvailableBalance: number;
}

export const LEDGER_RANDOM = 'LEDGER_RANDOM';
export const VIRTUAL_CLOCK = 'VIRTUAL_CLOCK';

interface AccountLedgerState {
  accountId: string;
  openingBalance: number;
  currentBalance: number;
  seq: number;
}

@Injectable()
export class LedgerSimulatorService implements OnModuleInit {
  private readonly ledgers = new Map<string, AccountLedgerState>();
  private readonly random: RandomSource;
  private readonly clock: VirtualClock;

  constructor(
    private readonly ledger: FileLedgerRepository,
    @Inject(LEDGER_RANDOM) random: RandomSource,
    @Inject(VIRTUAL_CLOCK) clock: VirtualClock,
  ) {
    this.random = random;
    this.clock = clock;
  }

  async onModuleInit(): Promise<void> {
    await this.syncFromLedger();
    if (this.ledgers.size === 0) await this.resetToSeed();
  }

  async syncFromLedger(): Promise<void> {
    this.ledgers.clear();
    for (const account of await this.ledger.readAccounts()) {
      this.ledgers.set(account._id, {
        accountId: account._id,
        openingBalance: 0,
        currentBalance: Number(account.balance ?? 0),
        seq: account.seq ?? 0,
      });
    }
  }

  getAccountIds(): string[] { return Array.from(this.ledgers.keys()); }

  async generateNextEvent(accountId?: string): Promise<SequencedBalanceUpdate | null> {
    if (this.ledgers.size === 0) await this.syncFromLedger();
    const ids = this.getAccountIds();
    if (ids.length === 0) return null;
    const targetId = accountId && this.ledgers.has(accountId) ? accountId : ids[0];
    return this.generateEvent(this.ledgers.get(targetId)!);
  }

  async generateBurst(count: number, accountId?: string): Promise<SequencedBalanceUpdate[]> {
    if (this.ledgers.size === 0) await this.syncFromLedger();
    const ids = this.getAccountIds();
    if (ids.length === 0 || count <= 0) return [];
    const targetId = accountId && this.ledgers.has(accountId) ? accountId : ids[0];
    const state = this.ledgers.get(targetId)!;
    const events: SequencedBalanceUpdate[] = [];
    for (let index = 0; index < count; index += 1) events.push(await this.generateEvent(state, index));
    return events;
  }

  async resetToSeed(): Promise<void> {
    const accounts: Account[] = [
      { _id: '66f5b8abfb32e528cb811ce5', name: 'Main BTC Wallet', category: 'Crypto', tag: 'BTC', balance: 3.75, available_balance: 3.75, seq: 3 },
      { _id: '66f5b8abfb32e528cb811ce6', name: 'Cold Storage', category: 'Savings', tag: 'BTC', balance: 5.5, available_balance: 5.5, seq: 2 },
      { _id: '66f5b8abfb32e528cb811ce7', name: 'Trading Account', category: 'Trading', tag: 'BTC', balance: 1.8, available_balance: 1.8, seq: 2 },
    ];
    const transactions: Transaction[] = [
      { account_id: accounts[0]._id, txs: [
        { confirmed_date: '2026-12-01T10:00:00.000Z', order_id: 'ORD-1001', tx_type: '1', debit: 0, credit: 2.5, balance: 2.5 },
        { confirmed_date: '2026-12-02T14:30:00.000Z', order_id: 'ORD-1002', tx_type: '1', debit: 0, credit: 2, balance: 4.5 },
        { confirmed_date: '2026-12-03T09:15:00.000Z', order_id: 'ORD-1003', tx_type: '2', debit: 0.75, credit: 0, balance: 3.75 },
      ] },
      { account_id: accounts[1]._id, txs: [
        { confirmed_date: '2026-12-01T08:00:00.000Z', order_id: 'ORD-2001', tx_type: '1', debit: 0, credit: 6, balance: 6 },
        { confirmed_date: '2026-12-04T16:45:00.000Z', order_id: 'ORD-2002', tx_type: '2', debit: 0.5, credit: 0, balance: 5.5 },
      ] },
      { account_id: accounts[2]._id, txs: [
        { confirmed_date: '2026-12-02T11:20:00.000Z', order_id: 'ORD-3001', tx_type: '1', debit: 0, credit: 3, balance: 3 },
        { confirmed_date: '2026-12-05T13:10:00.000Z', order_id: 'ORD-3002', tx_type: '2', debit: 1.2, credit: 0, balance: 1.8 },
      ] },
    ];
    await this.ledger.replaceWithSeed(accounts, transactions);
    await this.syncFromLedger();
  }

  private async generateEvent(state: AccountLedgerState, offset = 0): Promise<SequencedBalanceUpdate> {
    state.seq += 1;
    const isCredit = state.currentBalance < 0.5 || this.random.next() >= 0.4;
    const amount = Number((0.05 + this.random.next() * 0.45).toFixed(2));
    const credit = isCredit ? amount : 0;
    const debit = isCredit ? 0 : Math.min(amount, state.currentBalance);
    state.currentBalance = Number((state.currentBalance + credit - debit).toFixed(2));
    const confirmedDate = new Date(this.clock.now() + offset).toISOString();
    const event: SequencedBalanceUpdate = {
      accountId: state.accountId,
      seq: state.seq,
      order_id: `ORD-${this.clock.now()}-${state.seq}`,
      tx_type: isCredit ? '1' : '2',
      debit,
      credit,
      confirmed_date: confirmedDate,
      openingBalance: state.openingBalance,
      newAvailableBalance: state.currentBalance,
    };
    await this.ledger.appendEvent({ ...event, balance: state.currentBalance });
    return event;
  }
}
