import { Pressable, Text, View } from 'react-native';
import { LANGS, useI18n } from '../lib/i18n';
import { C } from './ui';

export function LangPicker({ onDark }: { onDark?: boolean }) {
  const { lang, setLang } = useI18n();
  return (
    <View style={{ flexDirection: 'row', gap: 2, backgroundColor: onDark ? 'rgba(255,255,255,0.16)' : C.soft, borderRadius: 12, padding: 3 }}>
      {LANGS.map((l) => {
        const on = lang === l.code;
        return (
          <Pressable key={l.code} onPress={() => setLang(l.code)} accessibilityRole="button" accessibilityLabel={l.label} accessibilityState={{ selected: on }}
            style={{ paddingHorizontal: 11, minHeight: 34, justifyContent: 'center', borderRadius: 9, backgroundColor: on ? '#fff' : 'transparent' }}>
            <Text style={{ fontWeight: '700', color: on ? C.pri : onDark ? '#e2eaff' : C.muted }}>{l.code === 'ar' ? 'ع' : l.code.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
