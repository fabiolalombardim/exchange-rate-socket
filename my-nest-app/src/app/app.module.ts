import { Module } from '@nestjs/common';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AccountModule } from '../modules/account/account.module';
import { SocketGateway } from '../modules/gateway/socket.gateway';
import { LEDGER_RANDOM, LedgerSimulatorService, VIRTUAL_CLOCK } from '../modules/gateway/ledger-simulator.service';
import { FixedClock, SeededRandom } from '../core/determinism';
import { SimulateController } from '../modules/gateway/simulate.controller';
import { TransactionsController } from '../modules/transactions/transactions.controller';
import { TransactionModule } from '../modules/transactions/transactions.module';
import { FileLedgerRepository } from '../storage/file-ledger.repository';

@Module({
  imports: [AccountModule, TransactionModule],
  controllers: [AppController, TransactionsController, SimulateController],
  providers: [
    AppService,
    SocketGateway,
    LedgerSimulatorService,
    { provide: FileLedgerRepository, useFactory: () => new FileLedgerRepository() },
    { provide: LEDGER_RANDOM, useFactory: () => new SeededRandom(1) },
    { provide: VIRTUAL_CLOCK, useFactory: () => new FixedClock(0) },
  ],
})
export class AppModule {}
