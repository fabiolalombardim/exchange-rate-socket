export class TransactionItem {
  confirmed_date: string;
  order_id: string;
  tx_type: string;
  debit: number;
  credit: number;
  balance: number;
}

export class Transaction {
  account_id: string;
  txs: TransactionItem[];
}
