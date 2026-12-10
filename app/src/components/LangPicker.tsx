import { Pressable, Text, View } from 'react-native';
import { LANGS, useI18n } from '../lib/i18n';
import { C } from './ui';

export function LangPicker() {
  const { lang, setLang } = useI18n();
  return (
    <View style={{ flexDirection: 'row', gap: 4, backgroundColor: C.soft, borderRadius: 10, padding: 3 }}>
      {LANGS.map((l) => (
        <Pressable key={l.code} onPress={() => setLang(l.code)} accessibilityRole="button" accessibilityLabel={l.label}
          style={{ paddingHorizontal: 10, minHeight: 34, justifyContent: 'center', borderRadius: 8, backgroundColor: lang === l.code ? C.bg : 'transparent' }}>
          <Text style={{ fontWeight: '600', color: lang === l.code ? C.ink : C.muted }}>{l.code === 'ar' ? 'ع' : l.code.toUpperCase()}</Text>
        </Pressable>
      ))}
    </View>
  );
}
