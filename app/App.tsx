import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import type { Session } from '@supabase/supabase-js';

import { supabase, isConfigured } from './src/lib/supabase';
import { DICTS, I18nContext, useI18n } from './src/lib/i18n';
import { SessionContext, useSession } from './src/lib/session';
import type { Doctor, Lang, Profile } from './src/lib/types';
import { C, Loading } from './src/components/ui';
import { LangPicker } from './src/components/LangPicker';
import { AuthScreen } from './src/screens/AuthScreen';
import { DoctorsScreen } from './src/screens/patient/DoctorsScreen';
import { MyVisitsScreen } from './src/screens/patient/MyVisitsScreen';
import { PatientChatScreen } from './src/screens/patient/PatientChatScreen';
import { ScheduleScreen } from './src/screens/doctor/ScheduleScreen';
import { InboxScreen } from './src/screens/doctor/InboxScreen';
import { DoctorSettings, PatientSettings } from './src/screens/SettingsScreen';

const isLang = (v: unknown): v is Lang => v === 'fr' || v === 'ar' || v === 'en';

export default function App() {
  const deviceLang = getLocales()[0]?.languageCode;
  const [lang, setLangState] = useState<Lang>(isLang(deviceLang) ? deviceLang : 'fr');
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [booting, setBooting] = useState(true);

  // Remembered language
  useEffect(() => {
    AsyncStorage.getItem('mawid-lang').then((v) => { if (isLang(v)) setLangState(v); }).catch(() => {});
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem('mawid-lang', l).catch(() => {});
    if (profile) supabase.from('profiles').update({ lang: l }).eq('id', profile.id).then(() => {});
  }, [profile]);

  const loadUser = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); setDoctor(null); return; }
    const { data: p } = await supabase.from('profiles').select('*').eq('id', s.user.id).single();
    setProfile((p as Profile) ?? null);
    if (p?.role === 'doctor') {
      const { data: d } = await supabase.from('doctors').select('*').eq('id', s.user.id).maybeSingle();
      setDoctor((d as Doctor) ?? null);
    } else setDoctor(null);
  }, []);

  useEffect(() => {
    if (!isConfigured) { setBooting(false); return; }
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadUser(data.session);
      setBooting(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      loadUser(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadUser]);

  const i18n = useMemo(() => ({ lang, t: DICTS[lang], rtl: lang === 'ar', setLang }), [lang, setLang]);
  const sessionCtx = useMemo(() => ({ session, profile, doctor, reload: () => loadUser(session) }), [session, profile, doctor, loadUser]);

  return (
    <SafeAreaProvider>
      <I18nContext.Provider value={i18n}>
        <SessionContext.Provider value={sessionCtx}>
          <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, direction: i18n.rtl ? 'rtl' : 'ltr' }} edges={['top', 'left', 'right']}>
            <StatusBar style="dark" />
            {booting ? <Loading /> : !session ? <AuthScreen /> : !profile ? <Loading /> : <Main />}
          </SafeAreaView>
        </SessionContext.Provider>
      </I18nContext.Provider>
    </SafeAreaProvider>
  );
}

type Tab = 'doctors' | 'mine' | 'chat' | 'settings' | 'schedule' | 'inbox';

function Main() {
  const { profile, doctor } = useSession();
  const { t } = useI18n();
  const isDoctor = profile?.role === 'doctor';
  const [tab, setTab] = useState<Tab>(isDoctor ? 'schedule' : 'doctors');
  const [notice, setNotice] = useState<string | null>(null);

  if (isDoctor && !doctor) return <DoctorSettings setup />;

  const tabs: [Tab, string][] = isDoctor
    ? [['schedule', t.tSchedule], ['inbox', t.tInbox], ['settings', t.tSettings]]
    : [['doctors', t.tDoctors], ['mine', t.tMine], ['chat', t.tChat], ['settings', t.tSettings]];

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: C.pri, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 18, lineHeight: 20 }}>+</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '700', color: C.ink }}>{t.appName}</Text>
        </View>
        <LangPicker />
      </View>

      <View style={{ flex: 1 }}>
        {tab === 'doctors' && <DoctorsScreen onBooked={() => { setNotice(t.booked); setTab('mine'); }} />}
        {tab === 'mine' && <MyVisitsScreen notice={notice} />}
        {tab === 'chat' && <PatientChatScreen />}
        {tab === 'schedule' && <ScheduleScreen />}
        {tab === 'inbox' && <InboxScreen />}
        {tab === 'settings' && (isDoctor ? <DoctorSettings /> : <PatientSettings />)}
      </View>

      <SafeAreaView edges={['bottom']} style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.line, backgroundColor: C.bg }}>
        {tabs.map(([key, label]) => (
          <Pressable key={key} onPress={() => { setTab(key); if (key !== 'mine') setNotice(null); }}
            accessibilityRole="tab" accessibilityState={{ selected: tab === key }}
            style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 24, height: 3, borderRadius: 2, marginBottom: 6, backgroundColor: tab === key ? C.pri : 'transparent' }} />
            <Text style={{ fontSize: 13, fontWeight: tab === key ? '700' : '500', color: tab === key ? C.pri : C.muted }}>{label}</Text>
          </Pressable>
        ))}
      </SafeAreaView>
    </View>
  );
}
