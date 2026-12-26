import {Pressable, StyleSheet, Text} from 'react-native';
import {colors} from './visuals';

export function FloatingHint({message, error = false, dismiss, docked = false}: {message: string | null; error?: boolean; dismiss: () => void; docked?: boolean}) {
  if (!message) return null;
  return <Pressable accessibilityRole="button" accessibilityLiveRegion="polite" accessibilityLabel={`${message}. Tap to dismiss.`}
    onPress={dismiss} style={[styles.banner, docked && styles.docked, error && styles.error]}>
    <Text numberOfLines={docked ? 3 : undefined} style={[styles.text, docked && styles.dockedText]}>{message}</Text><Text style={styles.close}>×</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  banner: {position: 'absolute', top: 6, left: 12, right: 12, zIndex: 180, elevation: 25, flexDirection: 'row', gap: 12,
    padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.cyan, backgroundColor: '#133148f5',
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: {width: 0, height: 4}},
  error: {backgroundColor: '#67293ef5', borderColor: colors.red}, text: {flex: 1, color: colors.white, fontFamily: 'ArenaSans', fontSize: 14, lineHeight: 20, fontWeight: '600'},
  docked: {position: 'relative', top: 0, left: 0, right: 0, height: '100%', paddingVertical: 2, paddingHorizontal: 10,
    alignItems: 'center', borderRadius: 8, shadowOpacity: 0, elevation: 0, zIndex: 0},
  dockedText: {fontFamily: 'ArenaSans', fontSize: 12, lineHeight: 15},
  close: {color: colors.white, fontFamily: 'ArenaSans', fontSize: 24, lineHeight: 24},
});
