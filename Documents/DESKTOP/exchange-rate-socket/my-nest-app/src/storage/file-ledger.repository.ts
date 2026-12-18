import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { Account } from '../modules/account/account.schema';
import { Transaction, TransactionItem } from '../modules/transactions/transactions.schema';
import { SequencedBalanceUpdate } from '../modules/gateway/ledger-simulator.service';

type StoredEvent = SequencedBalanceUpdate & { balance: number };
type LedgerRecord =
  | { type: 'account'; account: Account }
  | { type: 'event'; event: StoredEvent };

export class FileLedgerRepository {
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(dataDir = process.env.LEDGER_DATA_DIR || resolve(process.cwd(), '.data')) {
    this.filePath = join(dataDir, 'ledger.log');
  }

  async initialize(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    try { await readFile(this.filePath, 'utf8'); } catch { await writeFile(this.filePath, '', 'utf8'); }
  }

  async readAccounts(): Promise<Account[]> {
    const state = await this.materialize();
    return Array.from(state.accounts.values());
  }

  async readAccount(id: string): Promise<Account | null> {
    const state = await this.materialize();
    return state.accounts.get(id) ?? null;
  }

  async readTransactions(accountId?: string): Promise<Transaction[]> {
    const state = await this.materialize();
    const values = Array.from(state.transactions.values());
    return accountId ? values.filter((tx) => tx.account_id === accountId) : values;
  }

  async readEvents(accountId: string, afterSequence = 0): Promise<SequencedBalanceUpdate[]> {
    const records = await this.readRecords();
    return records
      .filter((record): record is { type: 'event'; event: StoredEvent } => record.type === 'event')
      .filter((record) => record.event.accountId === accountId && record.event.seq > afterSequence)
      .map(({ event }) => ({ ...event }));
  }

  async appendAccount(account: Account): Promise<void> {
    await this.append({ type: 'account', account });
  }

  async appendEvent(event: StoredEvent): Promise<void> {
    await this.append({ type: 'event', event });
  }

  async replaceWithSeed(accounts: Account[], transactions: Transaction[]): Promise<void> {
    await this.enqueue(async () => {
      const records: LedgerRecord[] = accounts.map((account) => ({ type: 'account', account }));
      for (const transaction of transactions) {
        transaction.txs.forEach((item, index) => records.push({
          type: 'event',
          event: {
            accountId: transaction.account_id,
            seq: index + 1,
            order_id: item.order_id,
            tx_type: item.tx_type as '1' | '2',
            debit: item.debit,
            credit: item.credit,
            confirmed_date: item.confirmed_date,
            openingBalance: 0,
            newAvailableBalance: item.balance,
            balance: item.balance,
          },
        }));
      }
      const contents = records.map((record) => JSON.stringify(record)).join('\n');
      await writeFile(this.filePath, contents ? `${contents}\n` : '', 'utf8');
    });
  }

  private async materialize(): Promise<{ accounts: Map<string, Account>; transactions: Map<string, Transaction> }> {
    const accounts = new Map<string, Account>();
    const transactions = new Map<string, Transaction>();
    for (const record of await this.readRecords()) {
      if (record.type === 'account') {
        accounts.set(record.account._id, { ...record.account });
        continue;
      }
      const event = record.event;
      const transaction = transactions.get(event.accountId) ?? { account_id: event.accountId, txs: [] };
      const item: TransactionItem = {
        confirmed_date: event.confirmed_date,
        order_id: event.order_id,
        tx_type: event.tx_type,
        debit: event.debit,
        credit: event.credit,
        balance: event.balance,
      };
      if (!transaction.txs.some((tx) => tx.order_id === item.order_id)) transaction.txs.push(item);
      transactions.set(event.accountId, transaction);
      const account = accounts.get(event.accountId);
      if (account && event.seq >= account.seq) {
        accounts.set(event.accountId, { ...account, balance: event.balance, available_balance: event.balance, seq: event.seq });
      }
    }
    return { accounts, transactions };
  }

  private async readRecords(): Promise<LedgerRecord[]> {
    await this.initialize();
    const contents = await readFile(this.filePath, 'utf8');
    return contents.split('\n').filter(Boolean).map((line) => JSON.parse(line) as LedgerRecord);
  }

  private async append(record: LedgerRecord): Promise<void> {
    await this.enqueue(() => appendFile(this.filePath, `${JSON.stringify(record)}\n`, 'utf8'));
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    this.writeQueue = this.writeQueue.then(task);
    return this.writeQueue;
  }
}
