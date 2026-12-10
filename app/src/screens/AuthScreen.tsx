import { useState } from 'react';
import { Text, View } from 'react-native';
import { supabase, isConfigured } from '../lib/supabase';
import { useI18n } from '../lib/i18n';
import { Banner, Button, C, Field, Screen, Segmented } from '../components/ui';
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
      <View style={{ alignItems: 'flex-end' }}><LangPicker /></View>
      <View style={{ alignItems: 'center', marginVertical: 28 }}>
        <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: C.pri, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 40, fontWeight: '700', lineHeight: 44 }}>+</Text>
        </View>
        <Text style={{ fontSize: 30, fontWeight: '700', color: C.ink, marginTop: 12 }}>{t.appName}</Text>
        <Text style={{ fontSize: 16, color: C.muted, marginTop: 4, textAlign: 'center' }}>{t.tagline}</Text>
      </View>

      {!isConfigured && <Banner kind="error" text={t.notConfigured} />}
      {msg && <Banner kind={msg.kind} text={msg.text} />}

      {mode === 'up' && (
        <>
          <Text style={{ fontWeight: '600', marginBottom: 6, color: C.ink }}>{t.iAm}</Text>
          <Segmented value={role} onChange={setRole} options={[{ value: 'patient', label: t.patient }, { value: 'doctor', label: t.doctor }]} />
          <View style={{ height: 14 }} />
          <Field label={t.fullName} value={name} onChangeText={setName} autoComplete="name" />
          <Field label={t.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
        </>
      )}
      <Field label={t.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label={t.password} value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'password' : 'new-password'} />
      <Button label={mode === 'in' ? t.signIn : t.signUp} onPress={submit} busy={busy} disabled={!isConfigured} />
      <Button kind="line" style={{ marginTop: 10, borderWidth: 0 }} label={mode === 'in' ? t.noAccount : t.haveAccount}
        onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null); }} />
    </Screen>
  );
}
