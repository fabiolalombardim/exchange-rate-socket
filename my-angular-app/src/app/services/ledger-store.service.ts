import { Injectable } from '@angular/core';
import {
  combineLatest,
  map,
  merge,
  Observable,
  of,
  shareReplay,
  Subject,
  debounceTime,
  exhaustMap,
  scan,
} from 'rxjs';
import { Account } from '../models/account.model';
import { AccountService } from './account.service';
import { SocketService } from './exchange-rate.service';
import { BalanceRegistry } from '../models/balance-registry';

@Injectable({ providedIn: 'root' })
export class LedgerStoreService {
  accounts$: Observable<Account[]>;
  private gap$ = new Subject<void>();
  private seen = new Set<string>();
  private pending = new Map<string, Map<number, BalanceRegistry>>();

  constructor(
    private accountService: AccountService,
    private socketService: SocketService
  ) {
    const snapshot$ = merge(
      of(void 0),
      this.socketService.reconnected$,
      this.gap$.pipe(debounceTime(200))
    ).pipe(
      exhaustMap(() => this.accountService.getAccounts()),
      map((accounts) => ({ type: 'snapshot' as const, accounts }))
    );

    const delta$ = this.socketService.balanceUpdate$.pipe(
      map((event) => ({ type: 'delta' as const, event }))
    );

    const state$ = merge(snapshot$, delta$).pipe(
      scan((accMap, action) => {
        if (action.type === 'snapshot') {
          action.accounts.forEach((a) =>
            accMap.set(a._id, this.drain({ ...a }))
          );
          return accMap;
        }
        const ev = action.event;
        const acc = accMap.get(ev.accountId);
        if (!acc || this.seen.has(ev.order_id) || ev.seq <= (acc.seq ?? 0)) {
          return accMap;
        }
        const queue =
          this.pending.get(ev.accountId) ?? new Map<number, BalanceRegistry>();
        queue.set(ev.seq, ev);
        this.pending.set(ev.accountId, queue);

        accMap.set(ev.accountId, this.drain(acc));
        if (queue.size > 0) this.gap$.next();
        return accMap;
      }, new Map<string, Account>()),
      debounceTime(16),
      map((m) => Array.from(m.values()))
    );

    this.accounts$ = combineLatest([
      state$,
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

  private drain(acc: Account): Account {
    const queue = this.pending.get(acc._id);
    let seq = acc.seq ?? 0;
    let bal = acc.available_balance;
    queue?.forEach((_, s) => {
      if (s <= seq) queue.delete(s);
    });

    while (queue?.has(seq + 1)) {
      const ev = queue.get(seq + 1);
      if (!ev) break;
      queue.delete(seq + 1);
      seq += 1;
      this.seen.add(ev.order_id);
      bal = Number((bal + ev.credit - ev.debit).toFixed(2));
    }
    return { ...acc, seq, balance: bal, available_balance: bal };
  }
}
