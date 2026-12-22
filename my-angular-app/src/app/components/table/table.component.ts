import {
  Component,
  Input,
  OnChanges,
  ViewChild,
  AfterViewInit,
  ChangeDetectionStrategy,
  SimpleChanges
} from '@angular/core';
import { Account } from '../../models/account.model';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { NavigationExtras, Router } from '@angular/router';

@Component({
  selector: 'app-table',
  templateUrl: './table.component.html',
  styleUrl: './table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TableComponent implements OnChanges, AfterViewInit {

  @Input() displayedColumns: string[] = []
  @Input() dataSource: Account[] = [];
  @Input() exchangeRate!: number;

  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  readonly dataSourceTable = new MatTableDataSource<Account>([]);

  constructor(private readonly router: Router) {

  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['dataSource'] && this.dataSource) {
      this.dataSourceTable.data = this.dataSource;
    }
  }

  ngAfterViewInit() {
    this.dataSourceTable.sort = this.sort; // Assign MatSort to the data source
    this.dataSourceTable.paginator = this.paginator; // Assign MatPaginator to the data source
  }

  trackByAccountId = (_index: number, item: Account): string => item._id

  public goToDetails = (account: Account) => {
    const navigationExtras: NavigationExtras = {
      state: {
        ...account
      }
    };
    this.router.navigate(['/account'], navigationExtras);

  }

}
