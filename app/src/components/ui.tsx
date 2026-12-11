import { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../lib/i18n';
import { addDays, fmtDay, today } from '../lib/dates';
import type { Status } from '../lib/types';

/* Design: a calm clinic app. Deep "clinic blue" header bands, white rounded cards
   on a soft page, mint for confirmed, amber for waiting. One sans-serif, bold numbers. */
export const C = {
  page: '#f3f6fb', bg: '#ffffff', ink: '#0b1b2b', muted: '#5f6f7e', line: '#e3e9f0', soft: '#eef3f9',
  pri: '#1446c8', pri2: '#2f6bff', priSoft: '#e7eeff', priInk: '#0e2f8a',
  ok: '#0f8a5f', okSoft: '#dff6ec', wait: '#a35d00', waitSoft: '#fff1d9', danger: '#c0262d', dangerSoft: '#fdecec',
};

const shadow: ViewStyle = Platform.select({
  web: { boxShadow: '0 1px 2px rgba(11,27,43,.06), 0 6px 18px rgba(11,27,43,.06)' } as ViewStyle,
  default: { shadowColor: '#0b1b2b', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
})!;

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const Icon = ({ name, size = 20, color = C.ink }: { name: IconName; size?: number; color?: string }) =>
  <Ionicons name={name} size={size} color={color} />;

/** Blue gradient band at the top of a screen. */
export function Hero({ title, subtitle, children, compact }: { title: string; subtitle?: string; children?: ReactNode; compact?: boolean }) {
  return (
    <LinearGradient colors={[C.pri, C.pri2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ paddingHorizontal: 20, paddingTop: compact ? 14 : 20, paddingBottom: children ? 20 : 36 }}>
      {!!subtitle && <Text style={{ color: '#cfdcff', fontSize: 15, marginBottom: 4 }}>{subtitle}</Text>}
      <Text style={{ color: '#fff', fontSize: compact ? 24 : 28, fontWeight: '800', letterSpacing: -0.5 }}>{title}</Text>
      {children && <View style={{ marginTop: 16 }}>{children}</View>}
    </LinearGradient>
  );
}

export function Screen({ children, scroll = true, refresh }: { children: ReactNode; scroll?: boolean; refresh?: ReactNode }) {
  if (!scroll) return <View style={[s.flex]}>{children}</View>;
  return (
    <ScrollView style={s.flex} contentContainerStyle={{ paddingBottom: 32, flexGrow: 1 }} keyboardShouldPersistTaps="handled"
      refreshControl={refresh as never}>
      {children}
    </ScrollView>
  );
}

/** Content area under a Hero; pulls up slightly over the band. */
export const Body = ({ children, overlap = true }: { children: ReactNode; overlap?: boolean }) =>
  <View style={{ paddingHorizontal: 16, marginTop: overlap ? -18 : 16 }}>{children}</View>;

export const H1 = ({ children }: { children: ReactNode }) => <Text style={s.h1}>{children}</Text>;
export const H2 = ({ children }: { children: ReactNode }) => <Text style={s.h2}>{children}</Text>;
export const P = ({ children, muted, small, style }: { children: ReactNode; muted?: boolean; small?: boolean; style?: object }) => (
  <Text style={[s.p, muted && { color: C.muted }, small && { fontSize: 13, lineHeight: 18 }, style]}>{children}</Text>
);

type BtnProps = { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'line' | 'danger'; disabled?: boolean; busy?: boolean; style?: ViewStyle; icon?: IconName; small?: boolean };
export function Button({ label, onPress, kind = 'primary', disabled, busy, style, icon, small }: BtnProps) {
  const bg = { primary: C.pri, ghost: C.priSoft, line: C.bg, danger: C.dangerSoft }[kind];
  const fg = { primary: '#fff', ghost: C.pri, line: C.ink, danger: C.danger }[kind];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || busy}
      style={({ pressed }) => [s.btn, small && { minHeight: 38, paddingHorizontal: 14, borderRadius: 10 }, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        kind === 'line' && { borderWidth: 1, borderColor: C.line }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon && <Icon name={icon} size={small ? 16 : 18} color={fg} />}
          <Text style={[s.btnText, small && { fontSize: 14 }, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Field({ label, icon, ...props }: TextInputProps & { label?: string; icon?: IconName }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <View style={[s.inputWrap, props.multiline && { alignItems: 'flex-start', paddingTop: 10 }]}>
        {icon && <Icon name={icon} size={18} color={C.muted} />}
        <TextInput placeholderTextColor="#8a98a6" style={[s.input, props.multiline && { minHeight: 84, textAlignVertical: 'top' }]} {...props} />
      </View>
    </View>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[s.card, style]}>{children}</View>;
export const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[s.row, style]}>{children}</View>;

export function Pill({ icon, text, color = C.muted, bg = C.soft }: { icon?: IconName; text: string; color?: string; bg?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: bg, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      {icon && <Icon name={icon} size={14} color={color} />}
      <Text style={{ fontSize: 13, fontWeight: '600', color }}>{text}</Text>
    </View>
  );
}

export function StatusChip({ status }: { status: Status }) {
  const { t } = useI18n();
  const map = {
    pending: [C.waitSoft, C.wait, 'time-outline'],
    confirmed: [C.okSoft, C.ok, 'checkmark-circle'],
    cancelled: [C.soft, C.muted, 'close-circle-outline'],
  } as const;
  const [bg, fg, icon] = map[status];
  return <Pill icon={icon} text={t[status]} color={fg} bg={bg} />;
}

const AV_COLORS = [['#1446c8', '#4f86ff'], ['#c2410c', '#fb8a4c'], ['#0f766e', '#2fc4b2'], ['#6d28d9', '#a479ff'], ['#be185d', '#f472b6']] as const;
export function Avatar({ name, size = 52 }: { name: string; size?: number }) {
  const ini = name.replace(/^(Dr\.?|د\.)\s*/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const pair = AV_COLORS[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV_COLORS.length];
  return (
    <LinearGradient colors={pair} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 2.6, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.36 }}>{ini || '?'}</Text>
    </LinearGradient>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.segBtn, on && s.segOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
            {o.icon && <Icon name={o.icon} size={18} color={on ? C.pri : C.muted} />}
            <Text style={[s.segText, on && { color: C.pri }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Horizontal strip of the next `days` days. `isOpen` greys out closed days. `onDark` for use on the blue band. */
export function DayStrip({ value, onChange, days = 14, isOpen, onDark }: { value: string; onChange: (d: string) => void; days?: number; isOpen?: (d: string) => boolean; onDark?: boolean }) {
  const { lang } = useI18n();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
      {Array.from({ length: days }, (_, i) => addDays(today(), i)).map((d) => {
        const on = d === value; const open = isOpen ? isOpen(d) : true;
        const base = onDark ? { backgroundColor: 'rgba(255,255,255,0.14)', borderColor: 'transparent' } : { backgroundColor: C.bg, borderColor: C.line };
        return (
          <Pressable key={d} disabled={!open} onPress={() => onChange(d)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[s.day, base, on && (onDark ? { backgroundColor: '#fff' } : { backgroundColor: C.pri, borderColor: C.pri }), !open && { opacity: 0.35 }]}>
            <Text style={[s.dayWk, onDark && { color: '#cfdcff' }, on && { color: onDark ? C.pri : '#dfe8ff' }]}>{fmtDay(d, lang, { weekday: 'short' })}</Text>
            <Text style={[s.dayNum, onDark && { color: '#fff' }, on && { color: onDark ? C.pri : '#fff' }]}>{Number(d.slice(8))}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Banner({ text, kind = 'info' }: { text: string; kind?: 'info' | 'ok' | 'error' }) {
  const [bg, fg, icon] = kind === 'ok' ? [C.okSoft, C.ok, 'checkmark-circle'] : kind === 'error' ? [C.dangerSoft, C.danger, 'alert-circle'] : [C.priSoft, C.priInk, 'information-circle'];
  return (
    <View style={[s.banner, { backgroundColor: bg }]}>
      <Icon name={icon as IconName} size={20} color={fg} />
      <Text style={{ color: fg, fontSize: 15, flex: 1, lineHeight: 21 }}>{text}</Text>
    </View>
  );
}

export function Empty({ text, icon = 'calendar-clear-outline', action }: { text: string; icon?: IconName; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 12 }}>
      <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: C.priSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={34} color={C.pri} />
      </View>
      <Text style={{ textAlign: 'center', color: C.muted, fontSize: 16, lineHeight: 22 }}>{text}</Text>
      {action}
    </View>
  );
}

export const Loading = () => <ActivityIndicator style={{ marginTop: 40 }} color={C.pri} />;

export function BackLink({ label, onPress, onDark }: { label: string; onPress: () => void; onDark?: boolean }) {
  const { rtl } = useI18n();
  const color = onDark ? '#fff' : C.pri;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
      <Icon name={rtl ? 'chevron-forward' : 'chevron-back'} size={20} color={color} />
      <Text style={{ color, fontWeight: '600', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: C.page },
  h1: { fontSize: 26, fontWeight: '800', color: C.ink, marginBottom: 12, letterSpacing: -0.5 },
  h2: { fontSize: 17, fontWeight: '700', color: C.ink, marginTop: 22, marginBottom: 10 },
  p: { fontSize: 16, lineHeight: 23, color: C.ink },
  label: { fontSize: 14, fontWeight: '600', color: C.ink, marginBottom: 6 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 12, backgroundColor: C.bg },
  input: { flex: 1, paddingVertical: 12, fontSize: 16, color: C.ink, outlineStyle: 'none' } as never,
  btn: { minHeight: 50, borderRadius: 14, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '700' },
  card: { borderRadius: 20, padding: 16, marginBottom: 12, backgroundColor: C.bg, ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  seg: { flexDirection: 'row', backgroundColor: C.soft, borderRadius: 14, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  segOn: { backgroundColor: C.bg, ...shadow },
  segText: { fontWeight: '700', color: C.muted, fontSize: 15 },
  day: { width: 58, borderWidth: 1, borderRadius: 16, paddingVertical: 9, alignItems: 'center' },
  dayWk: { fontSize: 13, color: C.muted, textTransform: 'capitalize' },
  dayNum: { fontSize: 20, fontWeight: '800', color: C.ink },
  banner: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 14, marginBottom: 12 },
});
