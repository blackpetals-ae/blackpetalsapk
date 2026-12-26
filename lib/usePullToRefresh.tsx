// Pull a screen down and let go to read the App Studio settings and the shop's
// products, prices and collections again.

import { useState } from 'react';
import { RefreshControl } from 'react-native';
import { useAppConfig } from './appConfigContext';

/**
 * Gives the `refreshControl` of a ScrollView or FlatList.
 * `offset` moves the spinner down on screens that run under the status bar.
 */
export function usePullToRefresh(offset = 0) {
  const { refreshAll } = useAppConfig();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = () => {
    setRefreshing(true);
    refreshAll().finally(() => setRefreshing(false));
  };

  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor="#d60407"
      colors={['#d60407']}
      progressViewOffset={offset}
    />
  );
}
