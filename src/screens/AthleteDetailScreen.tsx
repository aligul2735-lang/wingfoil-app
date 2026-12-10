import React, { useMemo } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { deleteAthlete, getAthlete, getAthleteStats, listSessions, Session } from '../db';
import type { Nav } from '../nav';
import { Button, colors, Header, s, Stat } from '../ui';
import { formatDateTR, formatDuration, formatKm, msToKnots, weekdayTR } from '../util';

export function GarminLine({ session }: { session: Session }) {
  if (!session.g_start_time) return null;
  const parts: string[] = [];
  if (session.g_duration_min != null) parts.push(formatDuration(session.g_duration_min));
  if (session.g_distance_m != null) parts.push(formatKm(session.g_distance_m));
  if (session.g_max_speed_ms != null) parts.push(`maks ${msToKnots(session.g_max_speed_ms).toFixed(1)} kn`);
  if (session.g_avg_hr != null) parts.push(`ort ${session.g_avg_hr} bpm`);
  return (
    <View style={s.badge}>
      <Text style={s.badgeText}>GARMIN · {parts.join(' · ')}</Text>
    </View>
  );
}

export default function AthleteDetailScreen({ nav, athleteId }: { nav: Nav; athleteId: number }) {
  const athlete = useMemo(() => getAthlete(athleteId), [athleteId]);
  const stats = useMemo(() => getAthleteStats(athleteId), [athleteId]);
  const sessions = useMemo(() => listSessions(athleteId), [athleteId]);

  if (!athlete) {
    return (
      <View style={s.screen}>
        <Header title="Sporcu" onBack={nav.pop} />
        <Text style={s.empty}>Sporcu bulunamadı.</Text>
      </View>
    );
  }

  const onDelete = () => {
    Alert.alert(athlete.name, 'Sporcu ve tüm antrenmanları silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { deleteAthlete(athlete.id); nav.pop(); } },
    ]);
  };

  return (
    <View style={s.screen}>
      <Header
        title={athlete.name}
        onBack={nav.pop}
        right={<Text style={{ color: colors.danger, fontWeight: '600' }} onPress={onDelete}>Sil</Text>}
      />
      <FlatList
        contentContainerStyle={s.content}
        data={sessions}
        keyExtractor={(x) => String(x.id)}
        ListHeaderComponent={
          <View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <Stat label="Toplam süre" value={formatDuration(stats.totalMin)} sub={`${stats.sessionCount} antrenman`} />
              <Stat label="Antrenman günü" value={String(stats.trainingDays)} />
              <Stat label="Son 30 gün" value={formatDuration(stats.last30Min)} sub={`${stats.last30Days} gün`} />
              <Stat label="Bu ay" value={formatDuration(stats.thisMonthMin)} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <Button
                title="+ Antrenman"
                style={{ flex: 1 }}
                onPress={() => nav.push({ name: 'sessionForm', athleteId })}
              />
              <Button
                title="Garmin .FIT"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => nav.push({ name: 'fitImport', athleteId })}
              />
            </View>
            <Text style={s.sectionTitle}>Antrenmanlar</Text>
          </View>
        }
        ListEmptyComponent={<Text style={s.empty}>Henüz antrenman kaydı yok.</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
            onPress={() => nav.push({ name: 'sessionForm', athleteId, sessionId: item.id })}
          >
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={s.cardTitle}>
                {formatDateTR(item.date)} <Text style={s.muted}>{weekdayTR(item.date)}</Text>
              </Text>
              <Text style={[s.cardTitle, { color: colors.primaryDark }]}>{formatDuration(item.duration_min)}</Text>
            </View>
            {item.notes ? <Text style={[s.muted, { marginTop: 4 }]} numberOfLines={2}>{item.notes}</Text> : null}
            <GarminLine session={item} />
          </Pressable>
        )}
      />
    </View>
  );
}
