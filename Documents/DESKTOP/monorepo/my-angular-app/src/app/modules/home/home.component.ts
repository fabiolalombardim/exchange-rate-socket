import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { Account } from '../../models/account.model';
import { SocketService } from '../../services/exchange-rate.service';
import { LedgerStoreService } from '../../services/ledger-store.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit, OnDestroy {
  displayedColumns: string[] = [
    'name',
    'category',
    'tag',
    'balance',
    'availableBalance',
  ];
  dataSource: Account[] = [];
  exchangeRate = 0;
  private subscription = new Subscription();

  constructor(
    private readonly ledgerStore: LedgerStoreService,
    private readonly socketService: SocketService
  ) {}

  ngOnInit(): void {
    this.exchangeRate = this.socketService.getCurrentExchangeRate();

    this.subscription.add(
      this.socketService.exchangeRate$.subscribe((rate) => {
        this.exchangeRate = rate;
      })
    );

    this.subscription.add(
      this.ledgerStore.accounts$.subscribe((accounts) => {
        this.dataSource = accounts;
      })
    );
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
