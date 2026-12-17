import { Module } from '@nestjs/common';
import { TransactionService } from './transactions.service';
import { FileLedgerRepository } from '../../storage/file-ledger.repository';

@Module({
  providers: [TransactionService, FileLedgerRepository],
  exports: [TransactionService],
})
export class TransactionModule {}
