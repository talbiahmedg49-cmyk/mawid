import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { useRealtime } from '../../lib/realtime';
import { fmtDayCap, freeSlots, hhmm, today } from '../../lib/dates';
import type { Appointment, Status } from '../../lib/types';
import { Banner, Body, Button, C, Card, DayStrip, Empty, Hero, Icon, Loading, Pill, Screen, StatusChip } from '../../components/ui';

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
  const stats: [number, string, string, string][] = [
    [live.length, t.appts, C.pri, 'calendar'],
    [live.filter((a) => a.status === 'pending').length, t.toConfirm, C.wait, 'time'],
    [free, t.free, C.ok, 'add-circle'],
  ];
  const statusColor = { pending: C.wait, confirmed: C.ok, cancelled: C.line };

  return (
    <Screen refresh={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <Hero subtitle={day === today() ? t.welcomeDoctor : undefined} title={fmtDayCap(day, lang, { weekday: 'long', day: 'numeric', month: 'long' })}>
        <DayStrip value={day} onChange={setDay} onDark />
      </Hero>
      <Body overlap={false}>
        {!doctor.verified && <Banner text={t.notVerified} />}

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 6 }}>
          {stats.map(([n, label, color, icon]) => (
            <Card key={label} style={{ flex: 1, padding: 12, marginBottom: 0 }}>
              <Icon name={icon as never} size={20} color={color} />
              <Text style={{ fontSize: 28, fontWeight: '800', color: C.ink, marginTop: 4 }}>{n}</Text>
              <Text style={{ fontSize: 13, color: C.muted }}>{label}</Text>
            </Card>
          ))}
        </View>

        <View style={{ height: 14 }} />
        {list === null ? <Loading /> : list.length === 0 ? <Card><Empty text={t.noAppts} /></Card> : list.map((a) => (
          <View key={a.id} style={{ flexDirection: 'row', gap: 12, opacity: a.status === 'cancelled' ? 0.5 : 1 }}>
            {/* Time column with a timeline dot */}
            <View style={{ width: 58, alignItems: 'flex-end', paddingTop: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{hhmm(a.start_time)}</Text>
            </View>
            <Card style={{ flex: 1, borderStartWidth: 4, borderStartColor: statusColor[a.status] } as never}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: C.ink, flexShrink: 1 }}>{a.patient_name}</Text>
                <StatusChip status={a.status} />
              </View>
              {!!a.reason && <Text style={{ color: C.muted, fontSize: 15, marginTop: 4 }}>{a.reason}</Text>}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {!!a.patient_phone && <Pill icon="call-outline" text={a.patient_phone} />}
                {a.booked_by === 'ai' && <Pill icon="sparkles" text={t.bookedByAi} color={C.ok} bg={C.okSoft} />}
              </View>
              {a.status !== 'cancelled' && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  {a.status === 'pending' && <Button small icon="checkmark" label={t.confirm} onPress={() => setStatus(a.id, 'confirmed')} />}
                  <Button small kind="line" icon="close" label={t.cancel} onPress={() => setStatus(a.id, 'cancelled')} />
                </View>
              )}
            </Card>
          </View>
        ))}
      </Body>
    </Screen>
  );
}
