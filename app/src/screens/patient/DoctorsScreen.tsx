import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import type { Doctor } from '../../lib/types';
import { Avatar, Banner, Button, C, Card, Empty, Field, H1, Loading, P, s } from '../../components/ui';
import { BookScreen } from './BookScreen';

export function DoctorsScreen({ onBooked }: { onBooked: () => void }) {
  const { t } = useI18n();
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Doctor | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    const { data, error } = await supabase.from('doctors').select('*').eq('verified', true).order('display_name');
    setError(Boolean(error));
    setDoctors((data as Doctor[]) ?? []);
  }
  useEffect(() => { load(); }, []);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (doctors ?? []).filter((d) => !needle ||
      [d.display_name, d.specialty, d.clinic, d.address].some((v) => v.toLowerCase().includes(needle)));
  }, [doctors, q]);

  if (picked) return <BookScreen doctor={picked} onBack={() => setPicked(null)} onBooked={() => { setPicked(null); onBooked(); }} />;

  return (
    <ScrollView style={s.flex} contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      <H1>{t.tDoctors}</H1>
      <Field label="" placeholder={t.search} value={q} onChangeText={setQ} accessibilityLabel={t.search} />
      {error && <Banner kind="error" text={t.error} />}
      {doctors === null ? <Loading /> : list.length === 0 ? <Empty text={t.noDoctors} /> : list.map((d) => (
        <Card key={d.id}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar name={d.display_name} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '700', color: C.ink }}>{d.display_name}</Text>
              <P muted>{[d.specialty, d.clinic].filter(Boolean).join(' · ')}</P>
              {!!d.address && <P muted small>{d.address}</P>}
            </View>
          </View>
          <Button label={t.book} onPress={() => setPicked(d)} style={{ marginTop: 12 }} />
        </Card>
      ))}
    </ScrollView>
  );
}
