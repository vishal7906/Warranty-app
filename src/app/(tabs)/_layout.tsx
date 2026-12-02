import { Tabs } from 'expo-router/js-tabs';

import { AddPurchaseSheet } from '@/components/add-purchase-sheet';
import { TabBar } from '@/components/tab-bar';
import { usePalette } from '@/design';
import { useSyncTimeZone } from '@/features/profile/queries';
import { useAddPurchase } from '@/store/add-purchase';

export default function TabsLayout() {
  // Mounted only while signed in, which is exactly when the profile exists.
  useSyncTimeZone();
  const p = usePalette();
  const addVisible = useAddPurchase((s) => s.visible);
  const hideAdd = useAddPurchase((s) => s.hide);

  // JavaScript tabs with the app's own bar, so it looks the same on iOS and
  // Android. Tabs are peers: no slide between them.
  return (
    <>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: p.bg } }}>
        <Tabs.Screen name="(index)" options={{ title: 'Warranties' }} />
        <Tabs.Screen name="(purchases)" options={{ title: 'Purchases' }} />
        <Tabs.Screen name="(settings)" options={{ title: 'Settings' }} />
      </Tabs>
      <AddPurchaseSheet visible={addVisible} onClose={hideAdd} />
    </>
  );
}
