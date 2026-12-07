import { Injectable } from '@angular/core';
import {
  combineLatest,
  exhaustMap,
  map,
  merge,
  Observable,
  of,
  shareReplay,
} from 'rxjs';
import { Account } from '../models/account.model';
import { AccountService } from './account.service';
import { SocketService } from './exchange-rate.service';

@Injectable({ providedIn: 'root' })
export class LedgerStoreService {
  accounts$: Observable<Account[]>;

  constructor(
    private accountService: AccountService,
    private socketService: SocketService
  ) {
    const snapshot$ = merge(
      of(void 0),
      this.socketService.reconnected$,
      this.socketService.balanceUpdate$
    ).pipe(
      exhaustMap(() => this.accountService.getAccounts())
    );

    this.accounts$ = combineLatest([
      snapshot$,
      this.socketService.exchangeRate$,
    ]).pipe(
      map(([accounts, rate]) =>
        accounts.map((a) => ({
          ...a,
          balance_in_usd: a.balance * rate,
          available_balance_in_usd: a.available_balance * rate,
          exchange_rate: rate,
        }))
      ),
      shareReplay(1)
    );
  }
}
