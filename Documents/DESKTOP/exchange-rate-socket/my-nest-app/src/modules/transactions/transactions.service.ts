import { Injectable } from '@nestjs/common';
import { Transaction } from './transactions.schema';
import { FileLedgerRepository } from '../../storage/file-ledger.repository';

@Injectable()
export class TransactionService {
  constructor(private readonly ledger: FileLedgerRepository) {}

  // Find a specific account by ID
  async findById(id: string): Promise<Transaction | null> {
    const result = await this.ledger.readTransactions(id);
    return result[0] ?? null;
  }

  async findAll(): Promise<Transaction[]> {
    return this.ledger.readTransactions();
  }
}
