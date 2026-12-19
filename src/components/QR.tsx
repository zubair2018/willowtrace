'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function QR({ text, size = 180 }: { text: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(text, { margin: 1, width: size * 2 }).then((u) => { if (alive) setSrc(u); }).catch(() => {});
    return () => { alive = false; };
  }, [text, size]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={text} width={size} height={size} className="mx-auto" /> : <div style={{ width: size, height: size }} />;
}
