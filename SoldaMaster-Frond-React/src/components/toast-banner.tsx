import { Check, AlertTriangle } from 'lucide-react-native';
import { Text, View } from 'react-native';

export interface ToastState {
  title: string;
  message: string;
  variant?: 'success' | 'warning' | 'error';
}

export function ToastBanner({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;

  const isWarn = toast.variant === 'warning';
  const isError = toast.variant === 'error';
  const boxClass = isError
    ? 'bg-rose-50 border-rose-200'
    : isWarn
      ? 'bg-amber-50 border-amber-200'
      : 'bg-blue-50 border-blue-100';
  const iconColor = isError ? '#DC2626' : isWarn ? '#D97706' : '#2563EB';

  return (
    <View className="mx-3.5 mt-2 flex-row items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
      <View className={`h-7 w-7 items-center justify-center rounded-lg border ${boxClass}`}>
        {isWarn || isError ? (
          <AlertTriangle size={14} color={iconColor} />
        ) : (
          <Check size={14} color={iconColor} />
        )}
      </View>
      <View className="min-w-0 flex-1">
        <Text className="text-xs font-semibold text-slate-800" numberOfLines={1}>
          {toast.title}
        </Text>
        <Text className="text-[11px] text-slate-500" numberOfLines={1}>
          {toast.message}
        </Text>
      </View>
    </View>
  );
}
