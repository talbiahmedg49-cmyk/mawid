import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { hhmm, weekdayName } from '../../lib/dates';
import type { Doctor } from '../../lib/types';
import { Avatar, Banner, Body, Button, C, Card, Empty, Field, Hero, Icon, Loading, Pill, Screen } from '../../components/ui';
import { BookScreen } from './BookScreen';

export function DoctorsScreen({ onBooked }: { onBooked: () => void }) {
  const { t, lang } = useI18n();
  const { profile } = useSession();
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [q, setQ] = useState('');
  const [spec, setSpec] = useState<string | null>(null);
  const [picked, setPicked] = useState<Doctor | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    const { data, error } = await supabase.from('doctors').select('*').eq('verified', true).order('display_name');
    setError(Boolean(error));
    setDoctors((data as Doctor[]) ?? []);
  }
  useEffect(() => { load(); }, []);

  const specialties = useMemo(() => [...new Set((doctors ?? []).map((d) => d.specialty).filter(Boolean))], [doctors]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (doctors ?? []).filter((d) => (!spec || d.specialty === spec) && (!needle ||
      [d.display_name, d.specialty, d.clinic, d.address].some((v) => v.toLowerCase().includes(needle))));
  }, [doctors, q, spec]);

  if (picked) return <BookScreen doctor={picked} onBack={() => setPicked(null)} onBooked={() => { setPicked(null); onBooked(); }} />;

  const first = profile?.full_name?.split(' ')[0];
  return (
    <Screen refresh={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <Hero subtitle={first ? `${t.hello}, ${first}` : t.hello} title={t.findCare}>
        <Field icon="search" placeholder={t.search} value={q} onChangeText={setQ} accessibilityLabel={t.search} />
      </Hero>
      <Body overlap={false}>
        {specialties.length > 1 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {[null, ...specialties].map((sp) => {
              const on = spec === sp;
              return (
                <Pressable key={sp ?? 'all'} onPress={() => setSpec(sp)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ paddingHorizontal: 14, minHeight: 38, justifyContent: 'center', borderRadius: 99, backgroundColor: on ? C.ink : C.bg, borderWidth: 1, borderColor: on ? C.ink : C.line }}>
                  <Text style={{ color: on ? '#fff' : C.ink, fontWeight: '600' }}>{sp ?? t.all}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {error && <Banner kind="error" text={t.error} />}
        {doctors === null ? <Loading /> : list.length === 0 ? <Empty icon="medkit-outline" text={t.noDoctors} /> : list.map((d) => (
          <Card key={d.id}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <Avatar name={d.display_name} size={60} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{d.display_name}</Text>
                {!!d.specialty && <Pill text={d.specialty} color={C.pri} bg={C.priSoft} icon="medical" />}
              </View>
            </View>
            <View style={{ gap: 6, marginTop: 14 }}>
              {!!(d.clinic || d.address) && (
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Icon name="location-outline" size={17} color={C.muted} />
                  <Text style={{ color: C.muted, fontSize: 15, flex: 1 }}>{[d.clinic, d.address].filter(Boolean).join(' · ')}</Text>
                </View>
              )}
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Icon name="time-outline" size={17} color={C.muted} />
                <Text style={{ color: C.muted, fontSize: 15, flex: 1 }}>
                  {'\u2066'}{hhmm(d.start_time)}–{hhmm(d.end_time)}{'\u2069'} · {[6, 0, 1, 2, 3, 4, 5].filter((x) => d.work_days.includes(x)).map((x) => weekdayName(x, lang)).join(' ')}
                </Text>
              </View>
              {d.ai_auto_reply && (
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Icon name="sparkles-outline" size={17} color={C.ok} />
                  <Text style={{ color: C.ok, fontSize: 15, flex: 1 }}>{t.autoReply}</Text>
                </View>
              )}
            </View>
            <Button label={t.book} icon="calendar-outline" onPress={() => setPicked(d)} style={{ marginTop: 14 }} />
          </Card>
        ))}
      </Body>
    </Screen>
  );
}
