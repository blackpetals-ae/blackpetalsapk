// Shopify customer accounts, addresses, orders and cart/checkout (Storefront API).

import { shopifyFetch, thumb } from './shopify';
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

// ---- Auth ------------------------------------------------------------------

export async function signInCustomer(email: string, password: string) {
  const data = await shopifyFetch<any>(
    `mutation($input: CustomerAccessTokenCreateInput!) {
      customerAccessTokenCreate(input: $input) {
        customerAccessToken { accessToken expiresAt }
        customerUserErrors { code message }
      }
    }`,
    { input: { email: email.trim(), password } },
  );
  const r = data.customerAccessTokenCreate;
  if (!r.customerAccessToken) {
    const code = r.customerUserErrors?.[0]?.code;
    throw new Error(
      code === 'UNIDENTIFIED_CUSTOMER' ? 'Incorrect email or password.' : r.customerUserErrors?.[0]?.message ?? 'Sign in failed',
    );
  }
  return r.customerAccessToken.accessToken as string;
}

export async function signUpCustomer(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  password: string;
}) {
  const data = await shopifyFetch<any>(
    `mutation($input: CustomerCreateInput!) {
      customerCreate(input: $input) {
        customer { id }
        customerUserErrors { code message }
      }
    }`,
    { input: { ...input, email: input.email.trim(), acceptsMarketing: false } },
  );
  throwUserErrors(data.customerCreate.customerUserErrors);
}

export async function recoverPassword(email: string) {
  const data = await shopifyFetch<any>(
    `mutation($email: String!) {
      customerRecover(email: $email) { customerUserErrors { message } }
    }`,
    { email: email.trim() },
  );
  throwUserErrors(data.customerRecover.customerUserErrors);
}

export async function getCustomer(token: string): Promise<Customer | null> {
  const data = await shopifyFetch<any>(
    `query($t: String!) {
      customer(customerAccessToken: $t) {
        id firstName lastName email phone
        defaultAddress { id }
        addresses(first: 20) { edges { node { ${ADDRESS_FIELDS} } } }
      }
    }`,
    { t: token },
  );
  const c = data.customer;
  if (!c) return null;
  return {
    id: c.id,
    firstName: c.firstName ?? '',
    lastName: c.lastName ?? '',
    email: c.email ?? '',
    phone: c.phone ?? '',
    defaultAddressId: c.defaultAddress?.id ?? null,
    addresses: c.addresses.edges.map((e: any) => mapAddress(e.node)),
  };
}

// ---- Addresses (stored on the Shopify customer, so they sync across devices) --

function addressInput(a: Address) {
  return {
    firstName: a.firstName,
    lastName: a.lastName,
    phone: a.phone,
    address1: a.address1,
    address2: a.address2 || undefined,
    city: a.city,
    province: a.province || undefined,
    zip: a.zip || undefined,
    country: a.country,
  };
}

export async function saveAddress(token: string, a: Address, makeDefault = true): Promise<string> {
  let id = a.id;
  if (id) {
    const d = await shopifyFetch<any>(
      `mutation($t: String!, $id: ID!, $a: MailingAddressInput!) {
        customerAddressUpdate(customerAccessToken: $t, id: $id, address: $a) {
          customerAddress { id }
          customerUserErrors { message }
        }
      }`,
      { t: token, id, a: addressInput(a) },
    );
    throwUserErrors(d.customerAddressUpdate.customerUserErrors);
  } else {
    const d = await shopifyFetch<any>(
      `mutation($t: String!, $a: MailingAddressInput!) {
        customerAddressCreate(customerAccessToken: $t, address: $a) {
          customerAddress { id }
          customerUserErrors { message }
        }
      }`,
      { t: token, a: addressInput(a) },
    );
    throwUserErrors(d.customerAddressCreate.customerUserErrors);
    id = d.customerAddressCreate.customerAddress.id;
  }
  if (makeDefault && id) {
    await shopifyFetch<any>(
      `mutation($t: String!, $id: ID!) {
        customerDefaultAddressUpdate(customerAccessToken: $t, addressId: $id) {
          customerUserErrors { message }
        }
      }`,
      { t: token, id },
    );
  }
  return id as string;
}

export async function deleteAddress(token: string, id: string) {
  const d = await shopifyFetch<any>(
    `mutation($t: String!, $id: ID!) {
      customerAddressDelete(customerAccessToken: $t, id: $id) { userErrors { message } }
    }`,
    { t: token, id },
  );
  throwUserErrors(d.customerAddressDelete.userErrors);
}

// ---- Orders ----------------------------------------------------------------

export async function getOrders(token: string): Promise<OrderSummary[]> {
  const data = await shopifyFetch<any>(
    `query($t: String!) {
      customer(customerAccessToken: $t) {
        orders(first: 50, sortKey: PROCESSED_AT, reverse: true) {
          edges { node {
            id name processedAt financialStatus fulfillmentStatus statusUrl
            totalPrice { amount currencyCode }
            customAttributes { key value }
            shippingAddress { address1 city }
            lineItems(first: 10) { edges { node { title quantity variant { image { url } } } } }
            successfulFulfillments { trackingCompany trackingInfo { number url } }
          } }
        }
      }
    }`,
    { t: token },
  );
  const edges = data.customer?.orders?.edges ?? [];
  return edges.map(({ node: o }: any): OrderSummary => ({
    id: o.id,
    name: o.name,
    processedAt: o.processedAt,
    financialStatus: o.financialStatus ?? '',
    fulfillmentStatus: o.fulfillmentStatus ?? '',
    statusUrl: o.statusUrl,
    total: parseFloat(o.totalPrice.amount),
    currency: o.totalPrice.currencyCode,
    attributes: Object.fromEntries((o.customAttributes ?? []).map((a: any) => [a.key, a.value])),
    shippingAddress: [o.shippingAddress?.address1, o.shippingAddress?.city].filter(Boolean).join(', '),
    items: o.lineItems.edges.map((e: any) => ({
      title: e.node.title,
      quantity: e.node.quantity,
      image: e.node.variant?.image?.url ? thumb(e.node.variant.image.url, 200) : '',
    })),
    tracking: (o.successfulFulfillments ?? []).flatMap((f: any) =>
      (f.trackingInfo ?? []).map((t: any) => ({
        company: f.trackingCompany ?? '',
        number: t.number ?? '',
        url: t.url ?? '',
      })),
    ),
  }));
}

// ---- Cart / checkout --------------------------------------------------------

export type CheckoutInput = {
  items: CartItem[];
  discountCodes?: string[];
  customerToken?: string;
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
  if (input.customerToken) buyerIdentity.customerAccessToken = input.customerToken;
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
