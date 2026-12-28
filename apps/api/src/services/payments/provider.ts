import { randomBytes } from 'node:crypto';
import type { PaymentMethod } from '@albatros/shared';

/**
 * Payment provider abstraction. Production integrations (Stripe, NETOPIA, Apple Pay / Google Pay via the PSP)
 * implement this interface; the demo uses SimulatedPaymentProvider which never touches real money.
 */
export interface PaymentIntent { providerRef: string; clientSecret?: string; status: 'PENDING' | 'PAID' | 'FAILED' }
export interface PaymentProvider {
  readonly name: string;
  createIntent(input: { orderId: string; amountBani: number; method: PaymentMethod; currency: string }): Promise<PaymentIntent>;
  /** Called from the provider webhook (or, in the demo, from an explicit simulate call). */
  confirm(providerRef: string, outcome: 'SUCCESS' | 'FAIL'): Promise<{ status: 'PAID' | 'FAILED'; failureReason?: string }>;
  refund(providerRef: string, amountBani: number): Promise<{ providerRef: string }>;
}

export class SimulatedPaymentProvider implements PaymentProvider {
  readonly name = 'simulated';
  async createIntent(): Promise<PaymentIntent> {
    return { providerRef: `sim_${randomBytes(8).toString('hex')}`, status: 'PENDING' };
  }
  async confirm(_ref: string, outcome: 'SUCCESS' | 'FAIL') {
    return outcome === 'SUCCESS'
      ? { status: 'PAID' as const }
      : { status: 'FAILED' as const, failureReason: 'Plata a fost refuzată (simulare demo).' };
  }
  async refund(): Promise<{ providerRef: string }> {
    return { providerRef: `simref_${randomBytes(6).toString('hex')}` };
  }
}

export const paymentProvider: PaymentProvider = new SimulatedPaymentProvider();
