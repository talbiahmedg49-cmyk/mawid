import { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { useI18n } from '../lib/i18n';
import { addDays, fmtDay, today } from '../lib/dates';
import type { Status } from '../lib/types';

export const C = {
  bg: '#ffffff', ink: '#0f1f2b', muted: '#5a6b78', line: '#e2e8ed', soft: '#f1f5fa',
  pri: '#1450d2', priSoft: '#e8efff', ok: '#11784a', okSoft: '#e3f5ec', wait: '#9a5700', waitSoft: '#fff2de',
  danger: '#b42318',
};

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  if (!scroll) return <View style={s.screen}>{children}</View>;
  return (
    <ScrollView style={s.flex} contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export const H1 = ({ children }: { children: ReactNode }) => <Text style={s.h1}>{children}</Text>;
export const H2 = ({ children }: { children: ReactNode }) => <Text style={s.h2}>{children}</Text>;
export const P = ({ children, muted, small, style }: { children: ReactNode; muted?: boolean; small?: boolean; style?: object }) => (
  <Text style={[s.p, muted && { color: C.muted }, small && { fontSize: 13 }, style]}>{children}</Text>
);

type BtnProps = { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'line'; disabled?: boolean; busy?: boolean; style?: ViewStyle };
export function Button({ label, onPress, kind = 'primary', disabled, busy, style }: BtnProps) {
  const bg = kind === 'primary' ? C.pri : kind === 'ghost' ? C.priSoft : 'transparent';
  const fg = kind === 'primary' ? '#fff' : kind === 'ghost' ? C.pri : C.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        kind === 'line' && { borderWidth: 1, borderColor: C.line }, style]}
    >
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.muted} style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }]} {...props} />
    </View>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[s.card, style]}>{children}</View>;
export const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[s.row, style]}>{children}</View>;

export function StatusChip({ status }: { status: Status }) {
  const { t } = useI18n();
  const map = { pending: [C.waitSoft, C.wait], confirmed: [C.okSoft, C.ok], cancelled: [C.soft, C.muted] } as const;
  const [bg, fg] = map[status];
  return <Text style={[s.chip, { backgroundColor: bg, color: fg }]}>{t[status]}</Text>;
}

export function Avatar({ name }: { name: string }) {
  const ini = name.replace(/^(Dr\.?|د\.)\s*/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const colors = ['#1450d2', '#c2410c', '#0f766e', '#7c3aed', '#be185d'];
  const bg = colors[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % colors.length];
  return <View style={[s.avatar, { backgroundColor: bg }]}><Text style={s.avatarText}>{ini || '?'}</Text></View>;
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.segBtn, value === o.value && s.segOn]} accessibilityRole="button" accessibilityState={{ selected: value === o.value }}>
          <Text style={[s.segText, value === o.value && { color: C.ink }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Horizontal strip of the next `days` days. `isOpen` greys out closed days. */
export function DayStrip({ value, onChange, days = 14, isOpen }: { value: string; onChange: (d: string) => void; days?: number; isOpen?: (d: string) => boolean }) {
  const { lang } = useI18n();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
      {Array.from({ length: days }, (_, i) => addDays(today(), i)).map((d) => {
        const on = d === value; const open = isOpen ? isOpen(d) : true;
        return (
          <Pressable key={d} disabled={!open} onPress={() => onChange(d)} style={[s.day, on && s.dayOn, !open && { opacity: 0.35 }]} accessibilityRole="button">
            <Text style={[s.dayWk, on && { color: '#dfe8ff' }]}>{fmtDay(d, lang, { weekday: 'short' })}</Text>
            <Text style={[s.dayNum, on && { color: '#fff' }]}>{Number(d.slice(8))}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Banner({ text, kind = 'info' }: { text: string; kind?: 'info' | 'ok' | 'error' }) {
  const bg = kind === 'ok' ? C.okSoft : kind === 'error' ? '#fdecea' : C.priSoft;
  const fg = kind === 'ok' ? C.ok : kind === 'error' ? C.danger : C.pri;
  return <Text style={[s.banner, { backgroundColor: bg, color: fg }]}>{text}</Text>;
}

export const Empty = ({ text }: { text: string }) => <Text style={s.empty}>{text}</Text>;
export const Loading = () => <ActivityIndicator style={{ marginTop: 40 }} color={C.pri} />;

export const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: C.bg },
  screen: { padding: 16, paddingBottom: 32, backgroundColor: C.bg, flexGrow: 1 },
  h1: { fontSize: 26, fontWeight: '700', color: C.ink, marginBottom: 12, letterSpacing: -0.4 },
  h2: { fontSize: 16, fontWeight: '700', color: C.ink, marginTop: 18, marginBottom: 8 },
  p: { fontSize: 16, lineHeight: 23, color: C.ink },
  label: { fontSize: 14, fontWeight: '600', color: C.ink, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.ink, backgroundColor: C.bg },
  btn: { minHeight: 46, borderRadius: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '600' },
  card: { borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 14, marginBottom: 10, backgroundColor: C.bg },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  chip: { fontSize: 13, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 99, overflow: 'hidden' },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 18 },
  seg: { flexDirection: 'row', backgroundColor: C.soft, borderRadius: 14, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.bg, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segText: { fontWeight: '600', color: C.muted, fontSize: 15 },
  day: { width: 60, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingVertical: 8, alignItems: 'center' },
  dayOn: { backgroundColor: C.pri, borderColor: C.pri },
  dayWk: { fontSize: 13, color: C.muted },
  dayNum: { fontSize: 20, fontWeight: '700', color: C.ink },
  banner: { padding: 12, borderRadius: 12, fontSize: 15, marginBottom: 12, overflow: 'hidden' },
  empty: { textAlign: 'center', color: C.muted, paddingVertical: 32, fontSize: 16 },
});
