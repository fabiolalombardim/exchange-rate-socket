import { AfterViewInit, ChangeDetectionStrategy, Component, Input, OnChanges, ViewChild } from '@angular/core';
import { Account } from '../../models/account.model';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { NavigationExtras, Router } from '@angular/router';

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

  constructor(private readonly router: Router) {

  }

  ngOnChanges() {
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

  public goToDetails = (account: Account) => {
    const navigationExtras: NavigationExtras = {
      state: {
        ...account
      }
    };
    this.router.navigate(['/account'], navigationExtras);

  }

}
