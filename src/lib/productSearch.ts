import { searchRx } from '@intelligence/sources';
import type { Identity } from '@intelligence/schema';
export function debouncedSearch(onResults: (items: Identity[]) => void, onError: () => void, run = searchRx, delay = 350) {
  let timer: ReturnType<typeof setTimeout> | undefined; let controller: AbortController | undefined; let epoch = 0;
  const cancel = () => { epoch++; clearTimeout(timer); controller?.abort(); };
  return {
    cancel,
    search(query: string) {
      cancel(); onResults([]);
      if (query.trim().length < 3) return;
      const current = epoch; controller = new AbortController(); const signal = controller.signal;
      timer = setTimeout(async () => {
        try {
          const items = await run(query, (input, init) => fetch(input, { ...init, signal }));
          if (!signal.aborted && current === epoch) onResults(items);
        } catch { if (!signal.aborted && current === epoch) onError(); }
      }, delay);
    },
  };
}
