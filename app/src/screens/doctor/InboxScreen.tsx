import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { useRealtime } from '../../lib/realtime';
import { fmtClock, fmtDay, ymd } from '../../lib/dates';
import type { Conversation } from '../../lib/types';
import { Avatar, C, Empty, H1, Loading, P, s } from '../../components/ui';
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
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Pressable onPress={() => { setOpen(null); load(); }} accessibilityRole="button" style={{ padding: 16, paddingBottom: 4 }}>
          <Text style={{ color: C.pri, fontWeight: '600', fontSize: 16 }}>{rtl ? '→' : '←'} {t.back}</Text>
        </Pressable>
        <Text style={{ fontSize: 22, fontWeight: '700', color: C.ink, paddingHorizontal: 16 }}>{open.patient_name || t.patient}</Text>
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
    <ScrollView style={s.flex} contentContainerStyle={s.screen}>
      <H1>{t.tInbox}</H1>
      <P muted small>{t.autoReply}: {doctor.ai_auto_reply ? '✓' : '✕'}</P>
      {convos === null ? <Loading /> : convos.length === 0 ? <Empty text={t.noConvos} /> : convos.map((c) => (
        <Pressable key={c.id} onPress={() => setOpen(c)} accessibilityRole="button"
          style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
          <Avatar name={c.patient_name || '?'} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{c.patient_name || t.patient}</Text>
          </View>
          <Text style={{ color: C.muted, fontSize: 13 }}>{when(c.updated_at)}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
