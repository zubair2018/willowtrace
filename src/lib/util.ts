export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function randomChars(n: number): string {
  const bytes = new Uint8Array(n);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes).map((b) => ALPHABET[b % ALPHABET.length]).join('');
}
export const genBatchCode = (year = new Date().getFullYear()) => `WT-${year}-${randomChars(6)}`;
export const genBatCode = () => `WB-${randomChars(8)}`;

export const today = () => new Date().toLocaleDateString('en-CA');
export const nowIso = () => new Date().toISOString();
export const money = (n: number) => '₹' + Math.round(n || 0).toLocaleString('en-IN');

export function appOrigin(): string {
  const env = process.env.NEXT_PUBLIC_APP_URL;
  if (env) return env.replace(/\/$/, '');
  return typeof window !== 'undefined' ? window.location.origin : '';
}
export const batchQrText = (code: string) => `${appOrigin()}/scan?code=${code}`;
export const batQrText = (code: string) => `${appOrigin()}/verify/${code}`;

export const CODE_RE = /(WT-\d{4}-[A-Z0-9]{6}|WT-\d{4}-DEMO\d{2}|WB-[A-Z0-9]{8})/i;
