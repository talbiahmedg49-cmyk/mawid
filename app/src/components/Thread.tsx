import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { supabase } from '../lib/supabase';
import { useI18n } from '../lib/i18n';
import { useRealtime } from '../lib/realtime';
import { fmtClock } from '../lib/dates';
import type { Message } from '../lib/types';
import { Banner, Button, C, Loading } from './ui';

type Props = {
  conversationId: string | null; // null until the first message creates the conversation
  side: 'patient' | 'doctor';
  intro?: string;
  placeholder: string;
  patientName?: string;
  /** Sends a message; returns the conversation id it was saved in. */
  onSend: (text: string) => Promise<string | null>;
  thinking?: boolean;
  error?: string | null;
  /** Change this number to force a reload (e.g. after the AI answered). */
  refresh?: number;
};

export function Thread({ conversationId, side, intro, placeholder, patientName, onSend, thinking, error, refresh }: Props) {
  const { t, lang } = useI18n();
  const [msgs, setMsgs] = useState<Message[] | null>(conversationId ? null : []);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);

  const loadFor = async (id: string | null) => {
    if (!id) { setMsgs([]); return; }
    const { data } = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at');
    setMsgs((data as Message[]) ?? []);
  };
  const load = useCallback(() => loadFor(conversationId), [conversationId, refresh]);
  useEffect(() => { load(); }, [load]);
  useRealtime('messages', conversationId ? `conversation_id=eq.${conversationId}` : null, load);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setText('');
    const id = await onSend(body);
    setSending(false);
    loadFor(id);
  }

  const who = (m: Message) => (m.sender === 'ai' ? t.aiTag : m.sender === 'doctor' ? t.drTag : patientName || t.patient);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 8 }}
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
        {intro && <Bubble mine={false} label={t.aiTag} text={intro} />}
        {msgs === null ? <Loading /> : msgs.map((m) => {
          const mine = m.sender === side || (side === 'doctor' && m.sender === 'ai');
          return <Bubble key={m.id} mine={mine} label={`${who(m)} · ${fmtClock(m.created_at, lang)}`} text={m.body} />;
        })}
        {thinking && <Bubble mine={false} label={t.aiTag} text={t.aiTyping} />}
        {error && <Banner kind="error" text={error} />}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.bg }}>
        <TextInput value={text} onChangeText={setText} placeholder={placeholder} placeholderTextColor={C.muted}
          onSubmitEditing={send} returnKeyType="send" maxLength={2000} accessibilityLabel={placeholder}
          style={{ flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 22, paddingHorizontal: 14, fontSize: 16, minHeight: 44, color: C.ink }} />
        <Button label={t.send} onPress={send} busy={sending} disabled={!text.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ mine, label, text }: { mine: boolean; label: string; text: string }) {
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', backgroundColor: mine ? C.pri : C.soft,
      borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: mine ? '#dfe8ff' : C.muted, marginBottom: 2 }}>{label}</Text>
      <Text style={{ fontSize: 16, lineHeight: 22, color: mine ? '#fff' : C.ink }}>{text}</Text>
    </View>
  );
}
