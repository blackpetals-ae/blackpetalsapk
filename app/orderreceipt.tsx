import { Redirect } from 'expo-router';

// My Orders has each order's real details. App Studio menus can still link here.
export default function OrderReceiptScreen() {
  return <Redirect href="/myorders" />;
}
