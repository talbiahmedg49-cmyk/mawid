import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { useRealtime } from '../../lib/realtime';
import { fmtDay, freeSlots, hhmm, today } from '../../lib/dates';
import type { Appointment, Status } from '../../lib/types';
import { Banner, Button, C, DayStrip, Empty, H1, Loading, P, StatusChip, s } from '../../components/ui';

export function ScheduleScreen() {
  const { t, lang } = useI18n();
  const { doctor } = useSession();
  const [day, setDay] = useState(today());
  const [list, setList] = useState<Appointment[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!doctor) return;
    const { data } = await supabase.from('appointments').select('*').eq('doctor_id', doctor.id).eq('day', day).order('start_time');
    setList((data as Appointment[]) ?? []);
  }, [doctor, day]);
  useEffect(() => { setList(null); load(); }, [load]);
  useRealtime('appointments', doctor ? `doctor_id=eq.${doctor.id}` : null, load);

  async function setStatus(id: string, status: Status) {
    setList((l) => l?.map((a) => (a.id === id ? { ...a, status } : a)) ?? null);
    const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
    if (error) load();
  }

  if (!doctor) return <Loading />;
  const live = (list ?? []).filter((a) => a.status !== 'cancelled');
  const free = list ? freeSlots(doctor, day, live.map((a) => a.start_time)).length : 0;

  return (
    <ScrollView style={s.flex} contentContainerStyle={s.screen}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      {!doctor.verified && <Banner text={t.notVerified} />}
      <H1>{fmtDay(day, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</H1>
      <DayStrip value={day} onChange={setDay} />

      <View style={{ flexDirection: 'row', gap: 8, marginVertical: 12 }}>
        {[[live.length, t.appts], [live.filter((a) => a.status === 'pending').length, t.toConfirm], [free, t.free]].map(([n, label]) => (
          <View key={String(label)} style={{ flex: 1, backgroundColor: C.soft, borderRadius: 14, padding: 12 }}>
            <Text style={{ fontSize: 26, fontWeight: '700', color: C.ink }}>{n}</Text>
            <Text style={{ fontSize: 13, color: C.muted }}>{label}</Text>
          </View>
        ))}
      </View>

      {list === null ? <Loading /> : list.length === 0 ? <Empty text={t.noAppts} /> : list.map((a) => (
        <View key={a.id} style={{ flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line, opacity: a.status === 'cancelled' ? 0.55 : 1 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: C.ink, minWidth: 64 }}>{hhmm(a.start_time)}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{a.patient_name}</Text>
            <P muted small>{[a.reason || '—', a.patient_phone].filter(Boolean).join(' · ')}</P>
            {a.booked_by === 'ai' && <P muted small>{t.bookedByAi}</P>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, alignItems: 'center' }}>
              <StatusChip status={a.status} />
              {a.status === 'pending' && <Button label={t.confirm} onPress={() => setStatus(a.id, 'confirmed')} style={{ minHeight: 40 }} />}
              {a.status !== 'cancelled' && <Button kind="line" label={t.cancel} onPress={() => setStatus(a.id, 'cancelled')} style={{ minHeight: 40 }} />}
            </View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
