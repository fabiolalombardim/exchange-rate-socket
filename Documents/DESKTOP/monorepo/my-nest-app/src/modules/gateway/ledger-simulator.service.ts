import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Account, AccountDocument } from '../account/account.schema';
import {
  Transaction,
  TransactionDocument,
} from '../transactions/transactions.schema';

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

interface AccountLedgerState {
  accountId: string;
  openingBalance: number;
  currentBalance: number;
  seq: number;
}

@Injectable()
export class LedgerSimulatorService implements OnModuleInit {
  private ledgers = new Map<string, AccountLedgerState>();

  constructor(
    @InjectModel(Account.name) private accountModel: Model<AccountDocument>,
    @InjectModel(Transaction.name) private trxModel: Model<TransactionDocument>
  ) {}

  async onModuleInit(): Promise<void> {
    await this.syncFromDatabase();
  }

  async syncFromDatabase(): Promise<void> {
    this.ledgers.clear();
    const accounts = await this.accountModel.find().lean().exec();
    const allTrxs = await this.trxModel.find().lean().exec();

    const txByAccount = new Map<string, number>();
    for (const doc of allTrxs) {
      txByAccount.set(String(doc.account_id), doc.txs?.length ?? 0);
    }

    for (const acc of accounts) {
      const id = String(acc._id);
      this.ledgers.set(id, {
        accountId: id,
        openingBalance: 0,
        currentBalance: Number(acc.balance ?? 0),
        seq: txByAccount.get(id) ?? 0,
      });
    }
  }

  getAccountIds(): string[] {
    return Array.from(this.ledgers.keys());
  }

  async generateNextEvent(
    accountId?: string
  ): Promise<SequencedBalanceUpdate | null> {
    if (this.ledgers.size === 0) {
      await this.syncFromDatabase();
    }
    const ids = this.getAccountIds();
    if (ids.length === 0) return null;

    const targetId = accountId && this.ledgers.has(accountId) ? accountId : ids[0];
    const state = this.ledgers.get(targetId)!;

    state.seq += 1;
    const isCredit = state.currentBalance < 0.5 || Math.random() >= 0.4;
    const amount = Number((0.05 + Math.random() * 0.45).toFixed(2));
    const credit = isCredit ? amount : 0;
    const debit = isCredit ? 0 : Math.min(amount, state.currentBalance);
    state.currentBalance = Number(
      (state.currentBalance + credit - debit).toFixed(2)
    );

    const tx = {
      confirmed_date: new Date().toISOString(),
      order_id: `ORD-${Date.now()}-${state.seq}`,
      tx_type: isCredit ? ('1' as const) : ('2' as const),
      debit,
      credit,
      balance: state.currentBalance,
    };

    const objectId = new Types.ObjectId(targetId);
    await Promise.all([
      this.trxModel.updateOne(
        { account_id: objectId },
        { $push: { txs: tx } },
        { upsert: true }
      ),
      this.accountModel.updateOne(
        { _id: objectId },
        {
          $set: {
            balance: state.currentBalance,
            available_balance: state.currentBalance,
            seq: state.seq,
          },
        }
      ),
    ]);

    return {
      accountId: targetId,
      seq: state.seq,
      order_id: tx.order_id,
      tx_type: tx.tx_type,
      debit: tx.debit,
      credit: tx.credit,
      confirmed_date: tx.confirmed_date,
      openingBalance: state.openingBalance,
      newAvailableBalance: state.currentBalance,
    };
  }

  async generateBurst(
    count: number,
    accountId?: string
  ): Promise<SequencedBalanceUpdate[]> {
    if (this.ledgers.size === 0) {
      await this.syncFromDatabase();
    }
    const ids = this.getAccountIds();
    if (ids.length === 0 || count <= 0) return [];

    const targetId =
      accountId && this.ledgers.has(accountId) ? accountId : ids[0];
    const state = this.ledgers.get(targetId)!;

    const events: SequencedBalanceUpdate[] = [];
    const txs: Array<{
      confirmed_date: string;
      order_id: string;
      tx_type: '1' | '2';
      debit: number;
      credit: number;
      balance: number;
    }> = [];

    const nowBase = Date.now();
    for (let i = 0; i < count; i++) {
      state.seq += 1;
      const isCredit = state.currentBalance < 0.5 || Math.random() >= 0.4;
      const amount = Number((0.05 + Math.random() * 0.45).toFixed(2));
      const credit = isCredit ? amount : 0;
      const debit = isCredit ? 0 : Math.min(amount, state.currentBalance);
      state.currentBalance = Number(
        (state.currentBalance + credit - debit).toFixed(2)
      );

      const tx = {
        confirmed_date: new Date(nowBase + i).toISOString(),
        order_id: `ORD-${nowBase}-${state.seq}`,
        tx_type: isCredit ? ('1' as const) : ('2' as const),
        debit,
        credit,
        balance: state.currentBalance,
      };
      txs.push(tx);
      events.push({
        accountId: targetId,
        seq: state.seq,
        order_id: tx.order_id,
        tx_type: tx.tx_type,
        debit: tx.debit,
        credit: tx.credit,
        confirmed_date: tx.confirmed_date,
        openingBalance: state.openingBalance,
        newAvailableBalance: state.currentBalance,
      });
    }

    const objectId = new Types.ObjectId(targetId);
    await Promise.all([
      this.trxModel.updateOne(
        { account_id: objectId },
        { $push: { txs: { $each: txs } } },
        { upsert: true }
      ),
      this.accountModel.updateOne(
        { _id: objectId },
        {
          $set: {
            balance: state.currentBalance,
            available_balance: state.currentBalance,
            seq: state.seq,
          },
        }
      ),
    ]);

    return events;
  }

  async resetToSeed(): Promise<void> {
    const mainId = new Types.ObjectId('66f5b8abfb32e528cb811ce5');
    const savingsId = new Types.ObjectId('66f5b8abfb32e528cb811ce6');
    const tradingId = new Types.ObjectId('66f5b8abfb32e528cb811ce7');

    await this.accountModel.deleteMany({});
    await this.trxModel.deleteMany({});

    await this.accountModel.insertMany([
      {
        _id: mainId,
        name: 'Main BTC Wallet',
        category: 'Crypto',
        tag: 'BTC',
        balance: 3.75,
        available_balance: 3.75,
        seq: 3,
      },
      {
        _id: savingsId,
        name: 'Cold Storage',
        category: 'Savings',
        tag: 'BTC',
        balance: 5.5,
        available_balance: 5.5,
        seq: 2,
      },
      {
        _id: tradingId,
        name: 'Trading Account',
        category: 'Trading',
        tag: 'BTC',
        balance: 1.8,
        available_balance: 1.8,
        seq: 2,
      },
    ]);

    await this.trxModel.insertMany([
      {
        account_id: mainId,
        txs: [
          {
            confirmed_date: '2026-12-01T10:00:00.000Z',
            order_id: 'ORD-1001',
            tx_type: '1',
            debit: 0,
            credit: 2.5,
            balance: 2.5,
          },
          {
            confirmed_date: '2026-12-02T14:30:00.000Z',
            order_id: 'ORD-1002',
            tx_type: '1',
            debit: 0,
            credit: 2.0,
            balance: 4.5,
          },
          {
            confirmed_date: '2026-12-03T09:15:00.000Z',
            order_id: 'ORD-1003',
            tx_type: '2',
            debit: 0.75,
            credit: 0,
            balance: 3.75,
          },
        ],
      },
      {
        account_id: savingsId,
        txs: [
          {
            confirmed_date: '2026-12-01T08:00:00.000Z',
            order_id: 'ORD-2001',
            tx_type: '1',
            debit: 0,
            credit: 6.0,
            balance: 6.0,
          },
          {
            confirmed_date: '2026-12-04T16:45:00.000Z',
            order_id: 'ORD-2002',
            tx_type: '2',
            debit: 0.5,
            credit: 0,
            balance: 5.5,
          },
        ],
      },
      {
        account_id: tradingId,
        txs: [
          {
            confirmed_date: '2026-12-02T11:20:00.000Z',
            order_id: 'ORD-3001',
            tx_type: '1',
            debit: 0,
            credit: 3.0,
            balance: 3.0,
          },
          {
            confirmed_date: '2026-12-05T13:10:00.000Z',
            order_id: 'ORD-3002',
            tx_type: '2',
            debit: 1.2,
            credit: 0,
            balance: 1.8,
          },
        ],
      },
    ]);

    await this.syncFromDatabase();
  }
}
