import { LogOut } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { useAuthStore } from '@/store/useAuthStore';

interface ScreenHeaderProps {
  title: string;
  subtitle: string;
  rightBadge?: React.ReactNode;
}

export function ScreenHeader({ title, subtitle, rightBadge }: ScreenHeaderProps) {
  const clearSession = useAuthStore((state) => state.clearSession);

  return (
    <View className="flex-row items-start justify-between gap-2">
      <View className="min-w-0 flex-1">
        <Text className="text-base font-bold tracking-tight text-slate-900">{title}</Text>
        <Text className="text-xs text-slate-500">{subtitle}</Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        {rightBadge}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión"
          onPress={clearSession}
          className="h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white active:opacity-70"
        >
          <LogOut size={13} color="#64748B" />
        </Pressable>
      </View>
    </View>
  );
}
