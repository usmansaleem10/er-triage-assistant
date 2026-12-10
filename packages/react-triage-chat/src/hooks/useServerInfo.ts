import type { ServerInfo } from '@usmansaleem10/triage-core';
import { useEffect, useState } from 'react';
import type { TriageClient } from '../client/client';

/** Fetches provider and mode information from the server once. */
export function useServerInfo(client: TriageClient): ServerInfo | null {
  const [info, setInfo] = useState<ServerInfo | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    client.info(controller.signal).then(setInfo, () => undefined);
    return () => {
      controller.abort();
    };
  }, [client]);
  return info;
}
