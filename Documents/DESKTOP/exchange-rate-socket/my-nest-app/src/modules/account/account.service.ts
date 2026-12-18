import { Injectable } from '@nestjs/common';
import { Account } from './account.schema';
import { FileLedgerRepository } from '../../storage/file-ledger.repository';

@Injectable()
export class AccountService {
  constructor(private readonly ledger: FileLedgerRepository) {}

  // Find all accounts
  async findAll(): Promise<Account[]> {
    return this.ledger.readAccounts();
  }

  // Find a specific account by ID
  async findById(id: string): Promise<Account | null> {
    return this.ledger.readAccount(id);
  }
}
