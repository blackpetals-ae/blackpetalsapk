// Shopify customer accounts, addresses, orders and cart/checkout (Storefront API).

import { shopifyFetch, thumb } from './shopify';
import { customerQuery } from './customerAuth';
import type { CartItem } from './cart';
import { deleteReviewAddress, isReviewToken, reviewCustomer, reviewOrders, saveReviewAddress } from './reviewAccount';
import { PICKUP_SHOPS, emirateCode, normalizePhone, type DeliveryType } from './delivery';

// ---- Types -----------------------------------------------------------------

export type Address = {
  id?: string;
  firstName: string;
  lastName: string;
  phone: string;
  address1: string;
  address2?: string;
  city: string;
  province?: string; // emirate name or Shopify code
  zip?: string;
  country: string; // e.g. "United Arab Emirates"
};

export type Customer = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  defaultAddressId: string | null;
  addresses: Address[];
};

export type OrderSummary = {
  id: string;
  name: string; // "#1001"
  processedAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  statusUrl: string;
  total: number;
  currency: string;
  attributes: Record<string, string>;
  shippingAddress: string;
  items: { title: string; quantity: number; image: string }[];
  tracking: { company: string; number: string; url: string }[];
};

const ADDRESS_FIELDS = `id firstName lastName phone address1 address2 city province zip country`;

function mapAddress(n: any): Address {
  return {
    id: n.id,
    firstName: n.firstName ?? '',
    lastName: n.lastName ?? '',
    phone: n.phone ?? '',
    address1: n.address1 ?? '',
    address2: n.address2 ?? '',
    city: n.city ?? '',
    province: n.province ?? '',
    zip: n.zip ?? '',
    country: n.country ?? 'United Arab Emirates',
  };
}

function throwUserErrors(errors: any[] | undefined) {
  if (errors && errors.length) throw new Error(errors[0].message ?? 'Something went wrong');
}

// ---- Customer (Customer Account API, passwordless login) ---------------------

const CA_ADDRESS = `id firstName lastName phoneNumber address1 address2 city zoneCode territoryCode zip`;

function mapCaAddress(n: any): Address {
  return {
    id: n.id,
    firstName: n.firstName ?? '',
    lastName: n.lastName ?? '',
    phone: n.phoneNumber ?? '',
    address1: n.address1 ?? '',
    address2: n.address2 ?? '',
    city: n.city ?? '',
    province: n.zoneCode ?? '',
    zip: n.zip ?? '',
    country: 'United Arab Emirates',
  };
}

export async function getCustomer(token: string): Promise<Customer | null> {
  if (isReviewToken(token)) return reviewCustomer();
  const data = await customerQuery<any>(
    token,
    `query {
      customer {
        id firstName lastName
        emailAddress { emailAddress }
        phoneNumber { phoneNumber }
        defaultAddress { id }
        addresses(first: 20) { nodes { ${CA_ADDRESS} } }
      }
    }`,
  );
  const c = data.customer;
  if (!c) return null;
  return {
    id: c.id,
    firstName: c.firstName ?? '',
    lastName: c.lastName ?? '',
    email: c.emailAddress?.emailAddress ?? '',
    phone: c.phoneNumber?.phoneNumber ?? '',
    defaultAddressId: c.defaultAddress?.id ?? null,
    addresses: (c.addresses?.nodes ?? []).map(mapCaAddress),
  };
}

// ---- Addresses (stored on the Shopify customer, so they sync across devices) --

function caAddressInput(a: Address) {
  return {
    firstName: a.firstName,
    lastName: a.lastName,
    phoneNumber: normalizePhone(a.phone) ?? undefined,
    address1: a.address1,
    address2: a.address2 || undefined,
    city: a.city,
    zoneCode: emirateCode(a.province),
    zip: a.zip || undefined,
    territoryCode: 'AE',
  };
}

function throwCaErrors(errors: any[] | undefined) {
  if (errors && errors.length) throw new Error(errors[0].message ?? 'Something went wrong');
}

export async function saveAddress(token: string, a: Address, makeDefault = true): Promise<string> {
  if (isReviewToken(token)) return saveReviewAddress(a, makeDefault);
  if (a.id) {
    const d = await customerQuery<any>(
      token,
      `mutation($id: ID!, $address: CustomerAddressInput!, $def: Boolean) {
        customerAddressUpdate(addressId: $id, address: $address, defaultAddress: $def) {
          customerAddress { id }
          userErrors { message }
        }
      }`,
      { id: a.id, address: caAddressInput(a), def: makeDefault },
    );
    throwCaErrors(d.customerAddressUpdate.userErrors);
    return a.id;
  }
  const d = await customerQuery<any>(
    token,
    `mutation($address: CustomerAddressInput!, $def: Boolean) {
      customerAddressCreate(address: $address, defaultAddress: $def) {
        customerAddress { id }
        userErrors { message }
      }
    }`,
    { address: caAddressInput(a), def: makeDefault },
  );
  throwCaErrors(d.customerAddressCreate.userErrors);
  return d.customerAddressCreate.customerAddress.id as string;
}

export async function deleteAddress(token: string, id: string) {
  if (isReviewToken(token)) return deleteReviewAddress(id);
  const d = await customerQuery<any>(
    token,
    `mutation($id: ID!) {
      customerAddressDelete(addressId: $id) { deletedAddressId userErrors { message } }
    }`,
    { id },
  );
  throwCaErrors(d.customerAddressDelete.userErrors);
}

// ---- Orders ----------------------------------------------------------------

// The website and the app put the delivery details on each line; app versions up to
// 1.1.0 put them on the order. Read both, so every order shows its delivery details.
function orderAttributes(o: any): Record<string, string> {
  const out: Record<string, string> = {};
  const lines: any[] = o.lineItems?.nodes ?? [];
  for (const a of [...(o.customAttributes ?? []), ...lines.flatMap(l => l.customAttributes ?? [])]) {
    if (a.value && !out[a.key]) out[a.key] = a.value;
  }
  return out;
}

export async function getOrders(token: string): Promise<OrderSummary[]> {
  if (isReviewToken(token)) return reviewOrders();
  const data = await customerQuery<any>(
    token,
    `query {
      customer {
        orders(first: 50, sortKey: PROCESSED_AT, reverse: true) {
          nodes {
            id name processedAt financialStatus statusPageUrl
            totalPrice { amount currencyCode }
            customAttributes { key value }
            shippingAddress { address1 city }
            lineItems(first: 10) { nodes { title quantity image { url } customAttributes { key value } } }
            fulfillments(first: 5) { nodes { status trackingInformation { company number url } } }
          }
        }
      }
    }`,
  );
  const nodes = data.customer?.orders?.nodes ?? [];
  return nodes.map((o: any): OrderSummary => {
    const fulfillments: any[] = o.fulfillments?.nodes ?? [];
    const fulfillmentStatus = fulfillments.length
      ? fulfillments.every(f => f.status === 'SUCCESS') ? 'FULFILLED' : 'IN_PROGRESS'
      : 'UNFULFILLED';
    return {
      id: o.id,
      name: o.name,
      processedAt: o.processedAt,
      financialStatus: o.financialStatus ?? '',
      fulfillmentStatus,
      statusUrl: o.statusPageUrl ?? '',
      total: parseFloat(o.totalPrice.amount),
      currency: o.totalPrice.currencyCode,
      attributes: orderAttributes(o),
      shippingAddress: [o.shippingAddress?.address1, o.shippingAddress?.city].filter(Boolean).join(', '),
      items: (o.lineItems?.nodes ?? []).map((n: any) => ({
        title: n.title,
        quantity: n.quantity,
        image: n.image?.url ? thumb(n.image.url, 200) : '',
      })),
      tracking: fulfillments.flatMap(f =>
        (f.trackingInformation ?? []).map((t: any) => ({
          company: t.company ?? '',
          number: t.number ?? '',
          url: t.url ?? '',
        })),
      ),
    };
  });
}

// ---- Cart / checkout --------------------------------------------------------

/** The parts of a cart item that Shopify needs. */
export type OrderItem = Pick<CartItem, 'variantId' | 'name' | 'quantity' | 'message' | 'addOns'>;

export type CheckoutInput = {
  items: OrderItem[];
  discountCodes?: string[];
  customerEmail?: string;
  /** Where to deliver. Leave out for pickup. */
  address?: Address;
  deliveryType?: DeliveryType;
  /** One of PICKUP_SHOPS, by name. */
  pickupLocation?: string;
  deliveryDate?: string;
  deliveryTime?: string;
  recipientName?: string;
  recipientPhone?: string;
};

export type ShopifyCart = {
  checkoutUrl: string;
  subtotal: number;
  total: number;
  currency: string;
  codes: { code: string; applicable: boolean }[];
  /** Everything Shopify takes off: automatic discounts and codes. */
  discount: number;
  /** Names of those discounts, for the customer. */
  discountNames: string[];
  /** Cheapest delivery to the address. Null when Shopify offered none (or no address was given). */
  deliveryFee: number | null;
};

/** Until Shopify answers, or when it can't. */
export const NO_DISCOUNT: Pick<ShopifyCart, 'discount' | 'discountNames'> = { discount: 0, discountNames: [] };

type Attribute = { key: string; value: string };

function attributeList(entries: [string, string | undefined][]): Attribute[] {
  return entries.flatMap(([key, value]) => (value ? [{ key, value }] : []));
}

// Every line carries the delivery details under the website's own names, because that
// is where the shop team looks for them. Balloon add-ons become their own real line
// items (so stock and price are Shopify's).
function buildLines(input: CheckoutInput) {
  const delivery = attributeList([
    ['Delivery Type', input.deliveryType],
    ['Pickup Location', input.pickupLocation],
    ['Delivery Date', input.deliveryDate],
    ['Delivery Time', input.deliveryTime],
  ]);
  const lines: { merchandiseId: string; quantity: number; attributes: Attribute[] }[] = [];
  const addonQty = new Map<string, number>();
  for (const item of input.items) {
    if (!item.variantId) throw new Error(`"${item.name}" can't be ordered right now.`);
    lines.push({
      merchandiseId: item.variantId,
      quantity: item.quantity,
      attributes: [...delivery, ...attributeList([['Message Card', item.message]])],
    });
    for (const a of item.addOns) {
      addonQty.set(a.variantId, (addonQty.get(a.variantId) ?? 0) + item.quantity);
    }
  }
  for (const [merchandiseId, quantity] of addonQty) lines.push({ merchandiseId, quantity, attributes: delivery });
  return lines;
}

// The store also has a free shipping rate called "*Store Pickup*", so the name has to be
// checked as well as the method.
function cheapestDelivery(cart: any): number | null {
  const costs = (cart.deliveryGroups?.edges ?? [])
    .flatMap((g: any) => g.node.deliveryOptions)
    .filter((o: any) => ['SHIPPING', 'LOCAL'].includes(o.deliveryMethodType) && !/pick\s*-?up/i.test(o.title ?? ''))
    .map((o: any) => parseFloat(o.estimatedCost.amount));
  return costs.length ? Math.min(...costs) : null;
}

const DISCOUNT_FIELDS = `
  discountAllocations {
    ... on CartAutomaticDiscountAllocation { title }
    ... on CartCustomDiscountAllocation { title }
    ... on CartCodeDiscountAllocation { code }
  }
`;

export async function createShopifyCart(input: CheckoutInput): Promise<ShopifyCart> {
  const a = input.address;
  const attributes = attributeList([
    ['Recipient Name', input.recipientName],
    ['Recipient Phone', input.recipientPhone],
    ['Delivery Address', a && [a.address1, a.address2, a.city].filter(Boolean).join(', ')],
  ]);

  const buyerIdentity: any = { countryCode: 'AE' };
  if (input.customerEmail) buyerIdentity.email = input.customerEmail;
  if (input.deliveryType === 'Pickup') {
    const shop = PICKUP_SHOPS.find(s => s.name === input.pickupLocation);
    buyerIdentity.preferences = {
      delivery: { deliveryMethod: ['PICK_UP'], pickupHandle: shop ? [shop.locationId] : undefined },
    };
  }

  const delivery = a && {
    addresses: [
      {
        selected: true,
        address: {
          deliveryAddress: {
            firstName: a.firstName || undefined,
            lastName: a.lastName || undefined,
            phone: normalizePhone(a.phone) ?? undefined,
            address1: a.address1 || undefined,
            address2: a.address2 || undefined,
            city: a.city,
            provinceCode: emirateCode(a.province),
            zip: a.zip || undefined,
            countryCode: 'AE',
          },
        },
      },
    ],
  };

  const data = await shopifyFetch<any>(
    `mutation($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          checkoutUrl
          cost { subtotalAmount { amount } totalAmount { amount currencyCode } }
          discountCodes { code applicable }
          ${DISCOUNT_FIELDS}
          lines(first: 250) { nodes { cost { subtotalAmount { amount } } ${DISCOUNT_FIELDS} } }
          deliveryGroups(first: 3) {
            edges { node { deliveryOptions { title deliveryMethodType estimatedCost { amount } } } }
          }
        }
        userErrors { message }
      }
    }`,
    {
      input: {
        lines: buildLines(input),
        attributes,
        discountCodes: input.discountCodes?.length ? input.discountCodes : undefined,
        buyerIdentity,
        delivery,
      },
    },
  );
  throwUserErrors(data.cartCreate.userErrors);
  const c = data.cartCreate.cart;
  const total = parseFloat(c.cost.totalAmount.amount);
  const beforeDiscounts = c.lines.nodes.reduce((sum: number, l: any) => sum + parseFloat(l.cost.subtotalAmount.amount), 0);
  const discounts = [c, ...c.lines.nodes].flatMap((x: any) => x.discountAllocations);
  return {
    checkoutUrl: c.checkoutUrl,
    subtotal: parseFloat(c.cost.subtotalAmount.amount),
    total,
    currency: c.cost.totalAmount.currencyCode,
    codes: c.discountCodes ?? [],
    discount: Math.max(0, Math.round((beforeDiscounts - total) * 100) / 100),
    discountNames: [...new Set<string>(discounts.map((d: any) => d.title ?? d.code).filter(Boolean))],
    deliveryFee: cheapestDelivery(c),
  };
}

/**
 * What delivery costs for these items, asked from Shopify so the app follows the store's
 * own rates. Null when it can't be told. Uses Dubai unless another emirate is given.
 */
export async function getDeliveryFee(
  items: OrderItem[],
  discountCodes: string[] = [],
  emirate = 'Dubai',
): Promise<number | null> {
  if (!items.length) return null;
  try {
    const address: Address = {
      firstName: '',
      lastName: '',
      phone: '',
      address1: '',
      city: emirate,
      province: emirate,
      country: 'United Arab Emirates',
    };
    return (await createShopifyCart({ items, discountCodes, address })).deliveryFee;
  } catch (e) {
    console.warn('[shopify] delivery fee failed:', String(e));
    return null;
  }
}
