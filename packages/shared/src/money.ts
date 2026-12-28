/** All amounts are integers in bani (1 RON = 100 bani). Never use floats for money. */
export type Bani = number;

export function assertBani(v: unknown, name = 'amount'): asserts v is Bani {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 1_000_000_000) {
    throw new Error(`${name} must be a non-negative integer amount in bani`);
  }
}

export function formatRON(bani: Bani, opts: { withCurrency?: boolean } = {}): string {
  const sign = bani < 0 ? '-' : '';
  const abs = Math.abs(bani);
  const lei = Math.floor(abs / 100);
  const rest = abs % 100;
  const leiStr = lei.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const s = `${sign}${leiStr},${rest.toString().padStart(2, '0')}`;
  return opts.withCurrency === false ? s : `${s} lei`;
}

/** Commission = base * rateBps / 10000, rounded half up, integer arithmetic only. */
export function commissionFor(baseBani: Bani, rateBps: number): Bani {
  assertBani(baseBani, 'base');
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10000) throw new Error('rateBps out of range');
  return Math.floor((baseBani * rateBps + 5000) / 10000);
}

export function bpsToPercentLabel(bps: number): string {
  const whole = Math.floor(bps / 100);
  const frac = bps % 100;
  return frac === 0 ? `${whole}%` : `${whole},${frac.toString().padStart(2, '0').replace(/0$/, '')}%`;
}
