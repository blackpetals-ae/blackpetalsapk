// Fails when a setting the app needs is missing. Prints names only, never values.
const needed = [
  'EXPO_PUBLIC_SHOPIFY_DOMAIN',
  'EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN',
  'EXPO_PUBLIC_SHOPIFY_CUSTOMER_CLIENT_ID',
];
const missing = needed.filter(name => !process.env[name]);
if (missing.length) {
  console.error(`Missing in this Expo environment: ${missing.join(', ')}`);
  process.exit(1);
}
console.log('All settings are there.');
