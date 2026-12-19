import { Text, View } from 'react-native';

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';

const TONE_BG: Record<Tone, string> = {
  neutral: 'bg-slate-100',
  success: 'bg-success-soft',
  warning: 'bg-warning-soft',
  danger: 'bg-danger-soft',
  info: 'bg-info-soft',
  brand: 'bg-brand-soft',
};

const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-slate-600',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  info: 'text-info',
  brand: 'text-brand-dark',
};

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: Tone;
}) {
  return (
    <View className={`self-start rounded-full px-2.5 py-1 ${TONE_BG[tone]}`}>
      <Text className={`text-xs font-semibold ${TONE_TEXT[tone]}`} selectable>
        {label}
      </Text>
    </View>
  );
}
