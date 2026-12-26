// Opens the links that can be set on banners, menu items and cards in the App Studio.

import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';
import type { AppConfig } from './appConfig';
import type { AppControls } from './appControls';
import type { AppLink } from './homeLayout';
import type { ShopifyCollection } from './shopify';

/** Where customers ask for their account to be deleted. Google Play requires it. */
export const DELETE_ACCOUNT_URL = 'https://blackpetals.ae/pages/delete-account';

/** Ways to reach the shop, in the order they are preferred. */
export function supportUrls({ whatsapp, phone, email }: AppControls['support']) {
  return {
    whatsapp: whatsapp && `https://wa.me/${whatsapp}`,
    phone: phone && `tel:${phone}`,
    email: email && `mailto:${email}`,
  };
}

export const openUrl = (url: string) => {
  Linking.openURL(url).catch(err => console.warn('[link] could not open:', String(err)));
};

/** Plays over the app, so closing it brings the customer back to the same place. */
export const openVideo = (url: string) => {
  WebBrowser.openBrowserAsync(url).catch(() => openUrl(url));
};

/** A collection's name for a page header, from the Studio, else Shopify, else its handle. */
export const titleOf = (config: AppConfig, collections: ShopifyCollection[]) => (handle: string) =>
  config.collections.nameOverrides[handle] ??
  collections.find(c => c.handle === handle)?.name ??
  // "new-year-collection" -> "New Year Collection"
  handle.replace(/-/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());

export function openLink(link: AppLink, support: AppControls['support'], titleOf: (handle: string) => string) {
  switch (link.type) {
    case 'collection':
      router.push({ pathname: '/category', params: { handle: link.value, name: titleOf(link.value) } });
      break;
    case 'screen':
      router.push(link.value as any);
      break;
    case 'page':
      router.push({ pathname: '/page', params: { id: link.value } });
      break;
    case 'url':
      openUrl(link.value);
      break;
    case 'support': {
      const { whatsapp, phone, email } = supportUrls(support);
      const url = whatsapp || phone || email;
      if (url) openUrl(url);
      break;
    }
  }
}
