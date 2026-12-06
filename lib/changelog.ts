// Temporary in-app update log (shown in Profile → Update log). Newest first.
export const APP_VERSION = '1.1.0';

export const CHANGELOG: { version: string; date: string; notes: string[] }[] = [
  {
    version: '1.1.0',
    date: '2026-12-06',
    notes: [
      'Sign in with Shopify passwordless accounts: enter your email and Shopify sends you a one-time code. No password needed.',
      'Profile page rebuilt: your details, saved addresses, orders and update log in one place.',
      'Orders and tracking now read from your Shopify customer account.',
      'Added this update log.',
    ],
  },
  {
    version: '1.0.1',
    date: '2026-12-05',
    notes: [
      'Sign-in screen now scrolls and works with the keyboard open.',
      'Phone numbers on sign up are sent in the +971 format.',
      'Terms and Privacy links open the website pages.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-03',
    notes: [
      'Live products, collections and occasions from Black Petals.',
      'Product gallery with multiple images, full description, balloon add-ons and a personal message.',
      'Checkout with delivery date, saved addresses and Shopify discount codes.',
    ],
  },
];
