import { Test, TestingModule } from '@nestjs/testing';
import { TransactionService } from './transactions.service';
import { FileLedgerRepository } from '../../storage/file-ledger.repository';

describe('TransactionService', () => {
  let service: TransactionService;
  let ledger: FileLedgerRepository;

  const mockTransaction = {
    _id: 'mockId',
    account_id: 'mockAccountId',
    txs: [
      {
        confirmed_date: '2024-08-11T23:00:00.000Z',
        order_id: 'APVRTG',
        tx_type: '1',
        debit: 0,
        credit: 1,
        balance: 1,
      },
    ],
  };

  beforeEach(async () => {
    ledger = {
      readTransactions: jest.fn().mockResolvedValue([mockTransaction]),
    } as unknown as FileLedgerRepository;
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionService,
        { provide: FileLedgerRepository, useValue: ledger },
      ],
    }).compile();

    service = module.get<TransactionService>(TransactionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findById', () => {
    it('should return null if no transaction is found', async () => {
      (ledger.readTransactions as jest.Mock).mockResolvedValue([]);
      await expect(service.findById('nonexistentId')).resolves.toBeNull();
    });
  });

  describe('findAll', () => {
    it('should return all transactions', async () => {
      await service.findAll();
      expect(ledger.readTransactions).toHaveBeenCalledWith();
    });
  });
});
