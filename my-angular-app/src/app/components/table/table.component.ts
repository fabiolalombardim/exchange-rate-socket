import { AfterViewInit, afterRender, ChangeDetectionStrategy, Component, ElementRef, Input, OnChanges, ViewChild } from '@angular/core';
import { Account } from '../../models/account.model';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { NavigationExtras, Router } from '@angular/router';
import { TablePerformanceService } from '../../services/table-performance.service';

@Component({
  selector: 'app-table',
  templateUrl: './table.component.html',
  styleUrl: './table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableComponent implements OnChanges, AfterViewInit {

  @Input() displayedColumns: string[] = []
  @Input() dataSource!: Account[];
  @Input() exchangeRate!: number;

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  readonly dataSourceTable = new MatTableDataSource<Account>();
  private renderStartedAt: number | null = null;
  private trackedRow: HTMLTableRowElement | null = null;
  private trackedRowId = '';
  private lastRowOrder = '';

  constructor(
    private readonly router: Router,
    private readonly tablePerformance: TablePerformanceService
  ) {
    afterRender(() => {
      const rows = this.tableElement?.nativeElement.querySelectorAll<HTMLTableRowElement>('tbody tr');
      if (!rows?.length) return;

      const rowOrder = Array.from(rows, (row) => row.id).join('|');
      if (this.renderStartedAt === null && rowOrder === this.lastRowOrder) return;
      this.lastRowOrder = rowOrder;

      if (!this.trackedRow) {
        this.trackedRow = rows[0];
        this.trackedRowId = this.trackedRow.id;
      }

      this.tablePerformance.reportDomCheck({
        rowId: this.trackedRowId,
        connected: this.trackedRow.isConnected,
        idUnchanged: this.trackedRow.id === this.trackedRowId,
        sameNode: Array.from(rows).find((row) => row.id === this.trackedRowId) === this.trackedRow,
      });

      if (this.renderStartedAt === null) return;

      const duration = Number((performance.now() - this.renderStartedAt).toFixed(2));
      this.renderStartedAt = null;
      this.tablePerformance.report(duration);
    });
  }

  @ViewChild('accountTable', { read: ElementRef })
  private tableElement?: ElementRef<HTMLTableElement>;

  ngOnChanges() {
    this.renderStartedAt = performance.now();
    this.dataSourceTable.data = this.dataSource;
    if (this.sort) {
      this.dataSourceTable.sort = this.sort;
    }
    if (this.paginator) {
      this.dataSourceTable.paginator = this.paginator;
    }
  }

  ngAfterViewInit() {
    this.dataSourceTable.sort = this.sort;
    this.dataSourceTable.paginator = this.paginator;
  }

  trackByAccount(_: number, account: Account): string {
    return account._id;
  }

  sortByName(): void {
    this.sort.sort({
      id: 'name',
      start: this.sort.active === 'name' && this.sort.direction === 'asc' ? 'desc' : 'asc',
      disableClear: false,
    });
  }

  public goToDetails = (account: Account) => {
    const navigationExtras: NavigationExtras = {
      state: {
        ...account
      }
    };
    this.router.navigate(['/account'], navigationExtras);

  }

}
