'use client';
import { useEffect, useRef, useState } from 'react';

export default function Scanner({ onScan }: { onScan: (text: string) => void }) {
  const [err, setErr] = useState('');
  const done = useRef(false);

  useEffect(() => {
    let scanner: any;
    let cancelled = false;
    (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled) return;
        scanner = new Html5Qrcode('wt-scanner');
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (text: string) => { if (!done.current) { done.current = true; onScan(text); } },
          () => {}
        );
      } catch (e: any) {
        setErr(String(e?.message ?? e));
      }
    })();
    return () => {
      cancelled = true;
      if (scanner) scanner.stop().then(() => scanner.clear()).catch(() => {});
    };
  }, [onScan]);

  return (
    <div>
      <div id="wt-scanner" className="overflow-hidden rounded-xl bg-black" style={{ minHeight: 280 }} />
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
    </div>
  );
}
