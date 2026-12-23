import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {useFonts} from 'expo-font';

export default function Layout() {
  const [loaded,error]=useFonts({ArenaSans:require('../../assets/fonts/BaiJamjuree-Regular.ttf'),ArenaHeading:require('../../assets/fonts/BaiJamjuree-BoldItalic.ttf'),ArenaSubheading:require('../../assets/fonts/BaiJamjuree-SemiBoldItalic.ttf')});
  if(!loaded&&!error)return null;
  return <SafeAreaProvider><StatusBar style="light" /><Stack screenOptions={{ headerShown: false }} /></SafeAreaProvider>;
}
