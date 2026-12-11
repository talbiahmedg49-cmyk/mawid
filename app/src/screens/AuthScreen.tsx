import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase, isConfigured } from '../lib/supabase';
import { useI18n } from '../lib/i18n';
import { Banner, Button, C, Field, Icon, Screen, Segmented, s } from '../components/ui';
import { LangPicker } from '../components/LangPicker';
import type { Role } from '../lib/types';

export function AuthScreen() {
  const { t, lang } = useI18n();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [role, setRole] = useState<Role>('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  async function submit() {
    setMsg(null);
    if (!email.trim() || password.length < 6 || (mode === 'up' && !name.trim())) {
      setMsg({ text: t.required, kind: 'error' });
      return;
    }
    setBusy(true);
    if (mode === 'in') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMsg({ text: error.message, kind: 'error' });
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name.trim(), phone: phone.trim(), role, lang } },
      });
      if (error) setMsg({ text: error.message, kind: 'error' });
      else if (!data.session) { setMsg({ text: t.checkEmail, kind: 'ok' }); setMode('in'); }
    }
    setBusy(false);
  }

  return (
    <Screen>
      <LinearGradient colors={[C.pri, C.pri2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 64 }}>
        <View style={{ alignItems: 'flex-end' }}><LangPicker onDark /></View>
        <View style={{ alignItems: 'center', marginTop: 18 }}>
          <View style={{ width: 76, height: 76, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="calendar" size={38} color={C.pri} />
          </View>
          <Text style={{ fontSize: 32, fontWeight: '800', color: '#fff', marginTop: 14, letterSpacing: -0.5 }}>{t.appName}</Text>
          <Text style={{ fontSize: 16, color: '#d8e3ff', marginTop: 4, textAlign: 'center' }}>{t.tagline}</Text>
        </View>
      </LinearGradient>

      <View style={[s.card, { marginHorizontal: 16, marginTop: -40, padding: 20 }]}>
        <Segmented value={mode} onChange={(m) => { setMode(m); setMsg(null); }}
          options={[{ value: 'in', label: t.signIn }, { value: 'up', label: t.signUp }]} />
        <View style={{ height: 18 }} />

        {!isConfigured && <Banner kind="error" text={t.notConfigured} />}
        {msg && <Banner kind={msg.kind} text={msg.text} />}

        {mode === 'up' && (
          <>
            <Text style={s.label}>{t.iAm}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
              {(['patient', 'doctor'] as Role[]).map((r) => {
                const on = role === r;
                return (
                  <Pressable key={r} onPress={() => setRole(r)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                    style={{ flex: 1, borderRadius: 16, borderWidth: 2, borderColor: on ? C.pri : C.line, backgroundColor: on ? C.priSoft : C.bg, padding: 14, alignItems: 'center', gap: 6 }}>
                    <Icon name={r === 'patient' ? 'person' : 'medkit'} size={26} color={on ? C.pri : C.muted} />
                    <Text style={{ fontWeight: '700', color: on ? C.pri : C.ink }}>{r === 'patient' ? t.patient : t.doctor}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Field label={t.fullName} icon="person-outline" value={name} onChangeText={setName} autoComplete="name" />
            <Field label={t.phone} icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
          </>
        )}
        <Field label={t.email} icon="mail-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field label={t.password} icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'password' : 'new-password'} />
        <Button label={mode === 'in' ? t.signIn : t.signUp} onPress={submit} busy={busy} disabled={!isConfigured} style={{ marginTop: 4 }} />
      </View>
    </Screen>
  );
}
