import { Redirect } from 'expo-router';

// Shopify's passwordless login creates the account automatically on first sign-in.
export default function SignUpScreen() {
  return <Redirect href="/signin" />;
}
