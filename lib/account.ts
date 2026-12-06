// Shopify customer accounts, addresses, orders and cart/checkout (Storefront API).

import { shopifyFetch, thumb } from './shopify';
import { customerQuery } from './customerAuth';
import type { CartItem } from './cart';

// ---- Types -----------------------------------------------------------------

export type Address = {
  id?: string;
  firstName: string;
  lastName: string;
  phone: string;
  address1: string;
  address2?: string;
  city: string;
  province?: string;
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
    phoneNumber: a.phone || undefined,
    address1: a.address1,
    address2: a.address2 || undefined,
    city: a.city,
    zoneCode: a.province || undefined,
    zip: a.zip || undefined,
    territoryCode: 'AE',
  };
}

function throwCaErrors(errors: any[] | undefined) {
  if (errors && errors.length) throw new Error(errors[0].message ?? 'Something went wrong');
}

export async function saveAddress(token: string, a: Address, makeDefault = true): Promise<string> {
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

export async function getOrders(token: string): Promise<OrderSummary[]> {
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
            lineItems(first: 10) { nodes { title quantity image { url } } }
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
      attributes: Object.fromEntries((o.customAttributes ?? []).map((a: any) => [a.key, a.value])),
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

export type CheckoutInput = {
  items: CartItem[];
  discountCodes?: string[];
  customerEmail?: string;
  address?: Address;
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
  /** Delivery choices Shopify offers for the address (needs an address on the cart). */
  deliveryOptions: { title: string; cost: number }[];
};

// Each product line carries the personal message as a line property; balloon
// add-ons become their own real line items (so stock and price are Shopify's).
function buildLines(items: CartItem[]) {
  const lines: any[] = [];
  const addonQty = new Map<string, number>();
  for (const item of items) {
    if (!item.variantId) throw new Error(`"${item.name}" can't be ordered right now.`);
    lines.push({
      merchandiseId: item.variantId,
      quantity: item.quantity,
      attributes: item.message ? [{ key: 'Message', value: item.message }] : undefined,
    });
    for (const a of item.addOns) {
      addonQty.set(a.variantId, (addonQty.get(a.variantId) ?? 0) + item.quantity);
    }
  }
  for (const [merchandiseId, quantity] of addonQty) lines.push({ merchandiseId, quantity });
  return lines;
}

export async function createShopifyCart(input: CheckoutInput): Promise<ShopifyCart> {
  const attributes: { key: string; value: string }[] = [];
  const add = (key: string, value?: string) => value && attributes.push({ key, value });
  add('Delivery Date', input.deliveryDate);
  add('Delivery Time', input.deliveryTime);
  add('Recipient Name', input.recipientName);
  add('Recipient Phone', input.recipientPhone);
  if (input.address) {
    add('Delivery Address', [input.address.address1, input.address.address2, input.address.city].filter(Boolean).join(', '));
  }

  const buyerIdentity: any = { countryCode: 'AE' };
  if (input.customerEmail) buyerIdentity.email = input.customerEmail;
  if (input.address) {
    const a = input.address;
    buyerIdentity.deliveryAddressPreferences = [
      {
        deliveryAddress: {
          firstName: a.firstName,
          lastName: a.lastName,
          phone: a.phone,
          address1: a.address1,
          address2: a.address2 || undefined,
          city: a.city,
          province: a.province || undefined,
          zip: a.zip || undefined,
          country: 'AE',
        },
      },
    ];
  }

  const data = await shopifyFetch<any>(
    `mutation($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          checkoutUrl
          cost { subtotalAmount { amount } totalAmount { amount currencyCode } }
          discountCodes { code applicable }
          deliveryGroups(first: 3) { edges { node { deliveryOptions { title estimatedCost { amount } } } } }
        }
        userErrors { message }
      }
    }`,
    {
      input: {
        lines: buildLines(input.items),
        attributes,
        discountCodes: input.discountCodes?.length ? input.discountCodes : undefined,
        buyerIdentity,
      },
    },
  );
  throwUserErrors(data.cartCreate.userErrors);
  const c = data.cartCreate.cart;
  return {
    checkoutUrl: c.checkoutUrl,
    subtotal: parseFloat(c.cost.subtotalAmount.amount),
    total: parseFloat(c.cost.totalAmount.amount),
    currency: c.cost.totalAmount.currencyCode,
    codes: c.discountCodes ?? [],
    deliveryOptions: (c.deliveryGroups?.edges ?? []).flatMap((g: any) =>
      g.node.deliveryOptions.map((o: any) => ({ title: o.title, cost: parseFloat(o.estimatedCost.amount) })),
    ),
  };
}
