import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initDb } from './src/db';
import type { Nav, Route } from './src/nav';
import AthleteDetailScreen from './src/screens/AthleteDetailScreen';
import AthletesScreen from './src/screens/AthletesScreen';
import FitImportScreen from './src/screens/FitImportScreen';
import SessionFormScreen from './src/screens/SessionFormScreen';
import { colors } from './src/ui';

initDb();

export default function App() {
  const [stack, setStack] = useState<Route[]>([{ name: 'athletes' }]);

  const pop = useCallback(() => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st)), []);
  const nav: Nav = useMemo(() => ({ push: (r) => setStack((st) => [...st, r]), pop }), [pop]);

  // Android geri tuşu
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        pop();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, pop]);

  const route = stack[stack.length - 1];
  // key: geri dönüldüğünde ekran yeniden yüklenir ve güncel veriyi gösterir
  const key = `${stack.length}-${route.name}`;

  let screen: React.ReactNode;
  switch (route.name) {
    case 'athletes':
      screen = <AthletesScreen key={key} nav={nav} />;
      break;
    case 'athlete':
      screen = <AthleteDetailScreen key={key} nav={nav} athleteId={route.athleteId} />;
      break;
    case 'sessionForm':
      screen = <SessionFormScreen key={key} nav={nav} athleteId={route.athleteId} sessionId={route.sessionId} />;
      break;
    case 'fitImport':
      screen = <FitImportScreen key={key} nav={nav} athleteId={route.athleteId} />;
      break;
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        {screen}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
