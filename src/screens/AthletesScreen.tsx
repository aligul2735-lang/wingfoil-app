import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { addAthlete, AthleteWithStats, deleteAthlete, listAthletes } from '../db';
import type { Nav } from '../nav';
import { Button, Field, Header, s } from '../ui';
import { formatDateTR, formatDuration } from '../util';

export default function AthletesScreen({ nav }: { nav: Nav }) {
  const [athletes, setAthletes] = useState<AthleteWithStats[]>(() => listAthletes());
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);

  const reload = useCallback(() => setAthletes(listAthletes()), []);

  const onAdd = () => {
    if (!name.trim()) return;
    addAthlete(name);
    setName('');
    setAdding(false);
    reload();
  };

  const onLongPress = (a: AthleteWithStats) => {
    Alert.alert(a.name, 'Bu sporcuyu ve tüm antrenman kayıtlarını silmek istiyor musun?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => { deleteAthlete(a.id); reload(); } },
    ]);
  };

  return (
    <View style={s.screen}>
      <Header
        title="Sporcular"
        right={
          <Text style={{ color: '#0A7EA4', fontWeight: '700', fontSize: 16 }} onPress={() => setAdding((v) => !v)}>
            {adding ? 'Kapat' : '+ Ekle'}
          </Text>
        }
      />
      <FlatList
        contentContainerStyle={s.content}
        data={athletes}
        keyExtractor={(a) => String(a.id)}
        ListHeaderComponent={
          adding ? (
            <View style={[s.card, { marginBottom: 16 }]}>
              <Field label="Sporcu adı" value={name} onChangeText={setName} placeholder="Ör. Deniz Yılmaz" autoFocus onSubmitEditing={onAdd} />
              <Button title="Kaydet" onPress={onAdd} disabled={!name.trim()} />
            </View>
          ) : null
        }
        ListEmptyComponent={
          !adding ? <Text style={s.empty}>Henüz sporcu yok.{'\n'}Sağ üstten "+ Ekle" ile başla.</Text> : null
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
            onPress={() => nav.push({ name: 'athlete', athleteId: item.id })}
            onLongPress={() => onLongPress(item)}
          >
            <Text style={s.cardTitle}>{item.name}</Text>
            <Text style={[s.muted, { marginTop: 4 }]}>
              {item.session_count} antrenman · {formatDuration(item.total_min)}
              {item.last_date ? ` · son: ${formatDateTR(item.last_date)}` : ''}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}
