import { Module } from '@nestjs/common';
import { AccountService } from './account.service';
import { FileLedgerRepository } from '../../storage/file-ledger.repository';

@Module({
  providers: [AccountService, FileLedgerRepository],
  exports: [AccountService],
})
export class AccountModule {}
