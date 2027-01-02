import {useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View, type GestureResponderEvent} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {CameraView} from 'expo-camera';

export function RoomScanner({scanned, close}: {scanned: (data: string) => void; close: () => void}) {
  const [zoom, setZoom] = useState(0);
  const pinch = useRef<number | null>(null);
  const accepted = useRef(false);
  const adjust = (change: number) => setZoom(value => Math.max(0, Math.min(1, value + change)));
  function pinching(event: GestureResponderEvent) {
    const [a, b] = event.nativeEvent.touches;
    if (!a || !b) {pinch.current = null; return;}
    const distance = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
    if (distance < 1) return;
    if (pinch.current !== null) adjust(Math.log2(distance / pinch.current) * 0.16);
    pinch.current = distance;
  }
  return <SafeAreaView style={styles.screen}>
    <View style={styles.heading}>
      <View style={styles.titleArea}><Text style={styles.eyebrow}>JOIN YOUR ARENA</Text><Text style={styles.title}>Scan the TV’s code</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close scanner" onPress={close} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
    </View>
    <Text style={styles.hint}>Pinch to zoom, or use the + and − buttons.</Text>
    <View style={styles.preview}
      onStartShouldSetResponder={event => event.nativeEvent.touches.length === 2}
      onMoveShouldSetResponder={event => event.nativeEvent.touches.length === 2}
      onResponderGrant={event => {pinch.current = null; pinching(event);}} onResponderMove={pinching}
      onResponderEnd={() => {pinch.current = null;}}
      onResponderRelease={() => {pinch.current = null;}} onResponderTerminate={() => {pinch.current = null;}}>
      <CameraView style={StyleSheet.absoluteFill} pointerEvents="none" facing="back" autofocus="on" zoom={zoom}
        barcodeScannerSettings={{barcodeTypes: ['qr']}} onBarcodeScanned={({data}) => {
          if (accepted.current) return;
          accepted.current = true; scanned(data);
        }}/>
      <View pointerEvents="none" style={styles.guideArea}><View style={styles.guide}/></View>
    </View>
    <View style={styles.controls}>
      <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" accessibilityState={{disabled: zoom === 0}}
        disabled={zoom === 0} onPress={() => adjust(-0.05)} style={[styles.zoomButton, zoom === 0 && styles.disabled]}><Text style={styles.zoomText}>−</Text></Pressable>
      <View style={styles.zoomStatus} accessibilityRole="adjustable" accessibilityLabel="Camera zoom"
        accessibilityValue={{min: 0, max: 100, now: Math.round(zoom * 100)}}
        accessibilityActions={[{name: 'increment', label: 'Zoom in'}, {name: 'decrement', label: 'Zoom out'}]}
        onAccessibilityAction={event => adjust(event.nativeEvent.actionName === 'increment' ? 0.05 : -0.05)}>
        <Text style={styles.zoomLabel}>ZOOM</Text><View style={styles.track}><View style={[styles.fill, {width: `${zoom * 100}%`}]}/></View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" accessibilityState={{disabled: zoom === 1}}
        disabled={zoom === 1} onPress={() => adjust(0.05)} style={[styles.zoomButton, zoom === 1 && styles.disabled]}><Text style={styles.zoomText}>+</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Reset camera zoom" onPress={() => setZoom(0)} style={styles.reset}><Text style={styles.resetText}>Reset</Text></Pressable>
    </View>
    <Pressable accessibilityRole="button" onPress={close} style={styles.manual}><Text style={styles.manualText}>Enter the code instead</Text></Pressable>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#071725', padding: 20, gap: 16},
  heading: {flexDirection: 'row', alignItems: 'center', gap: 12}, titleArea: {flex: 1, gap: 6},
  eyebrow: {color: '#ffdb8c', fontSize: 10, fontWeight: '800', letterSpacing: 1.7},
  title: {color: '#ecf3fa', fontSize: 25, fontWeight: '800'}, hint: {color: '#9cb6cb', fontSize: 13, lineHeight: 19},
  close: {width: 48, height: 48, borderRadius: 24, backgroundColor: '#193344', alignItems: 'center', justifyContent: 'center'},
  closeText: {color: '#ecf3fa', fontSize: 32, lineHeight: 35},
  preview: {flex: 1, borderRadius: 20, overflow: 'hidden', backgroundColor: '#102439'},
  guideArea: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center'},
  guide: {width: '74%', aspectRatio: 1, maxWidth: 260, borderWidth: 2, borderColor: '#ffdb8c99', borderRadius: 18},
  controls: {flexDirection: 'row', alignItems: 'center', gap: 12},
  zoomButton: {width: 52, height: 52, borderRadius: 26, backgroundColor: '#193344', alignItems: 'center', justifyContent: 'center'},
  zoomText: {color: '#ecf3fa', fontSize: 29, lineHeight: 33}, disabled: {opacity: 0.4},
  zoomStatus: {flex: 1, gap: 8, minHeight: 48, justifyContent: 'center'},
  zoomLabel: {color: '#9cb6cb', fontSize: 10, fontWeight: '800', letterSpacing: 1.5, textAlign: 'center'},
  track: {height: 4, backgroundColor: '#30495b', borderRadius: 2, overflow: 'hidden'}, fill: {height: 4, backgroundColor: '#ffdb8c'},
  reset: {minHeight: 48, paddingHorizontal: 8, justifyContent: 'center'}, resetText: {color: '#ffdb8c', fontSize: 13, fontWeight: '700'},
  manual: {minHeight: 52, borderRadius: 14, backgroundColor: '#ffdb8c', alignItems: 'center', justifyContent: 'center'},
  manualText: {color: '#071725', fontSize: 15, fontWeight: '800'},
});
