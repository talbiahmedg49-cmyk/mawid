import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import type { Doctor } from '../../lib/types';
import { C, Empty, H1, Loading } from '../../components/ui';
import { Thread } from '../../components/Thread';

export function PatientChatScreen() {
  const { t } = useI18n();
  const { profile } = useSession();
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [doc, setDoc] = useState<Doctor | null>(null);
  const [convoId, setConvoId] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    supabase.from('doctors').select('*').eq('verified', true).order('display_name').then(({ data }) => {
      const list = (data as Doctor[]) ?? [];
      setDoctors(list);
      if (list.length) setDoc(list[0]);
    });
  }, []);

  useEffect(() => {
    setConvoId(null); setError(null);
    if (!doc || !profile) return;
    supabase.from('conversations').select('id').eq('doctor_id', doc.id).eq('patient_id', profile.id).maybeSingle()
      .then(({ data }) => setConvoId(data?.id ?? null));
  }, [doc, profile]);

  async function send(body: string): Promise<string | null> {
    if (!doc || !profile) return null;
    setError(null);
    let id = convoId;
    if (!id) {
      const { data, error } = await supabase.from('conversations')
        .insert({ doctor_id: doc.id, patient_id: profile.id, patient_name: profile.full_name }).select('id').single();
      if (error || !data) { setError(t.error); return null; }
      id = data.id as string;
      setConvoId(id);
    }
    const { error } = await supabase.from('messages').insert({ conversation_id: id, sender: 'patient', body });
    if (error) { setError(t.error); return id; }
    if (doc.ai_auto_reply) {
      // Ask the AI in the background so the patient's own message shows right away.
      setThinking(true);
      supabase.functions.invoke('ai-reply', { body: { conversation_id: id } }).then(({ error: fnError }) => {
        setThinking(false);
        if (fnError) setError(t.aiFail);
        setRefresh((n) => n + 1);
      });
    }
    return id;
  }

  if (doctors === null) return <Loading />;
  if (!doctors.length || !doc) return <View style={{ padding: 16 }}><H1>{t.tChat}</H1><Empty text={t.noDoctors} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <H1>{t.chatWith}</H1>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
          {doctors.map((d) => (
            <Pressable key={d.id} onPress={() => setDoc(d)} accessibilityRole="button" accessibilityState={{ selected: d.id === doc.id }}
              style={{ borderWidth: 1, borderRadius: 99, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center',
                borderColor: d.id === doc.id ? C.pri : C.line, backgroundColor: d.id === doc.id ? C.priSoft : C.bg }}>
              <Text style={{ color: d.id === doc.id ? C.pri : C.ink, fontWeight: d.id === doc.id ? '600' : '400' }}>{d.display_name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <Thread
        key={doc.id}
        conversationId={convoId}
        side="patient"
        intro={doc.ai_auto_reply ? t.chatHello : t.aiOff}
        placeholder={t.typeMsg}
        patientName={profile?.full_name}
        onSend={send}
        thinking={thinking}
        error={error}
        refresh={refresh}
      />
    </View>
  );
}
