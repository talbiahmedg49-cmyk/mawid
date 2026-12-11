import { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';
import { weekdayName } from '../lib/dates';
import { Banner, Body, Button, C, Card, Field, H2, Hero, Icon, P, Screen } from '../components/ui';
import { LangPicker } from '../components/LangPicker';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Doctor's clinic listing + AI settings. Also used as the first-time setup screen. */
export function DoctorSettings({ setup = false }: { setup?: boolean }) {
  const { t, lang } = useI18n();
  const { profile, doctor, reload } = useSession();
  const [f, setF] = useState({
    display_name: doctor?.display_name ?? profile?.full_name ?? '',
    specialty: doctor?.specialty ?? '',
    clinic: doctor?.clinic ?? '',
    address: doctor?.address ?? '',
    timezone: doctor?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'Africa/Algiers',
    start_time: (doctor?.start_time ?? '09:00').slice(0, 5),
    end_time: (doctor?.end_time ?? '17:00').slice(0, 5),
    slot_minutes: String(doctor?.slot_minutes ?? 30),
    work_days: doctor?.work_days ?? [0, 1, 2, 3, 4, 6],
    ai_auto_reply: doctor?.ai_auto_reply ?? true,
    ai_notes: doctor?.ai_notes ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  async function save() {
    const slot = Number(f.slot_minutes);
    if (!f.display_name.trim() || !TIME_RE.test(f.start_time) || !TIME_RE.test(f.end_time) || f.start_time >= f.end_time || !(slot >= 5 && slot <= 240)) {
      setMsg({ text: t.required, kind: 'error' });
      return;
    }
    setBusy(true); setMsg(null);
    const row = { ...f, display_name: f.display_name.trim(), slot_minutes: slot };
    const { error } = doctor
      ? await supabase.from('doctors').update(row).eq('id', doctor.id)
      : await supabase.from('doctors').insert({ id: profile!.id, ...row });
    setBusy(false);
    if (error) { setMsg({ text: t.error, kind: 'error' }); return; }
    setMsg({ text: t.saved, kind: 'ok' });
    await reload();
  }

  return (
    <Screen>
      <Hero title={setup ? t.setupDoctor : t.tSettings} subtitle={setup ? t.setupDoctorHelp : undefined} />
      <Body>
        {doctor && !doctor.verified && <Banner text={t.notVerified} />}

        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.okSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="sparkles" size={20} color={C.ok} />
            </View>
            <Text style={{ fontWeight: '800', fontSize: 17, color: C.ink, flex: 1 }}>{t.autoReply}</Text>
            <Switch value={f.ai_auto_reply} onValueChange={(v) => set('ai_auto_reply', v)} trackColor={{ true: C.ok, false: C.line }} thumbColor="#fff" accessibilityLabel={t.autoReply} />
          </View>
          <P muted small style={{ marginTop: 10, marginBottom: 14 }}>{t.autoReplyHelp}</P>
          <Field label={t.aiNotes} placeholder={t.aiNotesPh} value={f.ai_notes} onChangeText={(v) => set('ai_notes', v)} multiline maxLength={1500} />
        </Card>

        <H2>{t.profileSection}</H2>
        <Card>
          <Field label={t.displayName} icon="person-outline" value={f.display_name} onChangeText={(v) => set('display_name', v)} />
          <Field label={t.specialty} icon="medical-outline" value={f.specialty} onChangeText={(v) => set('specialty', v)} />
          <Field label={t.clinic} icon="business-outline" value={f.clinic} onChangeText={(v) => set('clinic', v)} />
          <Field label={t.address} icon="location-outline" value={f.address} onChangeText={(v) => set('address', v)} />
        </Card>

        <H2>{t.hours}</H2>
        <Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label={t.from} icon="sunny-outline" value={f.start_time} onChangeText={(v) => set('start_time', v)} placeholder="09:00" maxLength={5} /></View>
            <View style={{ flex: 1 }}><Field label={t.to} icon="moon-outline" value={f.end_time} onChangeText={(v) => set('end_time', v)} placeholder="17:00" maxLength={5} /></View>
          </View>
          <Field label={t.slotLen} icon="hourglass-outline" value={f.slot_minutes} onChangeText={(v) => set('slot_minutes', v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />
          <Field label={t.timezone} icon="globe-outline" value={f.timezone} onChangeText={(v) => set('timezone', v)} autoCapitalize="none" />
          <Text style={{ fontSize: 14, fontWeight: '600', color: C.ink, marginBottom: 8 }}>{t.workDays}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[6, 0, 1, 2, 3, 4, 5].map((d) => {
              const on = f.work_days.includes(d);
              return (
                <Pressable key={d} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                  onPress={() => set('work_days', on ? f.work_days.filter((x) => x !== d) : [...f.work_days, d].sort())}
                  style={{ width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1.5,
                    borderColor: on ? C.pri : C.line, backgroundColor: on ? C.pri : C.bg }}>
                  <Text style={{ color: on ? '#fff' : C.ink, fontWeight: '700', fontSize: 13 }}>{weekdayName(d, lang)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {msg && <Banner kind={msg.kind} text={msg.text} />}
        <Button icon="save-outline" label={t.save} onPress={save} busy={busy} />
        {!setup && <AccountSection />}
        {setup && <View style={{ marginTop: 16 }}><Button kind="line" icon="log-out-outline" label={t.signOut} onPress={() => supabase.auth.signOut()} /></View>}
      </Body>
    </Screen>
  );
}

/** Name, phone, language and sign-out: shown to patients and doctors. */
export function AccountSection() {
  const { t, lang } = useI18n();
  const { profile, reload } = useSession();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saved, setSaved] = useState(false);

  async function save() {
    if (!profile) return;
    await supabase.from('profiles').update({ full_name: name.trim(), phone: phone.trim(), lang }).eq('id', profile.id);
    setSaved(true);
    reload();
  }

  return (
    <View>
      <H2>{t.account}</H2>
      <Card>
        <Text style={{ fontSize: 14, fontWeight: '600', color: C.ink, marginBottom: 8 }}>{t.language}</Text>
        <View style={{ alignItems: 'flex-start', marginBottom: 16 }}><LangPicker /></View>
        <Field label={t.fullName} icon="person-outline" value={name} onChangeText={(v) => { setName(v); setSaved(false); }} />
        <Field label={t.phone} icon="call-outline" value={phone} onChangeText={(v) => { setPhone(v); setSaved(false); }} keyboardType="phone-pad" />
        {saved && <Banner kind="ok" text={t.saved} />}
        <Button kind="ghost" icon="save-outline" label={t.save} onPress={save} />
      </Card>
      <Button kind="danger" icon="log-out-outline" label={t.signOut} onPress={() => supabase.auth.signOut()} style={{ marginTop: 4 }} />
    </View>
  );
}

export function PatientSettings() {
  const { t } = useI18n();
  return <Screen><Hero title={t.tSettings} /><Body><AccountSection /></Body></Screen>;
}
