// Opens the links that can be set on banners, menu items and cards in the App Studio.

import { router } from 'expo-router';
import { Linking } from 'react-native';
import type { AppControls } from './appControls';
import type { AppLink } from './homeLayout';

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

export function openLink(link: AppLink, support: AppControls['support'], titleOf: (handle: string) => string) {
  switch (link.type) {
    case 'collection':
      router.push({ pathname: '/category', params: { handle: link.value, name: titleOf(link.value) } });
      break;
    case 'screen':
      router.push(link.value as any);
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
