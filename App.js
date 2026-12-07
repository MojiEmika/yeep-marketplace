import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DialogHost } from './src/components/DialogHost';
import { AppProvider } from './src/context/AppContext';
import RootNavigator from './src/navigation/RootNavigator';
import { colors } from './src/theme';
import { MAX_APP_WIDTH } from './src/utils/layout';

// บนเว็บ จัดแอปให้อยู่กลางจอ กว้างเท่ามือถือ (คอมพิวเตอร์ก็ใช้ได้ หน้าตาไม่ยืด)
function WebFrame({ children }) {
  if (Platform.OS !== 'web') return children;
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: '#EDE3D1' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: MAX_APP_WIDTH, backgroundColor: colors.cream, overflow: 'hidden' }}>
        {children}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <WebFrame>
        <AppProvider>
          <RootNavigator />
          <DialogHost />
          <StatusBar style="dark" />
        </AppProvider>
      </WebFrame>
    </SafeAreaProvider>
  );
}
