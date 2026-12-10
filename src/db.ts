import * as SQLite from 'expo-sqlite';
import { daysAgoISO, todayISO } from './util';

/** Tüm veriler cihazda, bu SQLite dosyasında tutulur (internet gerekmez). */
export const db = SQLite.openDatabaseSync('wingfoil.db');

export function initDb() {
  db.execSync(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS athletes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      athlete_id INTEGER NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
      date TEXT NOT NULL,                 -- YYYY-MM-DD
      duration_min INTEGER NOT NULL,      -- elle girilen süre
      notes TEXT,
      source TEXT NOT NULL DEFAULT 'manual', -- manual | fit | garmin
      -- Garmin verisi (FIT içe aktarma veya online senkron)
      g_start_time TEXT,                  -- ISO, tekrar içe aktarmayı engellemek için
      g_duration_min REAL,
      g_distance_m REAL,
      g_avg_hr INTEGER,
      g_max_hr INTEGER,
      g_avg_speed_ms REAL,
      g_max_speed_ms REAL,
      g_calories INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_athlete_date ON sessions(athlete_id, date);
  `);
}

export type Athlete = { id: number; name: string; notes: string | null; created_at: string };
export type AthleteWithStats = Athlete & { session_count: number; total_min: number; last_date: string | null };

export type Session = {
  id: number;
  athlete_id: number;
  date: string;
  duration_min: number;
  notes: string | null;
  source: 'manual' | 'fit' | 'garmin';
  g_start_time: string | null;
  g_duration_min: number | null;
  g_distance_m: number | null;
  g_avg_hr: number | null;
  g_max_hr: number | null;
  g_avg_speed_ms: number | null;
  g_max_speed_ms: number | null;
  g_calories: number | null;
};

/** Garmin'den gelen antrenman özeti — FIT dosyası da online API de bu biçime çevrilir. */
export type GarminSummary = {
  startTime: Date;
  durationMin: number;
  distanceM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgSpeedMs: number | null;
  maxSpeedMs: number | null;
  calories: number | null;
};

// ---------- Sporcular ----------

export function listAthletes(): AthleteWithStats[] {
  return db.getAllSync<AthleteWithStats>(`
    SELECT a.*, COUNT(s.id) AS session_count,
           COALESCE(SUM(s.duration_min), 0) AS total_min,
           MAX(s.date) AS last_date
    FROM athletes a LEFT JOIN sessions s ON s.athlete_id = a.id
    GROUP BY a.id ORDER BY a.name COLLATE NOCASE`);
}

export function getAthlete(id: number): Athlete | null {
  return db.getFirstSync<Athlete>('SELECT * FROM athletes WHERE id = ?', id);
}

export function addAthlete(name: string, notes: string | null = null): number {
  return db.runSync('INSERT INTO athletes (name, notes) VALUES (?, ?)', name.trim(), notes).lastInsertRowId;
}

export function updateAthlete(id: number, name: string, notes: string | null) {
  db.runSync('UPDATE athletes SET name = ?, notes = ? WHERE id = ?', name.trim(), notes, id);
}

export function deleteAthlete(id: number) {
  db.runSync('DELETE FROM athletes WHERE id = ?', id);
}

export type AthleteStats = {
  totalMin: number;
  sessionCount: number;
  trainingDays: number;
  last30Min: number;
  last30Days: number;
  thisMonthMin: number;
};

export function getAthleteStats(athleteId: number): AthleteStats {
  const monthStart = todayISO().slice(0, 8) + '01';
  const since30 = daysAgoISO(29);
  const r = db.getFirstSync<{
    totalMin: number; sessionCount: number; trainingDays: number;
    last30Min: number; last30Days: number; thisMonthMin: number;
  }>(
    `SELECT COALESCE(SUM(duration_min),0) AS totalMin,
            COUNT(*) AS sessionCount,
            COUNT(DISTINCT date) AS trainingDays,
            COALESCE(SUM(CASE WHEN date >= ? THEN duration_min END),0) AS last30Min,
            COUNT(DISTINCT CASE WHEN date >= ? THEN date END) AS last30Days,
            COALESCE(SUM(CASE WHEN date >= ? THEN duration_min END),0) AS thisMonthMin
     FROM sessions WHERE athlete_id = ?`,
    since30, since30, monthStart, athleteId,
  );
  return r ?? { totalMin: 0, sessionCount: 0, trainingDays: 0, last30Min: 0, last30Days: 0, thisMonthMin: 0 };
}

// ---------- Antrenmanlar ----------

export function listSessions(athleteId: number): Session[] {
  return db.getAllSync<Session>(
    'SELECT * FROM sessions WHERE athlete_id = ? ORDER BY date DESC, id DESC', athleteId);
}

export function sessionsOnDate(athleteId: number, date: string): Session[] {
  return db.getAllSync<Session>(
    'SELECT * FROM sessions WHERE athlete_id = ? AND date = ? ORDER BY id', athleteId, date);
}

export function getSession(id: number): Session | null {
  return db.getFirstSync<Session>('SELECT * FROM sessions WHERE id = ?', id);
}

export type SessionInput = { date: string; durationMin: number; notes: string | null };

export function addSession(athleteId: number, s: SessionInput): number {
  return db.runSync(
    'INSERT INTO sessions (athlete_id, date, duration_min, notes) VALUES (?, ?, ?, ?)',
    athleteId, s.date, s.durationMin, s.notes,
  ).lastInsertRowId;
}

export function updateSession(id: number, s: SessionInput) {
  db.runSync('UPDATE sessions SET date = ?, duration_min = ?, notes = ? WHERE id = ?',
    s.date, s.durationMin, s.notes, id);
}

export function deleteSession(id: number) {
  db.runSync('DELETE FROM sessions WHERE id = ?', id);
}

// ---------- Garmin verisini bağlama ----------

/** Aynı aktivite daha önce içe aktarıldıysa o kaydı döndürür. */
export function findByGarminStart(athleteId: number, startTime: Date): Session | null {
  return db.getFirstSync<Session>(
    'SELECT * FROM sessions WHERE athlete_id = ? AND g_start_time = ?', athleteId, startTime.toISOString());
}

/**
 * Garmin özetini kaydeder.
 * targetSessionId verilirse elle girilmiş mevcut antrenmana eklenir,
 * verilmezse Garmin süresiyle yeni bir antrenman oluşturulur.
 * FIT içe aktarma ve ileride online senkron aynı fonksiyonu kullanır.
 */
export function saveGarminSummary(
  athleteId: number,
  date: string,
  g: GarminSummary,
  source: 'fit' | 'garmin',
  targetSessionId: number | null,
): number {
  const params = [
    g.startTime.toISOString(), g.durationMin, g.distanceM, g.avgHr, g.maxHr,
    g.avgSpeedMs, g.maxSpeedMs, g.calories,
  ];
  if (targetSessionId != null) {
    db.runSync(
      `UPDATE sessions SET g_start_time = ?, g_duration_min = ?, g_distance_m = ?, g_avg_hr = ?,
         g_max_hr = ?, g_avg_speed_ms = ?, g_max_speed_ms = ?, g_calories = ? WHERE id = ?`,
      ...params, targetSessionId,
    );
    return targetSessionId;
  }
  return db.runSync(
    `INSERT INTO sessions (athlete_id, date, duration_min, source, g_start_time, g_duration_min,
       g_distance_m, g_avg_hr, g_max_hr, g_avg_speed_ms, g_max_speed_ms, g_calories)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    athleteId, date, Math.round(g.durationMin), source, ...params,
  ).lastInsertRowId;
}
