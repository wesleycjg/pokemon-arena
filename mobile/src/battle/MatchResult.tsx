import {GymBadge,badgeStyle} from '../GymBadge';
import {MatchInsightsPanel} from '../MatchInsightsPanel';
import {endingText,type MatchReport} from '../insights';
import {seriesScore,type LeagueSeries} from '../league';
import {useEffect, useState} from 'react';
import {AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {gymResultText,type Challenge} from '../gym';
import type {Game} from '../types';
import {matchOutcome} from './feedback';
import {ActionButton, colors} from './visuals';

export function MatchResult({practice=false,challenge,series,report,game, me, visible, reduceMotion, waiting, disabled, error, replay, exit, close}: {
  report?:MatchReport|null;series?:LeagueSeries|null;practice?:boolean;challenge?:Challenge|null;game: Game; me: number; visible: boolean; reduceMotion: boolean; waiting: boolean; disabled: boolean; error: string | null;
  replay: () => void; exit: () => void; close: () => void;
}) {
  const outcome = matchOutcome(game, me);
  const showBadge=!!challenge&&challenge.result?.outcome==='win'&&outcome?.kind==='win';
  const ending=game.ending||report?.ending,reason=endingText(ending);
  const [progress] = useState(() => new Animated.Value(0));
  const [presented, setPresented] = useState(false);
  useEffect(() => {
    // Give the final attack time to enter the feedback queue before presenting the result.
    const timer = setTimeout(() => setPresented(visible), visible ? 250 : 0);
    return () => clearTimeout(timer);
  }, [visible]);
  const title = outcome?.title, subtitle = outcome?.subtitle;
  useEffect(() => {
    if (!visible || !presented || !title) return;
    AccessibilityInfo.announceForAccessibility(`${title}. ${subtitle} ${reason} Replay or exit.`);
    progress.setValue(reduceMotion ? 1 : 0);
    const animation = Animated.timing(progress, {toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false});
    animation.start();
    return () => animation.stop();
  }, [visible, presented, title, subtitle, reason, progress, reduceMotion]);
  if (!outcome) return null;
  const accent = showBadge&&challenge?badgeStyle(challenge.id).accent:outcome.kind === 'win' ? colors.gold : outcome.kind === 'loss' ? colors.red : colors.cyan;
  return <Modal visible={visible && presented} animationType="fade" onRequestClose={close}>
    <SafeAreaView style={styles.safe}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close match result" onPress={close} style={styles.close}><Text style={styles.cross}>×</Text></Pressable>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>{practice?'LOAN-DECK PRACTICE':challenge?`${challenge.badge.toUpperCase()} CHALLENGE`:'MATCH COMPLETE'}</Text>
        <View style={styles.emblemArea}>
          {outcome.kind === 'win' && !reduceMotion && Array.from({length: 12}, (_, i) => {
            const angle = i * Math.PI / 6;
            return <Animated.View key={i} style={[styles.spark, {backgroundColor: i % 2 ? accent : colors.cyan,
              opacity: progress.interpolate({inputRange: [0, 0.25, 0.85, 1], outputRange: [0, 1, 1, 0.65]}),
              transform: [{translateX: progress.interpolate({inputRange: [0, 1], outputRange: [0, Math.cos(angle) * 116]})},
                {translateY: progress.interpolate({inputRange: [0, 1], outputRange: [0, Math.sin(angle) * 116]})}, {rotate: `${i * 30}deg`}]}]}/>;
          })}
          <Animated.View style={[styles.emblem, showBadge&&styles.badgeEmblem, {borderColor: accent, transform: [{scale: reduceMotion ? 1 : progress.interpolate({inputRange: [0, 0.75, 1], outputRange: [0.4, 1.06, 1]})}], opacity: progress}]}>
            {showBadge&&challenge?<GymBadge id={challenge.id} size={180}/>:<Text style={[styles.symbol, {color: accent}]}>{outcome.kind === 'win' ? '★' : outcome.kind === 'loss' ? '◇' : '='}</Text>}
          </Animated.View>
        </View>
        <Animated.View style={{alignItems: 'center', gap: 12, opacity: progress, transform: [{translateY: reduceMotion ? 0 : progress.interpolate({inputRange: [0, 1], outputRange: [30, 0]})}]}}>
          <Text style={[styles.title, {color: accent}]}>{series?.state==='finished'?(series.winner===me?'LEAGUE WINNER':'SERIES COMPLETE'):outcome.title}</Text><Text style={styles.subtitle}>{outcome.subtitle}</Text>
          <View style={styles.reason}><Text style={styles.eyebrow}>WHY THE MATCH ENDED</Text><Text style={styles.reasonTitle}>{ending?.title||'Match complete'}</Text><Text style={styles.caption}>{reason}</Text></View>
          <Text style={styles.caption}>{practice?'Temporary cards · no badges or records. Returning to the lobby restores your owned deck.':outcome.kind === 'win' ? 'Your deck. Your victory.' : outcome.kind === 'loss' ? 'Shuffle up. Your next win is waiting.' : 'One more round to settle it.'}</Text>
        </Animated.View>
        <View style={styles.actions}>
          {series&&<Text style={[styles.caption,{color:colors.gold}]}>{seriesScore(series)}{series.state==='active'?' · First to two wins':' · Champion crowned'}</Text>}
          {challenge&&<Text accessibilityRole="text" style={[styles.caption,{color:colors.gold}]}>{gymResultText(challenge)}</Text>}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {series?.state!=='finished'&&<ActionButton title={waiting ? 'Waiting for your opponent…' : series?'Next round':challenge?`Rematch ${challenge.leader}`:'Replay'} disabled={disabled || waiting} onPress={replay}/>}
          {waiting && <Text style={styles.caption}>The next match starts when both players choose Replay.</Text>}
          <ActionButton title={challenge?'Back to gym':'Exit to lobby'} secondary disabled={disabled} onPress={exit}/>
          {report&&<MatchInsightsPanel report={report} me={me} showEnding={false}/>}
          <Pressable accessibilityRole="button" onPress={close} style={styles.review}><Text style={styles.caption}>Review the final board</Text></Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: '#081525'}, close: {alignSelf: 'flex-end', width: 52, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: 12}, cross: {color: colors.white, fontSize: 32},
  content: {flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 30, gap: 14},
  eyebrow: {color: colors.muted, fontSize: 12, letterSpacing: 3, fontWeight: '800'},
  emblemArea: {height: 245, width: 245, alignItems: 'center', justifyContent: 'center'},
  emblem: {width: 150, height: 150, borderRadius: 75, borderWidth: 3, backgroundColor: '#183149', justifyContent: 'center', alignItems: 'center'},
  badgeEmblem:{width:180,height:180,borderWidth:0,backgroundColor:'transparent'},
  symbol: {fontSize: 86, fontWeight: '900'}, spark: {position: 'absolute', width: 7, height: 16, borderRadius: 3},
  title: {fontSize: 44, fontWeight: '900', letterSpacing: 3}, subtitle: {color: colors.white, fontSize: 20, textAlign: 'center', fontWeight: '700'},
  caption: {color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center'}, actions: {alignSelf: 'stretch', gap: 12, marginTop: 20},
  reason:{alignSelf:'stretch',padding:18,gap:8,borderWidth:1,borderColor:colors.line,borderRadius:12,backgroundColor:colors.panel,alignItems:'center'},reasonTitle:{color:colors.white,fontSize:18,fontWeight:'800',textAlign:'center'},
  review: {minHeight: 44, justifyContent: 'center'}, error: {color: '#ffb6bc', fontSize: 14, textAlign: 'center'},
});
