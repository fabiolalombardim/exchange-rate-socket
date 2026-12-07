const dbName = 'accounts';
const accountsDb = db.getSiblingDB(dbName);

const mainId = ObjectId('66f5b8abfb32e528cb811ce5');
const savingsId = ObjectId('66f5b8abfb32e528cb811ce6');
const tradingId = ObjectId('66f5b8abfb32e528cb811ce7');

accountsDb.accounts.deleteMany({});
accountsDb.transactions.deleteMany({});

accountsDb.accounts.insertMany([
  {
    _id: mainId,
    name: 'Main BTC Wallet',
    category: 'Crypto',
    tag: 'BTC',
    balance: 3.75,
    available_balance: 3.75,
    seq: 3,
  },
  {
    _id: savingsId,
    name: 'Cold Storage',
    category: 'Savings',
    tag: 'BTC',
    balance: 5.5,
    available_balance: 5.5,
    seq: 2,
  },
  {
    _id: tradingId,
    name: 'Trading Account',
    category: 'Trading',
    tag: 'BTC',
    balance: 1.8,
    available_balance: 1.8,
    seq: 2,
  },
]);

accountsDb.transactions.insertMany([
  {
    account_id: mainId,
    txs: [
      {
        confirmed_date: '2026-12-01T10:00:00.000Z',
        order_id: 'ORD-1001',
        tx_type: '1',
        debit: 0,
        credit: 2.5,
        balance: 2.5,
      },
      {
        confirmed_date: '2026-12-02T14:30:00.000Z',
        order_id: 'ORD-1002',
        tx_type: '1',
        debit: 0,
        credit: 2.0,
        balance: 4.5,
      },
      {
        confirmed_date: '2026-12-03T09:15:00.000Z',
        order_id: 'ORD-1003',
        tx_type: '2',
        debit: 0.75,
        credit: 0,
        balance: 3.75,
      },
    ],
  },
  {
    account_id: savingsId,
    txs: [
      {
        confirmed_date: '2026-12-01T08:00:00.000Z',
        order_id: 'ORD-2001',
        tx_type: '1',
        debit: 0,
        credit: 6.0,
        balance: 6.0,
      },
      {
        confirmed_date: '2026-12-04T16:45:00.000Z',
        order_id: 'ORD-2002',
        tx_type: '2',
        debit: 0.5,
        credit: 0,
        balance: 5.5,
      },
    ],
  },
  {
    account_id: tradingId,
    txs: [
      {
        confirmed_date: '2026-12-02T11:20:00.000Z',
        order_id: 'ORD-3001',
        tx_type: '1',
        debit: 0,
        credit: 3.0,
        balance: 3.0,
      },
      {
        confirmed_date: '2026-12-05T13:10:00.000Z',
        order_id: 'ORD-3002',
        tx_type: '2',
        debit: 1.2,
        credit: 0,
        balance: 1.8,
      },
    ],
  },
]);

print('Seeded accounts and transactions in database:', dbName);
