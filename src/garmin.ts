/**
 * Online Garmin senkronizasyonu — İSKELET (henüz aktif değil).
 *
 * Birden fazla sporcunun verisi için Garmin Connect Developer Program
 * "Starter" erişimi gerekiyor (şirket başvurusu + onay). Onay gelince akış:
 *
 *  1. Her sporcu bir kez Garmin hesabıyla izin verir (OAuth, Garmin tarafında).
 *  2. Garmin yeni aktiviteleri küçük bir backend'e PUSH eder
 *     (ör. Supabase Edge Function -> `garmin_activities` tablosu).
 *  3. Uygulama internet olduğunda bu backend'den sporcunun yeni aktivitelerini çeker
 *     (fetchNewActivities) ve db.saveGarminSummary ile yerel kayıtlara bağlar —
 *     FIT içe aktarmayla aynı eşleştirme mantığı.
 *
 * Uygulama bu modül olmadan da tamamen offline çalışır.
 */
import type { GarminSummary } from './db';

/** Backend hazır olunca buraya adresi yaz, ör. 'https://xxxx.supabase.co/functions/v1/garmin' */
export const GARMIN_SYNC_URL: string | null = null;

export const isGarminSyncConfigured = () => GARMIN_SYNC_URL !== null;

export type RemoteActivity = {
  activityId: string;
  summary: GarminSummary;
};

type RemoteActivityJson = {
  activityId: string;
  startTimeInSeconds: number;
  durationInSeconds: number;
  distanceInMeters?: number;
  averageHeartRateInBeatsPerMinute?: number;
  maxHeartRateInBeatsPerMinute?: number;
  averageSpeedInMetersPerSecond?: number;
  maxSpeedInMetersPerSecond?: number;
  activeKilocalories?: number;
};

export async function fetchNewActivities(garminUserId: string, sinceUnixSec: number): Promise<RemoteActivity[]> {
  if (!GARMIN_SYNC_URL) throw new Error('Garmin senkronizasyonu henüz yapılandırılmadı.');
  const res = await fetch(
    `${GARMIN_SYNC_URL}/activities?user=${encodeURIComponent(garminUserId)}&since=${sinceUnixSec}`,
  );
  if (!res.ok) throw new Error(`Garmin sunucusu hata döndürdü (${res.status}).`);
  const items = (await res.json()) as RemoteActivityJson[];
  return items.map((a) => ({
    activityId: a.activityId,
    summary: {
      startTime: new Date(a.startTimeInSeconds * 1000),
      durationMin: a.durationInSeconds / 60,
      distanceM: a.distanceInMeters ?? null,
      avgHr: a.averageHeartRateInBeatsPerMinute ?? null,
      maxHr: a.maxHeartRateInBeatsPerMinute ?? null,
      avgSpeedMs: a.averageSpeedInMetersPerSecond ?? null,
      maxSpeedMs: a.maxSpeedInMetersPerSecond ?? null,
      calories: a.activeKilocalories ?? null,
    },
  }));
}
