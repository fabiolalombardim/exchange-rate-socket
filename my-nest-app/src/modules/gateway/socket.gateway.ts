import {
  WebSocketServer,
  OnGatewayInit,
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import { interval } from 'rxjs';
import { Chance } from 'chance';
import { getRandomItem } from '../../utils/utils';
import {
  LedgerSimulatorService,
  SequencedBalanceUpdate,
} from './ledger-simulator.service';
import type { BurstRequest, DisconnectRequest } from './simulate.controller';

@WebSocketGateway({ cors: true })
export class SocketGateway implements OnGatewayInit {
  @WebSocketServer() server: Server;
  private exchangeRate: number;
  private lastManualFaultAt = 0;

  constructor(private readonly simulator: LedgerSimulatorService) {}

  afterInit() {
    this.sendInitialExchangeRate();
    this.startExchangeRateUpdates();
    this.startBalanceUpdates();
  }

  handleConnection() {
    this.exchangeRate = this.getRandomExchangeRate();
    this.server.emit('exchangeRate', this.exchangeRate);
  }

  @SubscribeMessage('triggerBurst')
  async handleTriggerBurst(@MessageBody() payload: BurstRequest) {
    return this.emitBurst({
      accountId: payload?.accountId,
      count: payload?.count ?? 100,
      intervalMs: payload?.intervalMs ?? 5,
      duplicates: payload?.duplicates ?? 0,
      outOfOrder: payload?.outOfOrder ?? false,
      dropCount: payload?.dropCount ?? 0,
    });
  }

  async emitBurst(options: Required<Omit<BurstRequest, 'accountId'>> & { accountId?: string }) {
    this.lastManualFaultAt = Date.now();
    const ids = this.simulator.getAccountIds();
    const targetId = options.accountId || (ids.length > 0 ? getRandomItem(ids) : undefined);

    const generated: SequencedBalanceUpdate[] = [];
    for (let i = 0; i < options.count; i++) {
      const ev = await this.simulator.generateNextEvent(targetId);
      if (ev) generated.push(ev);
    }

    // Inject dropped events (saved in DB for snapshot recovery, omitted from socket stream)
    let toEmit = [...generated];
    if (options.dropCount > 0 && toEmit.length > 2) {
      const drops = Math.min(options.dropCount, toEmit.length - 2);
      toEmit.splice(1, drops);
    }

    // Inject duplicate emissions
    for (let i = 0; i < options.duplicates && i < toEmit.length; i++) {
      toEmit.push({ ...toEmit[i] });
    }

    // Inject out-of-order swaps
    if (options.outOfOrder && toEmit.length > 2) {
      for (let i = 0; i < toEmit.length - 1; i += 2) {
        const tmp = toEmit[i];
        toEmit[i] = toEmit[i + 1];
        toEmit[i + 1] = tmp;
      }
    }

    if (options.intervalMs <= 0) {
      for (const ev of toEmit) {
        this.server.emit('balanceUpdate', ev);
      }
    } else {
      toEmit.forEach((ev, idx) => {
        setTimeout(() => {
          this.server.emit('balanceUpdate', ev);
        }, idx * options.intervalMs);
      });
    }

    const last = generated[generated.length - 1];
    return {
      accountId: targetId,
      generatedCount: generated.length,
      emittedCount: toEmit.length,
      expectedBalance: last?.newAvailableBalance ?? null,
      lastSeq: last?.seq ?? null,
    };
  }

  async forceDisconnectAndBurst(options: DisconnectRequest) {
    this.lastManualFaultAt = Date.now();
    const durationMs = options.durationMs ?? 1500;
    const burstCount = options.burstDuringDisconnect ?? 15;

    for (const [, socket] of this.server.sockets.sockets) {
      socket.conn.close();
    }

    const generated: SequencedBalanceUpdate[] = [];
    for (let i = 0; i < burstCount; i++) {
      const ev = await this.simulator.generateNextEvent(options.accountId);
      if (ev) generated.push(ev);
    }

    const last = generated[generated.length - 1];
    return {
      accountId: last?.accountId ?? options.accountId ?? null,
      disconnectedForMs: durationMs,
      missedEventsGenerated: generated.length,
      expectedBalance: last?.newAvailableBalance ?? null,
      lastSeq: last?.seq ?? null,
    };
  }

  private sendInitialExchangeRate() {
    this.exchangeRate = this.getRandomExchangeRate();
    this.server.emit('exchangeRate', this.exchangeRate);
  }

  private startExchangeRateUpdates() {
    interval(30000).subscribe(() => {
      this.exchangeRate = this.getRandomExchangeRate();
      this.server.emit('exchangeRate', this.exchangeRate);
    });
  }

  private getRandomExchangeRate(): number {
    const chance = new Chance();
    return chance.floating({ min: 5000, max: 12001, fixed: 2 });
  }

  private startBalanceUpdates() {
    interval(10000).subscribe(async () => {
      if (Date.now() - this.lastManualFaultAt < 15000) return;
      const ids = this.simulator.getAccountIds();
      if (ids.length === 0) return;
      const accountId = getRandomItem(ids);
      const event = await this.simulator.generateNextEvent(accountId);
      if (event) {
        this.server.emit('balanceUpdate', event);
      }
    });
  }
}
