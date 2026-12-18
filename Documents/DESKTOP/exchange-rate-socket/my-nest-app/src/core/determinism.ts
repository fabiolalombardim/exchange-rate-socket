export interface VirtualClock { now(): number; }

export class FixedClock implements VirtualClock {
  constructor(private readonly currentTime = 0) {}
  now(): number { return this.currentTime; }
}

export interface RandomSource { next(): number; }

export class SeededRandom implements RandomSource {
  private state: number;
  constructor(seed: number) { this.state = seed >>> 0; }
  next(): number {
    this.state = (1664525 * this.state + 1013904223) >>> 0;
    return this.state / 0x100000000;
  }
}
