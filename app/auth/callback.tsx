import { Redirect } from 'expo-router';

// The login browser returns here; the auth session has already captured the code.
export default function AuthCallback() {
  return <Redirect href="/(tabs)" />;
}
