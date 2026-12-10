import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { findByGarminStart, GarminSummary, saveGarminSummary, Session, sessionsOnDate } from '../db';
import { FitParseError, parseFitSessions } from '../fit';
import type { Nav } from '../nav';
import { Button, colors, Header, s } from '../ui';
import { formatDateTR, formatDuration, formatKm, formatTime, msToKnots, toISODate } from '../util';

function base64ToBytes(b64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = lookup[clean.charCodeAt(i)];
    const b = lookup[clean.charCodeAt(i + 1)];
    const c = lookup[clean.charCodeAt(i + 2)];
    const d = lookup[clean.charCodeAt(i + 3)];
    out[o++] = (a << 2) | (b >> 4);
    if (i + 2 < clean.length) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (i + 3 < clean.length) out[o++] = ((c & 3) << 6) | d;
  }
  return out.subarray(0, o);
}

/** Seçilen dosyayı ek paket kullanmadan okur (fetch + FileReader). */
async function readBytes(uri: string): Promise<Uint8Array> {
  const res = await fetch(uri);
  try {
    return new Uint8Array(await res.clone().arrayBuffer());
  } catch {
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return base64ToBytes(dataUrl.slice(dataUrl.indexOf(',') + 1));
  }
}

type Parsed = { summary: GarminSummary; date: string; fileName: string; extraSessions: number };

export default function FitImportScreen({ nav, athleteId }: { nav: Nav; athleteId: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [sameDay, setSameDay] = useState<Session[]>([]);
  const [duplicate, setDuplicate] = useState<Session | null>(null);

  const pick = async () => {
    setError(null);
    setParsed(null);
    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.length) return;
    const asset = res.assets[0];
    setBusy(true);
    try {
      const sessions = parseFitSessions(await readBytes(asset.uri));
      if (sessions.length === 0) throw new FitParseError('Bu dosyada antrenman özeti (session) bulunamadı.');
      const f = sessions[0];
      const summary: GarminSummary = {
        startTime: f.startTime,
        durationMin: (f.timerSec ?? f.elapsedSec ?? 0) / 60,
        distanceM: f.distanceM,
        avgHr: f.avgHr,
        maxHr: f.maxHr,
        avgSpeedMs: f.avgSpeedMs,
        maxSpeedMs: f.maxSpeedMs,
        calories: f.calories,
      };
      const date = toISODate(f.startTime);
      setParsed({ summary, date, fileName: asset.name, extraSessions: sessions.length - 1 });
      setDuplicate(findByGarminStart(athleteId, f.startTime));
      setSameDay(sessionsOnDate(athleteId, date).filter((x) => !x.g_start_time));
    } catch (e) {
      setError(e instanceof FitParseError ? e.message : 'Dosya okunamadı. .FIT uzantılı bir Garmin aktivite dosyası seç.');
    } finally {
      setBusy(false);
    }
  };

  const save = (targetId: number | null) => {
    if (!parsed) return;
    saveGarminSummary(athleteId, parsed.date, parsed.summary, 'fit', targetId);
    nav.pop();
  };

  const g = parsed?.summary;

  return (
    <View style={s.screen}>
      <Header title="Garmin .FIT içe aktar" onBack={nav.pop} />
      <ScrollView contentContainerStyle={s.content}>
        <Text style={[s.muted, { lineHeight: 20, marginBottom: 14 }]}>
          Saati bilgisayara USB ile bağla, GARMIN/Activity klasöründeki .FIT dosyasını telefona aktar
          (veya Garmin Connect'ten "Orijinal dosyayı dışa aktar"), sonra buradan seç. İnternet gerekmez.
        </Text>
        <Button title={parsed ? 'Başka dosya seç' : 'Dosya seç'} variant={parsed ? 'secondary' : 'primary'} onPress={pick} />

        {busy ? <ActivityIndicator style={{ marginTop: 24 }} color={colors.primary} /> : null}
        {error ? <Text style={{ color: colors.danger, marginTop: 16 }}>{error}</Text> : null}

        {parsed && g ? (
          <View style={{ marginTop: 18 }}>
            <View style={[s.card, { borderColor: colors.garmin }]}>
              <Text style={s.cardTitle}>
                {formatDateTR(parsed.date)} · {formatTime(g.startTime)}
              </Text>
              <Text style={[s.muted, { marginTop: 6, lineHeight: 20 }]}>
                Süre: {formatDuration(g.durationMin)}
                {g.distanceM != null ? `\nMesafe: ${formatKm(g.distanceM)}` : ''}
                {g.maxSpeedMs != null ? `\nMaks. hız: ${msToKnots(g.maxSpeedMs).toFixed(1)} kn` : ''}
                {g.avgHr != null ? `\nOrt./maks. nabız: ${g.avgHr}${g.maxHr != null ? ` / ${g.maxHr}` : ''} bpm` : ''}
                {g.calories != null ? `\nKalori: ${g.calories} kcal` : ''}
              </Text>
              <Text style={[s.muted, { marginTop: 6, fontSize: 11 }]}>{parsed.fileName}</Text>
              {parsed.extraSessions > 0 ? (
                <Text style={[s.muted, { marginTop: 4, fontSize: 11 }]}>
                  Dosyada {parsed.extraSessions + 1} bölüm var, ilki alındı.
                </Text>
              ) : null}
            </View>

            {duplicate ? (
              <Text style={{ color: colors.danger, marginBottom: 12 }}>
                Bu aktivite bu sporcu için zaten içe aktarılmış ({formatDateTR(duplicate.date)}).
              </Text>
            ) : (
              <>
                {sameDay.length > 0 ? (
                  <>
                    <Text style={s.sectionTitle}>Aynı gün elle girilmiş antrenmana ekle</Text>
                    {sameDay.map((x) => (
                      <View key={x.id} style={s.card}>
                        <Text style={s.cardTitle}>{formatDuration(x.duration_min)}</Text>
                        {x.notes ? <Text style={s.muted} numberOfLines={2}>{x.notes}</Text> : null}
                        <Button title="Bu kayda ekle" onPress={() => save(x.id)} style={{ marginTop: 10 }} />
                      </View>
                    ))}
                  </>
                ) : null}
                <Button
                  title="Yeni antrenman olarak kaydet"
                  variant={sameDay.length > 0 ? 'secondary' : 'primary'}
                  onPress={() => save(null)}
                  style={{ marginTop: 8 }}
                />
              </>
            )}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
