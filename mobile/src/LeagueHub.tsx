import {MatchInsightsPanel} from './MatchInsightsPanel';
import type {MatchReport} from './insights';
import {useState} from 'react';
import {Alert,Modal,Pressable,ScrollView,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {CutPanel} from './CutPanel';
import {ui,theme} from './theme';
import {canStartSeries,seriesScore,type LeagueProgress} from './league';
import type {Room} from './types';
export function LeagueHub({progress,matches,room,online,busy,error,choose,close}:{progress?:LeagueProgress;matches?:MatchReport[];room:Room|null;online:boolean;busy:boolean;error:string|null;choose:(input:Record<string,unknown>)=>Promise<boolean>;close:()=>void}){
 const [selected,setSelected]=useState<string|null>(null);
 const enabled=online&&!busy&&canStartSeries(room);
 const action=(label:string,input:Record<string,unknown>,allowed=enabled)=><Pressable accessibilityRole="button" disabled={!allowed} onPress={()=>void choose(input).then(ok=>{if(ok)close();})} style={[ui.button,!allowed&&ui.disabled]}><Text style={ui.buttonText}>{label}</Text></Pressable>;
 return <Modal onRequestClose={close} animationType="slide"><SafeAreaView style={{flex:1,backgroundColor:theme.navy}}><View style={[ui.row,{padding:20}]}><Text style={[ui.title,ui.grow]}>Living Room League</Text><Pressable accessibilityRole="button" accessibilityLabel="Close league" onPress={close} style={{padding:14}}><Text style={ui.text}>✕</Text></Pressable></View><ScrollView contentContainerStyle={{padding:22,gap:24,paddingBottom:40}}>
 {!!error&&<Text accessibilityRole="alert" style={ui.body}>{error}</Text>}
 <CutPanel style={ui.panel}><Text style={ui.label}>{room?.series?'YOUR SERIES':'BEST OF THREE'}</Text><Text style={ui.title}>{room?.series?seriesScore(room.series):'First to two wins.'}</Text><Text style={ui.body}>Both trainers choose their decks, then ready up on their phones. Decks stay fixed for the series. Draws replay the round. Conceding loses that round; disconnecting never counts as a loss.</Text>
 {room?.series?<><Text style={ui.body}>Return to the stadium to {room.game?'finish this round':'ready up for the next round'}.</Text>{!room.game&&<Pressable accessibilityRole="button" disabled={!online||busy} style={[ui.button,ui.secondary]} onPress={()=>Alert.alert('Close this series?','Completed rounds stay in your records. No series winner will be awarded.',[{text:'Keep playing',style:'cancel'},{text:'Close series',style:'destructive',onPress:()=>void choose({enabled:false}).then(ok=>{if(ok)close();})}])}><Text style={ui.secondaryText}>Close unfinished series</Text></Pressable>}</>:<>{!enabled&&<Text style={ui.body}>Join the same stadium with two paired trainers in Quick Battle. Choose your decks before starting.</Text>}{action('Start best of three →',{enabled:true})}</>}
 </CutPanel>
 {!room?.series&&progress?.pending.map(s=><CutPanel key={s.id} style={ui.panel}><Text style={ui.label}>UNFINISHED SERIES</Text><Text style={ui.text}>You {s.wins} – {s.losses} {s.opponent}</Text><Text style={ui.body}>Join together to resume with the same decks. An interrupted round starts again.</Text>{action('Resume series →',{resumeId:s.id})}</CutPanel>)}
 <Text style={ui.label}>{progress?.seriesWins||0} SERIES WON</Text><Text style={ui.title}>Your rivalries</Text><Text style={ui.body}>Completed battles between paired trainers count here, including Quick Battle. Demo, gym and loan-deck matches are separate.</Text>
 {progress?.opponents.length?progress.opponents.map(p=><View key={p.id} style={ui.panel}><Text style={ui.text}>{p.name}</Text><Text style={ui.body}>{p.wins} wins · {p.losses} losses · {p.draws} draws</Text></View>):<Text style={ui.body}>Play your first household battle to begin your record.</Text>}
 <Text style={ui.title}>Winning decks</Text>{progress?.decks.map(d=><View key={d.key} style={ui.panel}><Text style={ui.text}>{d.name}</Text><Text style={ui.body}>{d.wins} wins / {d.games} games · {d.losses} losses · {d.draws} draws</Text></View>)}<Text style={ui.body}>Records sync after a match. Offline, your most recently saved records remain available.</Text>
 <Text style={ui.title}>Recent match insights</Text><Text style={ui.body}>Your latest 30 completed matches. Practice with loan cards is not saved. Permanent league and badge records are separate.</Text>
 {matches?.map(m=><View key={m.matchId} style={ui.panel}><Pressable accessibilityRole="button" onPress={()=>setSelected(selected===m.matchId?null:m.matchId)}><Text style={ui.text}>{m.players.map(p=>p.name).join(' vs ')} · {m.turns} turns</Text><Text style={ui.body}>{m.finishedAt?new Date(m.finishedAt).toLocaleDateString():''} · {selected===m.matchId?'Close':'View insights'} →</Text></Pressable>{selected===m.matchId&&<MatchInsightsPanel report={m} me={m.playerId||0}/>}</View>)}
 </ScrollView></SafeAreaView></Modal>;
}
