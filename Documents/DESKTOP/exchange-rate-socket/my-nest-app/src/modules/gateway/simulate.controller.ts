import { Body, Controller, Post } from '@nestjs/common';
import { LedgerSimulatorService } from './ledger-simulator.service';
import { SocketGateway } from './socket.gateway';

export interface BurstRequest {
  accountId?: string;
  count?: number;
  intervalMs?: number;
  duplicates?: number;
  outOfOrder?: boolean;
  dropCount?: number;
}

export interface DisconnectRequest {
  accountId?: string;
  durationMs?: number;
  burstDuringDisconnect?: number;
}

@Controller('simulate')
export class SimulateController {
  constructor(
    private readonly simulator: LedgerSimulatorService,
    private readonly gateway: SocketGateway
  ) {}

  @Post('burst')
  async triggerBurst(@Body() body: BurstRequest) {
    return this.gateway.emitBurst({
      accountId: body.accountId,
      count: body.count ?? 100,
      intervalMs: body.intervalMs ?? 5,
      duplicates: body.duplicates ?? 0,
      outOfOrder: body.outOfOrder ?? false,
      dropCount: body.dropCount ?? 0,
    });
  }

  @Post('disconnect')
  async forceDisconnect(@Body() body: DisconnectRequest) {
    return this.gateway.forceDisconnectAndBurst({
      accountId: body.accountId,
      durationMs: body.durationMs ?? 1500,
      burstDuringDisconnect: body.burstDuringDisconnect ?? 15,
    });
  }

  @Post('reset')
  async reset() {
    await this.simulator.resetToSeed();
    return { status: 'reset' };
  }
}
