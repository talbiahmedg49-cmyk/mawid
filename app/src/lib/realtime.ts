import { useEffect, useRef } from 'react';
import { supabase } from './supabase';

/** Calls `onChange` whenever rows of `table` matching `filter` (e.g. "doctor_id=eq.123") change. */
export function useRealtime(table: string, filter: string | null, onChange: () => void) {
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    if (!filter) return;
    const channel = supabase
      .channel(`${table}:${filter}`)
      .on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => cb.current())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [table, filter]);
}
