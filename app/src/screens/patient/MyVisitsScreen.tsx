import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { useRealtime } from '../../lib/realtime';
import { fmtDay, hhmm, today } from '../../lib/dates';
import type { Appointment } from '../../lib/types';
import { Banner, Button, C, Card, Empty, H1, H2, Loading, P, Row, StatusChip, s } from '../../components/ui';

type Visit = Appointment & { doctors: { display_name: string; specialty: string; clinic: string; address: string } | null };

export function MyVisitsScreen({ notice }: { notice?: string | null }) {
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
    await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', id);
    load();
  }

  const upcoming = (visits ?? []).filter((v) => v.day >= today());
  const past = (visits ?? []).filter((v) => v.day < today()).reverse();

  const card = (v: Visit) => (
    <Card key={v.id} style={v.status === 'cancelled' ? { opacity: 0.6 } : undefined}>
      <Row>
        <Text style={{ fontWeight: '700', fontSize: 16, color: C.ink }}>{fmtDay(v.day, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        <StatusChip status={v.status} />
      </Row>
      <View style={{ flexDirection: 'row', gap: 14, marginTop: 10 }}>
        <Text style={{ fontSize: 24, fontWeight: '700', color: C.ink, minWidth: 70 }}>{hhmm(v.start_time)}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', color: C.ink, fontSize: 16 }}>{v.doctors?.display_name ?? ''}</Text>
          <P muted small>{[v.doctors?.specialty, v.doctors?.clinic, v.doctors?.address].filter(Boolean).join(' · ')}</P>
          {v.booked_by === 'ai' && <P muted small>{t.bookedByAi}</P>}
        </View>
      </View>
      {v.status !== 'cancelled' && v.day >= today() && (
        <Button kind="line" label={t.cancel} onPress={() => cancel(v.id)} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
      )}
    </Card>
  );

  return (
    <ScrollView style={s.flex} contentContainerStyle={s.screen}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <H1>{t.tMine}</H1>
      {notice && <Banner kind="ok" text={notice} />}
      {visits === null ? <Loading /> : visits.length === 0 ? <Empty text={t.noMine} /> : (
        <>
          {upcoming.length > 0 && <><H2>{t.upcoming}</H2>{upcoming.map(card)}</>}
          {past.length > 0 && <><H2>{t.past}</H2>{past.map(card)}</>}
        </>
      )}
    </ScrollView>
  );
}
