export interface BalanceRegistry {
  accountId: string;
  seq: number;
  order_id: string;
  tx_type: '1' | '2';
  debit: number;
  credit: number;
  confirmed_date: string;
  openingBalance: number;
  newAvailableBalance: number;
}
