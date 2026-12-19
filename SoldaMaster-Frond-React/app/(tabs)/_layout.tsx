import { type Href, Tabs, useRouter } from 'expo-router';
import { CreditCard, Package, QrCode, ShoppingCart } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePrecargarCatalogos } from '@/hooks/useCatalogos';
import { useCartStore } from '@/store/useCartStore';

const TAB_CONFIG = [
  { name: 'index', label: 'Recepción', Icon: QrCode },
  { name: 'ventas', label: 'Venta', Icon: ShoppingCart },
  { name: 'cuotas', label: 'Cuotas', Icon: CreditCard },
  { name: 'inventario', label: 'Stock', Icon: Package },
] as const;

export default function TabLayout() {
  usePrecargarCatalogos(true);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const cartCount = useCartStore((state) => state.items.length);

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state }) => (
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 6) }}
          className="border-t border-slate-200 bg-white pt-1.5"
        >
          <View className="h-12 flex-row items-center justify-around px-1">
            {TAB_CONFIG.map(({ name, label, Icon }) => {
              const routeIndex = state.routes.findIndex((r) => r.name === name);
              if (routeIndex === -1) return null;
              const isFocused = state.index === routeIndex;
              const color = isFocused ? '#2563EB' : '#94A3B8';

              return (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={() => {
                    if (!isFocused) {
                      router.navigate((name === 'index' ? '/' : `/${name}`) as Href);
                    }
                  }}
                  className="flex-1 items-center justify-center py-1 active:opacity-75"
                >
                  <View className="relative">
                    <Icon size={20} color={color} strokeWidth={isFocused ? 2.2 : 1.8} />
                    {name === 'ventas' && cartCount > 0 && (
                      <View className="absolute -right-2.5 -top-1 min-w-[15px] items-center justify-center rounded-full bg-blue-600 px-1">
                        <Text className="text-[9px] font-bold text-white">
                          {cartCount}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    className={`mt-0.5 text-[10px] ${
                      isFocused ? 'font-semibold text-blue-600' : 'font-medium text-slate-400'
                    }`}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="ventas" />
      <Tabs.Screen name="cuotas" />
      <Tabs.Screen name="inventario" />
      <Tabs.Screen name="compras" options={{ href: null }} />
      <Tabs.Screen name="mas" options={{ href: null }} />
    </Tabs>
  );
}
