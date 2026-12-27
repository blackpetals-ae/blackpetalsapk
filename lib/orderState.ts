import type { OrderSummary } from './account';

/** Where an order is, from its payment and fulfilment status in Shopify. */
export function orderState(o: OrderSummary): { key: 'active' | 'completed' | 'cancelled'; label: string; bg: string; fg: string } {
  const f = o.fulfillmentStatus;
  if (o.financialStatus === 'REFUNDED' || o.financialStatus === 'VOIDED')
    return { key: 'cancelled', label: 'Cancelled', bg: '#FEF2F2', fg: '#DC2626' };
  if (f === 'FULFILLED') return { key: 'completed', label: 'Delivered', bg: '#F0FDF4', fg: '#16A34A' };
  if (f === 'PARTIALLY_FULFILLED' || f === 'IN_PROGRESS' || f === 'SCHEDULED')
    return { key: 'active', label: 'On its way', bg: '#FFF7ED', fg: '#EA580C' };
  return { key: 'active', label: 'Preparing', bg: '#EFF6FF', fg: '#2563EB' };
}
