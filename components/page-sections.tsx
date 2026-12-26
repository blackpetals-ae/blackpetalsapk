// Draws a page edited in the App Studio: its sections in order, with the parts the
// screen draws itself (price, cart items…) in between.

import React, { Fragment, useEffect, useState } from 'react';
import { useAppConfig } from '../lib/appConfigContext';
import type { AppLink } from '../lib/homeLayout';
import { openLink, titleOf } from '../lib/links';
import type { PageSection } from '../lib/pages';
import { getCollections, type ShopifyCollection } from '../lib/shopify';
import { HomeSections } from './home/HomeSections';

type Props = {
  sections: PageSection[];
  /** What to draw for each built-in part. */
  parts?: Record<string, React.ReactNode>;
  /** Space the screen leaves on each side of its content. */
  gutter?: number;
};

export function PageSections({ sections, parts = {}, gutter }: Props) {
  const { config, refreshCount } = useAppConfig();
  const [collections, setCollections] = useState<ShopifyCollection[]>([]);

  // Pages with only built-in parts have no pictures or links that need these.
  const needsCollections = sections.some(s => s.type !== 'part' && s.enabled);
  useEffect(() => {
    if (!needsCollections) return;
    let mounted = true;
    getCollections()
      .then(all => mounted && setCollections(all))
      .catch(err => console.warn('[shopify] getCollections failed:', String(err)));
    return () => {
      mounted = false;
    };
  }, [needsCollections, refreshCount]);

  const open = (link: AppLink) => openLink(link, config.support, titleOf(config, collections));

  return sections
    .filter(section => section.enabled)
    .map(section =>
      section.type === 'part' ? (
        <Fragment key={section.id}>{parts[section.part]}</Fragment>
      ) : (
        <HomeSections key={section.id} sections={[section]} config={config} collections={collections} onOpen={open} gutter={gutter} />
      ),
    );
}
