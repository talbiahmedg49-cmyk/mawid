import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { addDays, fmtDay, freeSlots, parseDay, today } from '../../lib/dates';
import type { Doctor } from '../../lib/types';
import { Avatar, Banner, Button, C, DayStrip, Field, H2, Loading, P, Screen } from '../../components/ui';

export function BookScreen({ doctor, onBack, onBooked }: { doctor: Doctor; onBack: () => void; onBooked: () => void }) {
  const { t, lang, rtl } = useI18n();
  const { profile } = useSession();
  const isOpen = (d: string) => doctor.work_days.includes(parseDay(d).getDay());
  const firstOpen = Array.from({ length: 14 }, (_, i) => addDays(today(), i)).find(isOpen) ?? today();
  const [day, setDay] = useState(firstOpen);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadSlots(d: string) {
    setSlots(null); setTime(null);
    const { data } = await supabase.rpc('busy_times', { p_doctor: doctor.id, p_day: d });
    setSlots(freeSlots(doctor, d, ((data as string[]) ?? []).map(String)));
  }
  useEffect(() => { loadSlots(day); }, [day]);

  async function book() {
    if (!time || !profile || !name.trim()) { setMsg(t.required); return; }
    setBusy(true); setMsg(null);
    const { error } = await supabase.from('appointments').insert({
      doctor_id: doctor.id, patient_id: profile.id, patient_name: name.trim(), patient_phone: phone.trim(),
      reason: reason.trim(), day, start_time: time,
    });
    setBusy(false);
    if (error) {
      setMsg(error.code === '23505' ? t.slotTaken : t.error);
      if (error.code === '23505') loadSlots(day);
      return;
    }
    onBooked();
  }

  return (
    <Screen>
      <Pressable onPress={onBack} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ color: C.pri, fontWeight: '600', fontSize: 16 }}>{rtl ? '→' : '←'} {t.back}</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 6 }}>
        <Avatar name={doctor.display_name} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 20, fontWeight: '700', color: C.ink }}>{doctor.display_name}</Text>
          <P muted>{[doctor.specialty, doctor.clinic].filter(Boolean).join(' · ')}</P>
        </View>
      </View>

      <H2>{t.chooseDay}</H2>
      <DayStrip value={day} onChange={setDay} isOpen={isOpen} />

      <H2>{t.chooseTime}</H2>
      {slots === null ? <Loading /> : slots.length === 0 ? <P muted>{t.noSlots}</P> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {slots.map((s) => (
            <Pressable key={s} onPress={() => setTime(s)} accessibilityRole="button" accessibilityState={{ selected: s === time }}
              style={{ width: 78, minHeight: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
                borderColor: s === time ? C.pri : C.line, backgroundColor: s === time ? C.pri : C.bg }}>
              <Text style={{ fontWeight: '600', fontSize: 16, color: s === time ? '#fff' : C.ink }}>{s}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={{ height: 18 }} />
      <Field label={t.fullName} value={name} onChangeText={setName} />
      <Field label={t.phone} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label={t.reason} value={reason} onChangeText={setReason} maxLength={300} />
      {msg && <Banner kind="error" text={msg} />}
      <Button busy={busy} disabled={!time}
        label={time ? `${t.confirmBooking} · ${fmtDay(day, lang, { day: 'numeric', month: 'short' })} ${time}` : t.confirmBooking}
        onPress={book} />
    </Screen>
  );
}
