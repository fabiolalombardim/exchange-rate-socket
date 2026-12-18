import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

export type InboxRecord =
  | { type: 'received'; eventId: string; accountId: string; seq: number }
  | { type: 'applied'; eventId: string; accountId: string; seq: number }
  | { type: 'acknowledged'; accountId: string; seq: number };

export class FileDurableInbox {
  private readonly filePath: string;

  constructor(dataDir = process.env.LEDGER_DATA_DIR || resolve(process.cwd(), '.data')) {
    this.filePath = join(dataDir, 'client-inbox.log');
  }

  async append(record: InboxRecord): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await appendFile(this.filePath, `${JSON.stringify(record)}\n`, 'utf8');
  }

  async readAll(): Promise<InboxRecord[]> {
    await mkdir(dirname(this.filePath), { recursive: true });
    try {
      const contents = await readFile(this.filePath, 'utf8');
      return contents.split('\n').filter(Boolean).map((line) => JSON.parse(line) as InboxRecord);
    } catch { return []; }
  }
}
