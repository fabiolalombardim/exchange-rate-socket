import { Module } from '@nestjs/common';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MongooseModule } from '@nestjs/mongoose';
import { AccountModule } from '../modules/account/account.module';
import { Account, AccountSchema } from '../modules/account/account.schema';
import { SocketGateway } from '../modules/gateway/socket.gateway';
import { LedgerSimulatorService } from '../modules/gateway/ledger-simulator.service';
import { SimulateController } from '../modules/gateway/simulate.controller';
import {
  Transaction,
  TransactionSchema,
} from '../modules/transactions/transactions.schema';
import { TransactionsController } from '../modules/transactions/transactions.controller';
import { TransactionModule } from '../modules/transactions/transactions.module';

@Module({
  imports: [
    MongooseModule.forRoot(
      process.env.MONGO_URI ||
        process.env.ATLAS_URI ||
        'mongodb://localhost:27017/accounts',
      {
        dbName: 'accounts',
      }
    ),
    MongooseModule.forFeature([
      { name: 'transactions', schema: TransactionSchema },
      { name: Transaction.name, schema: TransactionSchema },
      { name: Account.name, schema: AccountSchema },
    ]),
    AccountModule,
    TransactionModule,
  ],
  controllers: [AppController, TransactionsController, SimulateController],
  providers: [AppService, SocketGateway, LedgerSimulatorService],
})
export class AppModule {}
