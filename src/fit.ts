/**
 * Minimal FIT (Garmin) dosya okuyucu — dış bağımlılık yok.
 * Sadece "session" mesajını (global no 18) okur: antrenman özetini verir.
 * FIT formatı: https://developer.garmin.com/fit/protocol/
 */

// 1989-12-31T00:00:00Z (FIT epoch) — Unix saniyesi cinsinden
const FIT_EPOCH_OFFSET = 631065600;
const MESG_SESSION = 18;

export type FitSession = {
  startTime: Date;
  elapsedSec: number | null; // toplam geçen süre (duraklamalar dahil)
  timerSec: number | null; // aktif süre
  distanceM: number | null;
  calories: number | null;
  avgSpeedMs: number | null;
  maxSpeedMs: number | null;
  avgHr: number | null;
  maxHr: number | null;
};

export class FitParseError extends Error {}

type FieldDef = { num: number; size: number; baseType: number };
type Def = { littleEndian: boolean; globalNum: number; fields: FieldDef[]; devSize: number };

function readValue(view: DataView, off: number, size: number, baseType: number, le: boolean): number | null {
  const t = baseType & 0x1f;
  switch (t) {
    case 0x00: // enum
    case 0x02: // uint8
    case 0x0d: // byte
    case 0x0a: { // uint8z
      if (size !== 1) return null;
      const v = view.getUint8(off);
      return (t === 0x0a ? v === 0 : v === 0xff) ? null : v;
    }
    case 0x01: {
      if (size !== 1) return null;
      const v = view.getInt8(off);
      return v === 0x7f ? null : v;
    }
    case 0x03: {
      if (size !== 2) return null;
      const v = view.getInt16(off, le);
      return v === 0x7fff ? null : v;
    }
    case 0x04: // uint16
    case 0x0b: { // uint16z
      if (size !== 2) return null;
      const v = view.getUint16(off, le);
      return (t === 0x0b ? v === 0 : v === 0xffff) ? null : v;
    }
    case 0x05: {
      if (size !== 4) return null;
      const v = view.getInt32(off, le);
      return v === 0x7fffffff ? null : v;
    }
    case 0x06: // uint32
    case 0x0c: { // uint32z
      if (size !== 4) return null;
      const v = view.getUint32(off, le);
      return (t === 0x0c ? v === 0 : v === 0xffffffff) ? null : v;
    }
    case 0x08: {
      if (size !== 4) return null;
      const v = view.getFloat32(off, le);
      return Number.isFinite(v) ? v : null;
    }
    case 0x09: {
      if (size !== 8) return null;
      const v = view.getFloat64(off, le);
      return Number.isFinite(v) ? v : null;
    }
    default:
      return null; // string, 64-bit tamsayılar: burada gerekmiyor
  }
}

function scaled(v: number | null | undefined, scale: number): number | null {
  return v == null ? null : v / scale;
}

function toSession(v: Record<number, number | null>): FitSession | null {
  const start = v[2] ?? v[253]; // start_time, yoksa timestamp
  if (start == null) return null;
  return {
    startTime: new Date((start + FIT_EPOCH_OFFSET) * 1000),
    elapsedSec: scaled(v[7], 1000),
    timerSec: scaled(v[8], 1000),
    distanceM: scaled(v[9], 100),
    calories: v[11] ?? null,
    avgSpeedMs: scaled(v[124] ?? v[14], 1000), // enhanced_avg_speed ?? avg_speed
    maxSpeedMs: scaled(v[125] ?? v[15], 1000), // enhanced_max_speed ?? max_speed
    avgHr: v[16] ?? null,
    maxHr: v[17] ?? null,
  };
}

export function parseFitSessions(bytes: Uint8Array): FitSession[] {
  if (bytes.length < 12) throw new FitParseError('Dosya geçerli bir FIT dosyası değil (çok kısa).');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerSize = view.getUint8(0);
  const sig = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if ((headerSize !== 12 && headerSize !== 14) || sig !== '.FIT') {
    throw new FitParseError('Dosya geçerli bir FIT dosyası değil.');
  }
  const dataSize = view.getUint32(4, true);
  const end = Math.min(headerSize + dataSize, bytes.length);

  const defs = new Map<number, Def>();
  const sessions: FitSession[] = [];
  let pos = headerSize;

  const readData = (def: Def) => {
    const values: Record<number, number | null> = {};
    for (const f of def.fields) {
      values[f.num] = readValue(view, pos, f.size, f.baseType, def.littleEndian);
      pos += f.size;
    }
    pos += def.devSize;
    if (def.globalNum === MESG_SESSION) {
      const s = toSession(values);
      if (s) sessions.push(s);
    }
  };

  try {
    while (pos < end) {
      const h = view.getUint8(pos++);
      if (h & 0x80) {
        // Sıkıştırılmış zaman damgalı veri mesajı
        const def = defs.get((h >> 5) & 0x03);
        if (!def) throw new FitParseError('Bozuk FIT dosyası (tanımsız mesaj).');
        readData(def);
      } else if (h & 0x40) {
        // Tanım mesajı
        const hasDev = (h & 0x20) !== 0;
        pos++; // reserved
        const le = view.getUint8(pos++) === 0;
        const globalNum = view.getUint16(pos, le);
        pos += 2;
        const n = view.getUint8(pos++);
        const fields: FieldDef[] = [];
        for (let i = 0; i < n; i++) {
          fields.push({ num: view.getUint8(pos), size: view.getUint8(pos + 1), baseType: view.getUint8(pos + 2) });
          pos += 3;
        }
        let devSize = 0;
        if (hasDev) {
          const nd = view.getUint8(pos++);
          for (let i = 0; i < nd; i++) {
            devSize += view.getUint8(pos + 1);
            pos += 3;
          }
        }
        defs.set(h & 0x0f, { littleEndian: le, globalNum, fields, devSize });
      } else {
        const def = defs.get(h & 0x0f);
        if (!def) throw new FitParseError('Bozuk FIT dosyası (tanımsız mesaj).');
        readData(def);
      }
    }
  } catch (e) {
    if (e instanceof FitParseError) throw e;
    throw new FitParseError('FIT dosyası okunamadı (dosya eksik veya bozuk).');
  }
  return sessions;
}
