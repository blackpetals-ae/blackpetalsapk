// Shopify "new customer accounts" (passwordless) login via the Customer Account API.
// OAuth 2.0 authorization-code flow with PKCE, opened in the system browser.
// Shopify emails a one-time code to the customer, so the app never handles passwords.

import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as Crypto from 'expo-crypto';

const SHOP_ID = '59208761402';
const AUTH_BASE = `https://shopify.com/authentication/${SHOP_ID}`;
export const CA_ENDPOINT = `https://shopify.com/${SHOP_ID}/account/customer/api/2025-07/graphql`;
export const CLIENT_ID = process.env.EXPO_PUBLIC_SHOPIFY_CUSTOMER_CLIENT_ID ?? '';
// Shopify only accepts https callbacks. That page bounces the browser back into the app
// via the bloomify:// deep link, which is what the auth session waits for.
export const REDIRECT_URI = 'https://blackpetals-auth.expo.app/callback';
const APP_RETURN_URI = 'bloomify://auth/callback';

export type Tokens = { accessToken: string; refreshToken: string; idToken: string; expiresAt: number };

const b64url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function randomString(bytes = 32) {
  const r = await Crypto.getRandomBytesAsync(bytes);
  let s = '';
  r.forEach(b => (s += String.fromCharCode(b)));
  // btoa exists in Hermes
  return b64url(btoa(s));
}

async function tokenRequest(params: Record<string, string>): Promise<Tokens> {
  const res = await fetch(`${AUTH_BASE}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...params }).toString(),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error(j.error_description || j.error || 'Login failed');
  return {
    accessToken: j.access_token,
    refreshToken: j.refresh_token ?? '',
    idToken: j.id_token ?? '',
    expiresAt: Date.now() + (j.expires_in ?? 3600) * 1000 - 60_000,
  };
}

export async function loginWithShopify(): Promise<Tokens> {
  if (!CLIENT_ID) throw new Error('Login is not configured yet (missing customer client ID).');
  const verifier = await randomString(48);
  const state = await randomString(16);
  const nonce = await randomString(16);
  const challenge = b64url(
    await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
      encoding: Crypto.CryptoEncoding.BASE64,
    }),
  );
  const url =
    `${AUTH_BASE}/oauth/authorize?` +
    new URLSearchParams({
      client_id: CLIENT_ID,
      response_type: 'code',
      redirect_uri: REDIRECT_URI,
      scope: 'openid email customer-account-api:full',
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString();

  const result = await WebBrowser.openAuthSessionAsync(url, APP_RETURN_URI);
  if (result.type !== 'success') throw new Error('cancelled');
  const q = Linking.parse(result.url).queryParams ?? {};
  if (q.error) throw new Error(String(q.error_description || q.error));
  if (q.state !== state) throw new Error('Login was interrupted. Please try again.');
  return tokenRequest({
    grant_type: 'authorization_code',
    redirect_uri: REDIRECT_URI,
    code: String(q.code),
    code_verifier: verifier,
  });
}

export function refreshTokens(refreshToken: string) {
  return tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken });
}

export async function logoutFromShopify(idToken: string) {
  if (!idToken) return;
  try {
    await WebBrowser.openAuthSessionAsync(
      `${AUTH_BASE}/logout?` +
        new URLSearchParams({ id_token_hint: idToken, post_logout_redirect_uri: REDIRECT_URI }).toString(),
      APP_RETURN_URI,
    );
  } catch {}
}

export async function customerQuery<T>(token: string, query: string, variables: Record<string, any> = {}): Promise<T> {
  const res = await fetch(CA_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: token },
    body: JSON.stringify({ query, variables }),
  });
  if (res.status === 401) throw new Error('Session expired');
  const j = await res.json();
  if (j.errors) throw new Error(j.errors[0]?.message ?? 'Account request failed');
  return j.data as T;
}
