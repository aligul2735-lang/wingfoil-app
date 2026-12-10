import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

export const colors = {
  bg: '#F3F7FA',
  card: '#FFFFFF',
  primary: '#0A7EA4',
  primaryDark: '#075E7A',
  accent: '#FF8A3D',
  text: '#10212B',
  muted: '#62737F',
  border: '#DCE5EB',
  danger: '#C8372D',
  garmin: '#007CC3',
};

export function Header(props: { title: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={s.header}>
      {props.onBack ? (
        <Pressable onPress={props.onBack} hitSlop={12} style={s.headerSide}>
          <Text style={s.back}>‹ Geri</Text>
        </Pressable>
      ) : (
        <View style={s.headerSide} />
      )}
      <Text style={s.headerTitle} numberOfLines={1}>{props.title}</Text>
      <View style={[s.headerSide, { alignItems: 'flex-end' }]}>{props.right}</View>
    </View>
  );
}

export function Button(props: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const v = props.variant ?? 'primary';
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      style={({ pressed }) => [
        s.btn,
        v === 'primary' && { backgroundColor: colors.primary },
        v === 'secondary' && { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary },
        v === 'danger' && { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.danger },
        (pressed || props.disabled) && { opacity: 0.6 },
        props.style,
      ]}
    >
      <Text
        style={[
          s.btnText,
          v === 'secondary' && { color: colors.primary },
          v === 'danger' && { color: colors.danger },
        ]}
      >
        {props.title}
      </Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={[s.input, style]} {...rest} />
    </View>
  );
}

export function Chip(props: { title: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} style={[s.chip, props.active && s.chipActive]}>
      <Text style={[s.chipText, props.active && { color: '#fff' }]}>{props.title}</Text>
    </Pressable>
  );
}

export function Stat(props: { label: string; value: string; sub?: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{props.value}</Text>
      <Text style={s.statLabel}>{props.label}</Text>
      {props.sub ? <Text style={s.statSub}>{props.sub}</Text> : null}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  header: {
    height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12,
    backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerSide: { width: 80 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.text },
  back: { fontSize: 16, color: colors.primary, fontWeight: '600' },
  btn: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  label: { fontSize: 13, color: colors.muted, marginBottom: 6, fontWeight: '600' },
  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.text,
  },
  card: {
    backgroundColor: colors.card, borderRadius: 12, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: colors.border,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 13 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 18, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center' },
  chip: {
    paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1,
    borderColor: colors.primary, marginRight: 8,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.primary, fontWeight: '600', fontSize: 13 },
  stat: {
    flexBasis: '48%', flexGrow: 1, backgroundColor: colors.card, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: colors.border,
  },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.primaryDark },
  statLabel: { fontSize: 12, color: colors.muted, marginTop: 2, fontWeight: '600' },
  statSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  badge: {
    alignSelf: 'flex-start', backgroundColor: '#E5F2FA', borderRadius: 6,
    paddingHorizontal: 6, paddingVertical: 2, marginTop: 6,
  },
  badgeText: { color: colors.garmin, fontSize: 11, fontWeight: '700' },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 30, fontSize: 14, lineHeight: 20 },
});
