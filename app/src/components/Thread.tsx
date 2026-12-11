import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { supabase } from '../lib/supabase';
import { useI18n } from '../lib/i18n';
import { useRealtime } from '../lib/realtime';
import { fmtClock } from '../lib/dates';
import type { Message } from '../lib/types';
import { Banner, C, Icon, Loading } from './ui';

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
  const { t, lang, rtl } = useI18n();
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
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.page }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 10 }}
        onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
        {intro && <Bubble mine={false} ai label={t.aiTag} text={intro} />}
        {msgs === null ? <Loading /> : msgs.map((m) => {
          const mine = m.sender === side || (side === 'doctor' && m.sender === 'ai');
          return <Bubble key={m.id} mine={mine} ai={m.sender === 'ai'} label={`${who(m)} · ${fmtClock(m.created_at, lang)}`} text={m.body} />;
        })}
        {thinking && <Bubble mine={false} ai label={t.aiTag} text={t.aiTyping} />}
        {error && <Banner kind="error" text={error} />}
      </ScrollView>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, paddingHorizontal: 12, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.bg }}>
        <TextInput value={text} onChangeText={setText} placeholder={placeholder} placeholderTextColor="#8a98a6"
          onSubmitEditing={send} returnKeyType="send" maxLength={2000} accessibilityLabel={placeholder}
          style={{ flex: 1, backgroundColor: C.soft, borderRadius: 24, paddingHorizontal: 16, fontSize: 16, minHeight: 48, color: C.ink, outlineStyle: 'none' } as never} />
        <Pressable onPress={send} disabled={!text.trim() || sending} accessibilityRole="button" accessibilityLabel={t.send}
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.pri, alignItems: 'center', justifyContent: 'center', opacity: !text.trim() || sending ? 0.45 : 1 }}>
          {sending ? <ActivityIndicator color="#fff" /> : <Icon name={rtl ? 'arrow-back' : 'arrow-forward'} size={22} color="#fff" />}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ mine, ai, label, text }: { mine: boolean; ai?: boolean; label: string; text: string }) {
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%', flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
      {!mine && (
        <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: ai ? C.okSoft : C.priSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={ai ? 'sparkles' : 'person'} size={16} color={ai ? C.ok : C.pri} />
        </View>
      )}
      <View style={{ flexShrink: 1, backgroundColor: mine ? C.pri : C.bg, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10,
        borderWidth: mine ? 0 : 1, borderColor: C.line, borderBottomEndRadius: mine ? 6 : 20, borderBottomStartRadius: mine ? 20 : 6 }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: mine ? '#dfe8ff' : ai ? C.ok : C.muted, marginBottom: 3 }}>{label}</Text>
        <Text style={{ fontSize: 16, lineHeight: 22, color: mine ? '#fff' : C.ink }}>{text}</Text>
      </View>
    </View>
  );
}
