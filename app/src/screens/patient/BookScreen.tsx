import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { addDays, fmtDay, fmtDayCap, freeSlots, parseDay, today } from '../../lib/dates';
import type { Doctor } from '../../lib/types';
import { Avatar, BackLink, Banner, Body, Button, C, Card, DayStrip, Field, H2, Icon, Loading, P, Screen, s } from '../../components/ui';

export function BookScreen({ doctor, onBack, onBooked }: { doctor: Doctor; onBack: () => void; onBooked: () => void }) {
  const { t, lang } = useI18n();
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

  const morning = (slots ?? []).filter((x) => x < '12:00');
  const afternoon = (slots ?? []).filter((x) => x >= '12:00');
  const grid = (list: string[]) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {list.map((x) => {
        const on = x === time;
        return (
          <Pressable key={x} onPress={() => setTime(x)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={{ width: 76, minHeight: 46, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
              borderColor: on ? C.pri : C.line, backgroundColor: on ? C.pri : C.bg }}>
            <Text style={{ fontWeight: '700', fontSize: 16, color: on ? '#fff' : C.ink }}>{x}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <Screen>
        <LinearGradient colors={[C.pri, C.pri2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 }}>
          <BackLink label={t.back} onPress={onBack} onDark />
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 8, marginBottom: 18 }}>
            <Avatar name={doctor.display_name} size={58} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#cfdcff', fontSize: 14 }}>{t.bookingFor}</Text>
              <Text style={{ fontSize: 22, fontWeight: '800', color: '#fff' }}>{doctor.display_name}</Text>
              <Text style={{ color: '#d8e3ff', fontSize: 15 }}>{[doctor.specialty, doctor.clinic].filter(Boolean).join(' · ')}</Text>
            </View>
          </View>
          <DayStrip value={day} onChange={setDay} isOpen={isOpen} onDark />
        </LinearGradient>

        <Body overlap={false}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink, marginBottom: 12 }}>
            {fmtDayCap(day, lang, { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
          {slots === null ? <Loading /> : slots.length === 0 ? <Banner text={t.noSlots} /> : (
            <Card>
              {morning.length > 0 && (<>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginBottom: 10 }}>
                  <Icon name="sunny-outline" size={18} color={C.wait} /><Text style={{ fontWeight: '700', color: C.ink }}>{t.morning}</Text>
                </View>
                {grid(morning)}
              </>)}
              {afternoon.length > 0 && (<>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginBottom: 10, marginTop: morning.length ? 18 : 0 }}>
                  <Icon name="partly-sunny-outline" size={18} color={C.pri} /><Text style={{ fontWeight: '700', color: C.ink }}>{t.afternoon}</Text>
                </View>
                {grid(afternoon)}
              </>)}
            </Card>
          )}

          <H2>{t.yourDetails}</H2>
          <Card>
            <Field label={t.fullName} icon="person-outline" value={name} onChangeText={setName} />
            <Field label={t.phone} icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <Field label={t.reason} icon="document-text-outline" value={reason} onChangeText={setReason} maxLength={300} />
          </Card>
          {msg && <Banner kind="error" text={msg} />}
        </Body>
      </Screen>

      <View style={[{ padding: 16, paddingTop: 12, backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.line }]}>
        {time && <P muted small style={{ textAlign: 'center', marginBottom: 8 }}>{fmtDay(day, lang, { weekday: 'long', day: 'numeric', month: 'long' })} · {time}</P>}
        <Button busy={busy} disabled={!time} icon="checkmark-circle" label={t.confirmBooking} onPress={book} />
      </View>
    </View>
  );
}
