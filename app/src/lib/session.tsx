import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Doctor, Profile } from './types';

type SessionCtx = {
  session: Session | null;
  profile: Profile | null;
  doctor: Doctor | null; // the signed-in doctor's own listing, if any
  reload: () => Promise<void>;
};
export const SessionContext = createContext<SessionCtx>({ session: null, profile: null, doctor: null, reload: async () => {} });
export const useSession = () => useContext(SessionContext);
