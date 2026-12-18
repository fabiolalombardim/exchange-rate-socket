import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface TableDomCheck {
  rowId: string;
  connected: boolean;
  idUnchanged: boolean;
  sameNode: boolean;
}

@Injectable({ providedIn: 'root' })
export class TablePerformanceService {
  private readonly durationSubject = new BehaviorSubject(0);
  private readonly domCheckSubject = new BehaviorSubject<TableDomCheck | null>(null);
  readonly duration$ = this.durationSubject.asObservable();
  readonly domCheck$ = this.domCheckSubject.asObservable();

  report(duration: number): void {
    this.durationSubject.next(duration);
  }

  reportDomCheck(check: TableDomCheck): void {
    this.domCheckSubject.next(check);
  }
}
