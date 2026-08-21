import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Subscribes to Postgres change events on one or more tables and calls
 * `onChange` whenever any of them fire — used instead of polling so
 * requests/payments/notifications/services/resources update live without a
 * manual refresh. One hook, used consistently everywhere realtime is
 * needed, so subscription/cleanup logic isn't duplicated per page.
 *
 * Each call gets its own uniquely-named channel and is torn down
 * (`supabase.removeChannel`) on unmount or when the table list/filter
 * changes, so remounts and navigations never leave stale listeners behind.
 */
export function useRealtimeRefresh(
  tables: string[],
  onChange: () => void,
  options?: { filter?: string; enabled?: boolean },
) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const enabled = options?.enabled ?? true;
  const filter = options?.filter;
  const tableKey = tables.join(",");

  useEffect(() => {
    if (!enabled || tables.length === 0) return;

    const channelName = `rt-${tableKey}-${filter ?? "all"}-${Math.random().toString(36).slice(2, 9)}`;
    let channel = supabase.channel(channelName);

    for (const table of tableKey.split(",")) {
      channel = channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          ...(filter ? { filter } : {}),
        },
        () => onChangeRef.current(),
      );
    }

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableKey, filter, enabled]);
}
