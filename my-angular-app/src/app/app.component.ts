import { Component, NgZone, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ConfigService } from './services/config.service';
import { Subscription } from 'rxjs';
import { TableDomCheck, TablePerformanceService } from './services/table-performance.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit, OnDestroy {
  maxFrameMs = 0;
  lastFrameMs = 0;
  tableRenderMs = 0;
  maxTableRenderMs = 0;
  tableDomCheck: TableDomCheck | null = null;
  longTaskCount = 0;
  lastFaultStatus = '';

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private perfObserver: PerformanceObserver | null = null;
  private tablePerformanceSubscription?: Subscription;
  private tableDomSubscription?: Subscription;
  private onVisibilityChange = () => {
    if (document.hidden) {
      this.lastTimestamp = 0;
    }
  };

  constructor(
    private readonly ngZone: NgZone,
    private readonly http: HttpClient,
    private readonly configService: ConfigService,
    private readonly tablePerformance: TablePerformanceService
  ) {}

  ngOnInit(): void {
    this.tablePerformanceSubscription = this.tablePerformance.duration$.subscribe((duration) => {
      this.tableRenderMs = duration;
      this.maxTableRenderMs = Math.max(this.maxTableRenderMs, duration);
    });
    this.tableDomSubscription = this.tablePerformance.domCheck$.subscribe((check) => {
      this.tableDomCheck = check;
    });
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.startFrameMonitor();
    this.startLongTaskMonitor();
  }

  private startFrameMonitor(): void {
    this.ngZone.runOutsideAngular(() => {
      const tick = (now: number) => {
        if (!document.hidden && this.lastTimestamp > 0) {
          const delta = Number((now - this.lastTimestamp).toFixed(1));
          this.lastFrameMs = delta;
          if (delta > this.maxFrameMs) {
            this.ngZone.run(() => {
              this.maxFrameMs = delta;
            });
          }
        }
        this.lastTimestamp = document.hidden ? 0 : now;
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  private startLongTaskMonitor(): void {
    if (typeof PerformanceObserver === 'undefined') return;
    try {
      this.perfObserver = new PerformanceObserver((list) => {
        let added = 0;
        for (const entry of list.getEntries()) {
          if (entry.duration > 50) {
            added += 1;
          }
        }
        if (added > 0) {
          this.ngZone.run(() => {
            this.longTaskCount += added;
          });
        }
      });
      this.perfObserver.observe({ entryTypes: ['longtask'] });
    } catch {
      // Browser does not support longtask observer
    }
  }

  resetMetrics(): void {
    this.maxFrameMs = 0;
    this.lastFrameMs = 0;
    this.tableRenderMs = 0;
    this.maxTableRenderMs = 0;
    this.longTaskCount = 0;
    this.lastFaultStatus = '';
  }

  triggerBurst(faulty: boolean): void {
    const accountId = '66f5b8abfb32e528cb811ce5';
    const body = faulty
      ? { accountId, count: 100, intervalMs: 5, duplicates: 10, outOfOrder: true, dropCount: 3 }
      : { accountId, count: 3000, intervalMs: 0, duplicates: 0, outOfOrder: false, dropCount: 0 };

    this.http
      .post<{ expectedBalance: number; lastSeq: number }>(
        `${this.configService.apiUrl}/simulate/burst`,
        body
      )
      .subscribe({
        next: (res) => {
          this.lastFaultStatus = `Main BTC Wallet | lastSeq=${res.lastSeq} | expected=${res.expectedBalance}`;
        },
        error: () => {
          this.lastFaultStatus = 'Burst request failed';
        },
      });
  }

  triggerDisconnect(): void {
    this.http
      .post<{ expectedBalance: number; lastSeq: number }>(
        `${this.configService.apiUrl}/simulate/disconnect`,
        { accountId: '66f5b8abfb32e528cb811ce5', durationMs: 1500, burstDuringDisconnect: 15 }
      )
      .subscribe({
        next: (res) => {
          this.lastFaultStatus = `Main BTC Wallet (disconnect) | lastSeq=${res.lastSeq} | expected=${res.expectedBalance}`;
        },
        error: () => {
          this.lastFaultStatus = 'Disconnect request failed';
        },
      });
  }

  resetDatabase(): void {
    this.http.post(`${this.configService.apiUrl}/simulate/reset`, {}).subscribe({
      next: () => {
        this.lastFaultStatus = 'DB reset to seed (reload page to refresh)';
      },
    });
  }

  ngOnDestroy(): void {
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.perfObserver) this.perfObserver.disconnect();
    this.tablePerformanceSubscription?.unsubscribe();
    this.tableDomSubscription?.unsubscribe();
  }
}
