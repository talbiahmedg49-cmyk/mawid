import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { useRealtime } from '../../lib/realtime';
import { fmtClock, fmtDay, ymd } from '../../lib/dates';
import type { Conversation } from '../../lib/types';
import { Avatar, BackLink, Body, C, Card, Empty, Hero, Icon, Loading, Pill, Screen } from '../../components/ui';
import { Thread } from '../../components/Thread';

export function InboxScreen() {
  const { t, lang, rtl } = useI18n();
  const { doctor } = useSession();
  const [convos, setConvos] = useState<Conversation[] | null>(null);
  const [open, setOpen] = useState<Conversation | null>(null);

  const load = useCallback(async () => {
    if (!doctor) return;
    const { data } = await supabase.from('conversations').select('*').eq('doctor_id', doctor.id).order('updated_at', { ascending: false });
    setConvos((data as Conversation[]) ?? []);
  }, [doctor]);
  useEffect(() => { load(); }, [load]);
  useRealtime('conversations', doctor ? `doctor_id=eq.${doctor.id}` : null, load);

  if (!doctor) return <Loading />;

  if (open) {
    return (
      <View style={{ flex: 1, backgroundColor: C.page }}>
        <LinearGradient colors={[C.pri, C.pri2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14 }}>
          <BackLink label={t.back} onPress={() => { setOpen(null); load(); }} onDark />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
            <Avatar name={open.patient_name || '?'} size={44} />
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#fff' }}>{open.patient_name || t.patient}</Text>
          </View>
        </LinearGradient>
        <Thread
          conversationId={open.id}
          side="doctor"
          placeholder={t.reply}
          patientName={open.patient_name}
          onSend={async (body) => {
            await supabase.from('messages').insert({ conversation_id: open.id, sender: 'doctor', body });
            return open.id;
          }}
        />
      </View>
    );
  }

  const when = (iso: string) => {
    const d = new Date(iso);
    return ymd(d) === ymd(new Date()) ? fmtClock(iso, lang) : fmtDay(ymd(d), lang, { day: 'numeric', month: 'short' });
  };

  return (
    <Screen>
      <Hero title={t.tInbox}>
        <Pill icon={doctor.ai_auto_reply ? 'sparkles' : 'pause-circle'} text={`${t.autoReply} ${doctor.ai_auto_reply ? '✓' : '✕'}`}
          color={doctor.ai_auto_reply ? C.ok : C.muted} bg="#fff" />
      </Hero>
      <Body overlap={false}>
        {convos === null ? <Loading /> : convos.length === 0 ? <Card><Empty icon="chatbubbles-outline" text={t.noConvos} /></Card> : (
          <Card style={{ padding: 4 }}>
            {convos.map((c, i) => (
              <Pressable key={c.id} onPress={() => setOpen(c)} accessibilityRole="button"
                style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
                <Avatar name={c.patient_name || '?'} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{c.patient_name || t.patient}</Text>
                  <Text style={{ color: C.muted, fontSize: 13 }}>{when(c.updated_at)}</Text>
                </View>
                <Icon name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={C.muted} />
              </Pressable>
            ))}
          </Card>
        )}
      </Body>
    </Screen>
  );
}
