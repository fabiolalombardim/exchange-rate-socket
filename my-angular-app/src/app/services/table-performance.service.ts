import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class TablePerformanceService {
  private readonly durationSubject = new BehaviorSubject(0);
  readonly duration$ = this.durationSubject.asObservable();

  report(duration: number): void {
    this.durationSubject.next(duration);
  }
}
