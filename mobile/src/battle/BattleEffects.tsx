import {useEffect, useState, type ReactNode} from 'react';
import {AccessibilityInfo, Animated, Easing, StyleSheet, Text, View} from 'react-native';
import type {BattleCue} from './feedback';
import type {Rect} from './interaction';
import {CardArt, colors, typeColor} from './visuals';
import {CardPlayEffects} from './CardPlayEffects';
import {phoneEffectTarget} from './phoneLayout';

const tint = (cue: BattleCue) => typeColor(cue.element);

export function ActiveMotion({cue, reduceMotion, children,reverse=false}: {cue: BattleCue | null; reduceMotion: boolean; children: ReactNode;reverse?:boolean}) {
  const [motion] = useState(() => new Animated.Value(0));
  useEffect(() => {
    motion.setValue(0);
    if (!cue || cue.kind !== 'attack' || reduceMotion) return;
    const animation = Animated.sequence([
      Animated.delay(cue.incoming ? 420 : 0),
      Animated.timing(motion, {toValue: 1, duration: 440, easing: Easing.linear, useNativeDriver: true, isInteraction: false}),
    ]);
    animation.start();
    return () => animation.stop();
  }, [cue, reduceMotion, motion]);
  return <Animated.View style={{transform: [
    {translateX: cue?.kind === 'attack' && cue.incoming && !reduceMotion ? motion.interpolate({inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -5, 5, -3, 3, 0]}) : 0},
    {translateY: cue?.kind === 'attack' && !cue.incoming && !reduceMotion ? motion.interpolate({inputRange: [0, 0.4, 1], outputRange: [0, reverse?12:-16, 0]}) : 0},
  ]}}>{children}</Animated.View>;
}

export function BattleNotice({cue,docked=false}: {cue: BattleCue | null;docked?:boolean}) {
  if (!cue || cue.kind === 'rule') return null;
  if(docked)return <View pointerEvents="none" style={{flex:1,justifyContent:'center',paddingHorizontal:10,borderLeftWidth:2,borderLeftColor:cue.kind==='attack'?tint(cue):colors.cyan}}>
    <Text numberOfLines={1} style={{color:colors.white,fontSize:11,fontWeight:'800'}}>{cue.kind==='attack'?`${cue.incoming?'OPPONENT':'YOU'} · `:''}{cue.title}</Text>
    <Text numberOfLines={1} style={{color:colors.muted,fontSize:10,lineHeight:15}}>{cue.detail}</Text>
  </View>;
  return <View pointerEvents="none" style={[styles.notice, {borderColor: cue.kind === 'attack' ? tint(cue) : colors.cyan}]}>
    <Text style={styles.eyebrow}>{cue.kind === 'attack' ? cue.incoming ? 'INCOMING ATTACK' : 'YOUR ATTACK' : cue.kind === 'knockout' ? cue.incoming ? 'YOUR POKÉMON' : 'OPPONENT’S POKÉMON' : cue.title}</Text>
    {cue.kind !== 'move' && <Text numberOfLines={2} style={styles.title}>{cue.title}</Text>}
    <Text numberOfLines={3} style={styles.detail}>{cue.detail}</Text>
  </View>;
}

export function BattleEffects({cue, width, activeTop, activeHeight, server, reduceMotion, complete, slots = [],opponentSlots}: {
  cue: BattleCue; width: number; activeTop: number; activeHeight: number; server: string; reduceMotion: boolean; complete: (id: string) => void; slots?: Rect[];opponentSlots?:Rect[];
}) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${cue.kind === 'attack' ? cue.incoming ? 'Opponent attack. ' : 'Your attack. ' : ''}${cue.title}. ${cue.detail}`);
    progress.setValue(0);
    const duration = reduceMotion ? 450 : cue.kind === 'rule' ? 2400 : cue.kind === 'move' ? cue.action === 'evolve' || cue.action === 'trainer' ? 1250 : 950 : cue.kind === 'attack' ? 2100 : 1500;
    const animation = Animated.timing(progress, {toValue: 1, duration,
      easing: Easing.linear, useNativeDriver: true, isInteraction: false});
    animation.start(({finished}) => {if (finished) complete(cue.id);});
    return () => animation.stop();
  }, [cue, reduceMotion, progress, complete]);
  const targetFrame=opponentSlots?phoneEffectTarget(cue,slots,opponentSlots):undefined;
  if (cue.kind === 'knockout') return <Elimination cue={cue} progress={progress} width={width} activeTop={targetFrame?.y??activeTop} activeHeight={targetFrame?.height??activeHeight} server={server} reduceMotion={reduceMotion} targetFrame={targetFrame}/>;
  if (cue.kind === 'move') return <CardPlayEffects cue={cue} progress={progress} width={width} slots={slots} server={server} reduceMotion={reduceMotion} targetFrame={targetFrame}/>;
  if (cue.kind === 'rule') return null;
  if(targetFrame&&opponentSlots)return <BoardAttack cue={cue} progress={progress} source={(cue.incoming?opponentSlots:slots)[0]} target={targetFrame} server={server} reduceMotion={reduceMotion}/>;
  const middle = activeTop + activeHeight / 2, color = tint(cue);
  const impact = progress.interpolate({inputRange: [0, 0.2, 0.24, 0.4, 0.62, 1], outputRange: [0, 0, 0.9, 0.5, 0, 0]});
  const targetWidth = activeHeight / 1.4;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {!reduceMotion && <>
      <Animated.View style={[styles.projectile, {left: width / 2 - 12, top: -24, backgroundColor: color,
        opacity: progress.interpolate({inputRange: [0, 0.05, 0.23, 0.28, 1], outputRange: [0, 1, 1, 0, 0]}),
        transform: [{translateY: progress.interpolate({inputRange: [0, 0.23, 1], outputRange: cue.incoming ? [0, middle + 24, middle + 24] : [middle + 24, 0, 0]})},
          {scale: progress.interpolate({inputRange: [0, 0.23, 1], outputRange: [0.4, 1.8, 1.8]})}]}]}/>
      <Animated.View style={[styles.ring, {left: width / 2 - 48, top: (cue.incoming ? middle : 0) - 48, borderColor: color, opacity: impact,
        transform: [{scale: progress.interpolate({inputRange: [0, 0.2, 0.55, 1], outputRange: [0.3, 0.3, 2.8, 2.8]})}]}]}/>
      {Array.from({length: 10}, (_, i) => <Animated.View key={i} style={[styles.fragment, {left: width/2, top: cue.incoming ? middle : 12,
        backgroundColor: color, opacity: impact, borderRadius: cue.element === 'WATER' ? 8 : 2, width: i % 2 ? 5 : 9, height: cue.element === 'FIRE' ? 16 : 9,
        transform: [{translateX: progress.interpolate({inputRange: [0,0.24,0.6,1], outputRange: [0,0,Math.cos(i*Math.PI/5)*105,Math.cos(i*Math.PI/5)*105]})},
          {translateY: progress.interpolate({inputRange: [0,0.24,0.6,1], outputRange: [0,0,Math.sin(i*Math.PI/5)*90,Math.sin(i*Math.PI/5)*90]})}, {rotate: `${i*36}deg`}]}]}/>)}
    </>}
    {cue.incoming && <Animated.View style={{position: 'absolute', left: width / 2 - targetWidth / 2 - 3, top: activeTop - 3,
      width: targetWidth + 6, height: activeHeight + 6, borderWidth: 3, borderRadius: 8, borderColor: color,
      backgroundColor: `${color}33`, opacity: reduceMotion ? 0.65 : impact}}/>}
    {cue.incoming && cue.knockedOut && cue.target && <Animated.View style={{position: 'absolute', left: width / 2 - targetWidth / 2,
      top: activeTop, width: targetWidth, height: activeHeight}}>
      <CardArt card={cue.target} server={server}/></Animated.View>}
    <Animated.View style={[styles.damage, {top: activeTop + activeHeight + 3, opacity: progress.interpolate({inputRange: [0, 0.2, 0.26, 0.8, 1], outputRange: [0, 0, 1, 1, 0]}),
      transform: [{translateY: reduceMotion ? 0 : progress.interpolate({inputRange: [0, 0.2, 1], outputRange: [8, 8, -18]})}]}]}>
      <Text style={[styles.damageText, {color}]}>{cue.knockedOut ? 'FINISHING BLOW' :
        cue.damage ? cue.incoming ? `−${cue.damage} HP` : `DEALT ${cue.damage} DAMAGE` : 'ATTACK RESOLVED'}</Text>
    </Animated.View>
  </View>;
}

function BoardAttack({cue,progress,source,target,server,reduceMotion}:{cue:BattleCue;progress:Animated.Value;source:Rect;target:Rect;server:string;reduceMotion:boolean}) {
  const color=tint(cue),sx=source.x+source.width/2,sy=source.y+source.height/2,tx=target.x+target.width/2,ty=target.y+target.height/2;
  const impact=progress.interpolate({inputRange:[0,.2,.25,.55,1],outputRange:[0,0,1,0,0]});
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {cue.knockedOut&&cue.target&&<View style={{position:'absolute',left:target.x,top:target.y,width:target.width,height:target.height}}><CardArt card={cue.target} server={server}/></View>}
    {!reduceMotion&&<>
      <Animated.View style={[styles.projectile,{left:sx-12,top:sy-18,backgroundColor:color,
        opacity:progress.interpolate({inputRange:[0,.06,.23,.28,1],outputRange:[0,1,1,0,0]}),
        transform:[{translateX:progress.interpolate({inputRange:[0,.23,1],outputRange:[0,tx-sx,tx-sx]})},{translateY:progress.interpolate({inputRange:[0,.23,1],outputRange:[0,ty-sy,ty-sy]})}]}]}/>
      <Animated.View style={[styles.ring,{left:tx-48,top:ty-48,borderColor:color,opacity:impact,transform:[{scale:progress.interpolate({inputRange:[0,.2,.6,1],outputRange:[.3,.3,1.6,1.6]})}]}]}/>
      {Array.from({length:8},(_,i)=><Animated.View key={i} style={[styles.fragment,{left:tx,top:ty,backgroundColor:color,opacity:impact,
        transform:[{translateX:progress.interpolate({inputRange:[0,.24,.6,1],outputRange:[0,0,Math.cos(i*Math.PI/4)*65,Math.cos(i*Math.PI/4)*65]})},{translateY:progress.interpolate({inputRange:[0,.24,.6,1],outputRange:[0,0,Math.sin(i*Math.PI/4)*65,Math.sin(i*Math.PI/4)*65]})}]}]}/>)}
    </>}
    <Animated.View style={{position:'absolute',left:target.x-3,top:target.y-3,width:target.width+6,height:target.height+6,borderWidth:3,borderRadius:6,borderColor:color,backgroundColor:`${color}33`,opacity:reduceMotion ? 0.45 : impact}}/>
    <Animated.View style={[styles.damage,{top:ty-10,opacity:progress.interpolate({inputRange:[0,.2,.26,.8,1],outputRange:[0,0,1,1,0]})}]}>
      <Text style={[styles.damageText,{color,fontSize:18}]}>{cue.damage?`−${cue.damage} HP`:'ATTACK RESOLVED'}</Text>
    </Animated.View>
  </View>;
}

function Elimination({cue, progress, width, activeTop, activeHeight, server, reduceMotion,targetFrame}: {
  cue: BattleCue; progress: Animated.Value; width: number; activeTop: number; activeHeight: number; server: string; reduceMotion: boolean;targetFrame?:Rect;
}) {
  const height = targetFrame?.height??(cue.incoming ? activeHeight : Math.min(120, activeHeight)), cardWidth = targetFrame?.width??height / 1.4;
  const centreX = targetFrame?targetFrame.x+targetFrame.width/2:width * (cue.incoming ? 0.5 : 0.78), centreY = activeTop + height / 2;
  const color = cue.incoming ? colors.red : colors.gold;
  const fade = progress.interpolate({inputRange: [0, 0.55, 0.94, 1], outputRange: [1, 1, 0, 0]});
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {!reduceMotion && <>
      <Animated.View style={[styles.ring, {left: centreX - 48, top: centreY - 48, borderColor: color,
        opacity: progress.interpolate({inputRange: [0, 0.15, 0.65, 1], outputRange: [0, 0.9, 0, 0]}),
        transform: [{scale: progress.interpolate({inputRange: [0, 1], outputRange: [0.5, 2.5]})}]}]}/>
      {Array.from({length: 8}, (_, i) => {
        const angle = i * Math.PI / 4;
        return <Animated.View key={i} style={[styles.fragment, {left: centreX - 3, top: centreY - 3, backgroundColor: color,
          opacity: progress.interpolate({inputRange: [0, 0.25, 0.75, 1], outputRange: [0, 1, 0.6, 0]}),
          transform: [{translateX: progress.interpolate({inputRange: [0, 1], outputRange: [0, Math.cos(angle) * 85]})},
            {translateY: progress.interpolate({inputRange: [0, 1], outputRange: [0, Math.sin(angle) * 85]})}, {rotate: `${i * 45}deg`}]}]}/>;
      })}
    </>}
    {cue.target && <Animated.View style={{position: 'absolute', left: centreX - cardWidth / 2, top: activeTop, width: cardWidth, height,
      opacity: fade, transform: [
        {scale: reduceMotion ? 1 : progress.interpolate({inputRange: [0, 0.25, 0.9, 1], outputRange: [1, 1.06, 0.12, 0.12]})},
        {translateX: reduceMotion ? 0 : progress.interpolate({inputRange: [0, 0.3, 1], outputRange: [0, 0, width * 0.36]})},
        {translateY: reduceMotion ? 0 : progress.interpolate({inputRange: [0, 0.3, 1], outputRange: [0, 0, height * 0.5]})},
        {rotate: reduceMotion ? '0deg' : progress.interpolate({inputRange: [0, 0.3, 1], outputRange: ['0deg', '0deg', '22deg']})},
      ]}}><CardArt card={cue.target} server={server}/></Animated.View>}
    <Animated.View style={[styles.eliminated, {top: activeTop + activeHeight + 5, opacity: fade}]}>
      <Text style={[styles.damageText, {color}]}>KNOCKED OUT</Text><Text style={styles.eliminatedName}>{cue.target?.name}</Text>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  notice: {position: 'absolute', top: 6, left: 12, right: 12, zIndex: 150, borderWidth: 1, borderRadius: 12,
    backgroundColor: '#0a1929f5', paddingHorizontal: 16, paddingVertical: 10, gap: 4, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: {width: 0, height: 4}},
  eyebrow: {color: colors.gold, fontWeight: '900', fontSize: 10, letterSpacing: 1.5},
  title: {color: colors.white, fontWeight: '900', fontSize: 23}, detail: {color: '#d5e5f4', fontSize: 13, lineHeight: 18},
  projectile: {position: 'absolute', width: 24, height: 36, borderRadius: 18},
  ring: {position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 4},
  fragment: {position: 'absolute', width: 6, height: 9, borderRadius: 2},
  eliminated: {position: 'absolute', left: 8, right: 8, alignItems: 'center', gap: 3}, eliminatedName: {color: colors.white, fontSize: 13, fontWeight: '800'},
  damage: {position: 'absolute', left: 4, right: 4, alignItems: 'center'},
  damageText: {fontSize: 21, fontWeight: '900', textAlign: 'center', textShadowColor: '#07101c', textShadowRadius: 5, textShadowOffset: {width: 1, height: 2}},
});
