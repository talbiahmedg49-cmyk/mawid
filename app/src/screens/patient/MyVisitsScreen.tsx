import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { useRealtime } from '../../lib/realtime';
import { fmtDay, hhmm, today } from '../../lib/dates';
import type { Appointment } from '../../lib/types';
import { Banner, Body, Button, C, Card, Empty, H2, Hero, Icon, Loading, Pill, Screen, StatusChip } from '../../components/ui';

type Visit = Appointment & { doctors: { display_name: string; specialty: string; clinic: string; address: string } | null };

export function MyVisitsScreen({ notice, onFindDoctor }: { notice?: string | null; onFindDoctor?: () => void }) {
  const { t, lang } = useI18n();
  const { profile } = useSession();
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase.from('appointments')
      .select('*, doctors(display_name, specialty, clinic, address)')
      .eq('patient_id', profile.id).order('day').order('start_time');
    setVisits((data as Visit[]) ?? []);
  }, [profile]);
  useEffect(() => { load(); }, [load]);
  useRealtime('appointments', profile ? `patient_id=eq.${profile.id}` : null, load);

  async function cancel(id: string) {
    setVisits((v) => v?.map((x) => (x.id === id ? { ...x, status: 'cancelled' } : x)) ?? null);
    await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', id);
    load();
  }

  const upcoming = (visits ?? []).filter((v) => v.day >= today());
  const past = (visits ?? []).filter((v) => v.day < today()).reverse();

  const card = (v: Visit) => {
    const dim = v.status === 'cancelled' || v.day < today();
    return (
      <Card key={v.id} style={{ padding: 0, overflow: 'hidden', opacity: v.status === 'cancelled' ? 0.6 : 1 }}>
        <View style={{ flexDirection: 'row' }}>
          {/* Date stub, like a ticket */}
          <View style={{ width: 84, backgroundColor: dim ? C.soft : C.priSoft, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: dim ? C.muted : C.pri, textTransform: 'uppercase' }}>{fmtDay(v.day, lang, { weekday: 'short' })}</Text>
            <Text style={{ fontSize: 32, fontWeight: '800', color: dim ? C.muted : C.pri, lineHeight: 38 }}>{Number(v.day.slice(8))}</Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: dim ? C.muted : C.pri }}>{fmtDay(v.day, lang, { month: 'short' })}</Text>
          </View>
          <View style={{ flex: 1, padding: 14, gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="time-outline" size={18} color={C.ink} />
                <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>{hhmm(v.start_time)}</Text>
              </View>
              <StatusChip status={v.status} />
            </View>
            <Text style={{ fontWeight: '700', color: C.ink, fontSize: 16 }}>{v.doctors?.display_name ?? ''}</Text>
            <Text style={{ color: C.muted, fontSize: 14 }}>{[v.doctors?.specialty, v.doctors?.clinic].filter(Boolean).join(' · ')}</Text>
            {!!v.doctors?.address && <Text style={{ color: C.muted, fontSize: 14 }}>{v.doctors.address}</Text>}
            {v.booked_by === 'ai' && <Pill icon="sparkles" text={t.bookedByAi} color={C.ok} bg={C.okSoft} />}
            {v.status !== 'cancelled' && v.day >= today() && (
              <Button small kind="danger" icon="close" label={t.cancel} onPress={() => cancel(v.id)} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
            )}
          </View>
        </View>
      </Card>
    );
  };

  return (
    <Screen refresh={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <Hero title={t.tMine} subtitle={upcoming.length ? `${upcoming.filter((v) => v.status !== 'cancelled').length} · ${t.upcoming}` : undefined} />
      <Body>
        {notice && <Banner kind="ok" text={notice} />}
        {visits === null ? <Loading /> : visits.length === 0 ? (
          <Card><Empty text={t.noMine} action={onFindDoctor && <Button icon="search" label={t.findCare} onPress={onFindDoctor} />} /></Card>
        ) : (
          <>
            {upcoming.map(card)}
            {past.length > 0 && <><H2>{t.past}</H2>{past.map(card)}</>}
          </>
        )}
      </Body>
    </Screen>
  );
}
