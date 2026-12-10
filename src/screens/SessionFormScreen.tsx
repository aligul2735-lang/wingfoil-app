import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { addSession, deleteSession, getSession, updateSession } from '../db';
import type { Nav } from '../nav';
import { Button, Chip, colors, Field, Header, s } from '../ui';
import { daysAgoISO, formatDuration, formatKm, formatTime, isValidISODate, msToKnots, todayISO } from '../util';

export default function SessionFormScreen(props: { nav: Nav; athleteId: number; sessionId?: number }) {
  const { nav, athleteId, sessionId } = props;
  const existing = useMemo(() => (sessionId ? getSession(sessionId) : null), [sessionId]);

  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [hours, setHours] = useState(existing ? String(Math.floor(existing.duration_min / 60)) : '');
  const [minutes, setMinutes] = useState(existing ? String(existing.duration_min % 60) : '');
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const h = parseInt(hours || '0', 10);
  const m = parseInt(minutes || '0', 10);
  const totalMin = (Number.isNaN(h) ? 0 : h) * 60 + (Number.isNaN(m) ? 0 : m);
  const dateOk = isValidISODate(date);
  const canSave = dateOk && totalMin > 0 && totalMin <= 24 * 60 && !Number.isNaN(h) && !Number.isNaN(m);

  const onSave = () => {
    if (!canSave) return;
    const input = { date, durationMin: totalMin, notes: notes.trim() || null };
    if (existing) updateSession(existing.id, input);
    else addSession(athleteId, input);
    nav.pop();
  };

  const onDelete = () => {
    if (!existing) return;
    Alert.alert('Antrenmanı sil', 'Bu kayıt silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { deleteSession(existing.id); nav.pop(); } },
    ]);
  };

  return (
    <View style={s.screen}>
      <Header title={existing ? 'Antrenmanı düzenle' : 'Yeni antrenman'} onBack={nav.pop} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={[s.row, { marginBottom: 10 }]}>
            <Chip title="Bugün" active={date === todayISO()} onPress={() => setDate(todayISO())} />
            <Chip title="Dün" active={date === daysAgoISO(1)} onPress={() => setDate(daysAgoISO(1))} />
            <Chip title="2 gün önce" active={date === daysAgoISO(2)} onPress={() => setDate(daysAgoISO(2))} />
          </View>
          <Field
            label="Tarih (YYYY-AA-GG)"
            value={date}
            onChangeText={setDate}
            placeholder="2026-12-10"
            keyboardType="numbers-and-punctuation"
            style={!dateOk && date.length > 0 ? { borderColor: colors.danger } : undefined}
          />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Field label="Saat" value={hours} onChangeText={setHours} keyboardType="number-pad" placeholder="0" maxLength={2} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Dakika" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" placeholder="0" maxLength={3} />
            </View>
          </View>
          <View style={[s.row, { marginBottom: 14, flexWrap: 'wrap', rowGap: 8 }]}>
            {[30, 60, 90, 120].map((v) => (
              <Chip
                key={v}
                title={formatDuration(v)}
                active={totalMin === v}
                onPress={() => { setHours(String(Math.floor(v / 60))); setMinutes(String(v % 60)); }}
              />
            ))}
          </View>
          <Field
            label="Not (rüzgar, ekipman, çalışılan teknik...)"
            value={notes}
            onChangeText={setNotes}
            multiline
            style={{ minHeight: 90, textAlignVertical: 'top' }}
            placeholder="Ör. 18-22 knot, 5m wing, jibe çalışması"
          />

          {existing?.g_start_time ? (
            <View style={[s.card, { borderColor: colors.garmin }]}>
              <Text style={[s.cardTitle, { color: colors.garmin }]}>Garmin verisi</Text>
              <Text style={[s.muted, { marginTop: 6, lineHeight: 20 }]}>
                Başlangıç: {formatTime(new Date(existing.g_start_time))}
                {existing.g_duration_min != null ? `\nAktif süre: ${formatDuration(existing.g_duration_min)}` : ''}
                {existing.g_distance_m != null ? `\nMesafe: ${formatKm(existing.g_distance_m)}` : ''}
                {existing.g_avg_speed_ms != null ? `\nOrt. hız: ${msToKnots(existing.g_avg_speed_ms).toFixed(1)} kn` : ''}
                {existing.g_max_speed_ms != null ? `\nMaks. hız: ${msToKnots(existing.g_max_speed_ms).toFixed(1)} kn` : ''}
                {existing.g_avg_hr != null ? `\nOrt. nabız: ${existing.g_avg_hr} bpm` : ''}
                {existing.g_max_hr != null ? `\nMaks. nabız: ${existing.g_max_hr} bpm` : ''}
                {existing.g_calories != null ? `\nKalori: ${existing.g_calories} kcal` : ''}
              </Text>
            </View>
          ) : null}

          <Button title="Kaydet" onPress={onSave} disabled={!canSave} style={{ marginTop: 6 }} />
          {existing ? <Button title="Sil" variant="danger" onPress={onDelete} style={{ marginTop: 10 }} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
