/**
 * Fixed-capacity generic circular buffer for bounded O(1) appends of ticks,
 * candles, and sparkline points without unbounded memory growth.
 */
export class RingBuffer<T> {
  private readonly buffer: Array<T | undefined>;
  private head = 0;
  private count = 0;

  readonly capacity: number;

  constructor(capacity: number) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new RangeError("RingBuffer capacity must be a positive integer");
    }
    this.capacity = capacity;
    this.buffer = new Array<T | undefined>(capacity);
  }

  get length(): number {
    return this.count;
  }

  push(item: T): void {
    const writeIndex = (this.head + this.count) % this.capacity;
    this.buffer[writeIndex] = item;
    if (this.count < this.capacity) {
      this.count += 1;
    } else {
      this.head = (this.head + 1) % this.capacity;
    }
  }

  last(): T | undefined {
    if (this.count === 0) return undefined;
    const lastIndex = (this.head + this.count - 1) % this.capacity;
    return this.buffer[lastIndex];
  }

  replaceLast(item: T): void {
    if (this.count === 0) {
      this.push(item);
      return;
    }
    const lastIndex = (this.head + this.count - 1) % this.capacity;
    this.buffer[lastIndex] = item;
  }

  toArray(): T[] {
    const result = new Array<T>(this.count);
    for (let i = 0; i < this.count; i += 1) {
      result[i] = this.buffer[(this.head + i) % this.capacity] as T;
    }
    return result;
  }

  clear(): void {
    this.buffer.fill(undefined);
    this.head = 0;
    this.count = 0;
  }
}
