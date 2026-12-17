import { LedgerProtocolClient } from './ledger-protocol';

describe('LedgerProtocolClient', () => {
  it('deduplicates and orders events after snapshot recovery', async () => {
    const records: unknown[] = [];
    const client = new LedgerProtocolClient({ append: async (record) => { records.push(record); } });
    await client.applySnapshot({ accountId: 'A', balance: 100, seq: 1 });
    const event2 = { accountId: 'A', seq: 2, order_id: 'e2', tx_type: '2' as const, debit: 10, credit: 0, confirmed_date: 't2', openingBalance: 100, newAvailableBalance: 90 };
    const event3 = { accountId: 'A', seq: 3, order_id: 'e3', tx_type: '1' as const, debit: 0, credit: 5, confirmed_date: 't3', openingBalance: 90, newAvailableBalance: 95 };
    await client.receive(event3);
    expect(client.hasGap('A')).toBe(true);
    await client.receive(event2);
    await client.receive(event2);
    expect(client.getAccount('A')).toEqual({ accountId: 'A', balance: 95, seq: 3 });
    expect(records.filter((record: any) => record.type === 'applied')).toHaveLength(2);
  });
});
