import {Pressable,StyleSheet,Text,View} from 'react-native';
import {CutPanel} from './CutPanel';
import {TrainerAvatar} from './TrainerAvatar';
import {householdRivalry,seriesScore} from './league';
import type {Collection} from './collectionModel';
import type {Room} from './types';
import {theme,ui} from './theme';

export function RivalryCard({profile,room,online,connected,open}:{profile:Collection;room:Room|null;online:boolean;connected:boolean;open:()=>void}){
 const rivalry=householdRivalry(profile),series=room?.series,pending=!series?profile.league?.pending[0]:null;
 return <CutPanel style={ui.panel} accent={theme.mint}>
  <Text style={ui.label}>LIVING ROOM LEAGUE</Text>
  <Text style={s.title}>{rivalry?'Your living room rivals.':'Write your rivalry.'}</Text>
  {rivalry?<>
   <Text style={s.eyebrow}>HEAD-TO-HEAD · MATCH WINS</Text>
   <View style={s.faceoff}>
    {rivalry.players.map((p,i)=><View key={p.id} style={s.trainer}>
     <View style={[s.portraitRing,rivalry.leaderId===p.id&&s.leadingRing]}><TrainerAvatar profileId={p.id} name={p.name} size={88}/></View>
     <Text style={s.name}>{p.name}</Text>
     <Text accessibilityLabel={`${p.name}: ${p.wins===null?'wins not synced':`${p.wins} ${p.wins===1?'win':'wins'}`}`} style={[s.score,{color:i===0?theme.mint:'#ffcca8'}]}>{p.wins??'—'}</Text>
    </View>)}
    <View pointerEvents="none" style={s.versus}><Text style={s.versusText}>VS</Text></View>
   </View>
   <View style={s.position}>
    <Text style={[s.headline,rivalry.leaderId&&{color:theme.yellow}]}>{rivalry.headline}</Text>
    {rivalry.games!==null&&<Text style={s.summary}>{rivalry.games} {rivalry.games===1?'battle':'battles'} · {rivalry.draws} {rivalry.draws===1?'draw':'draws'}</Text>}
   </View>
   {!online&&<Text style={s.note}>Saved standings · reconnect to refresh.</Text>}
  </>:<Text style={ui.body}>Best of three, your head-to-head record and the decks behind your wins.</Text>}
  {series&&<View style={s.series}>
   <Text style={[ui.label,{color:theme.mint}]}>{series.state==='finished'?'SERIES COMPLETE':series.state==='closed'?'SERIES CLOSED':'CURRENT BEST OF THREE'}</Text>
   <Text style={s.seriesScore}>{seriesScore(series)}</Text>
   <Text style={s.note}>{!connected?'Reconnect for the latest series score.':series.state==='active'?(room?.game&&room.game.phase!=='FINISHED'?'Round in progress · first to two wins.':'Ready for the next round · first to two wins.'):'Completed rounds are included in your record.'}</Text>
  </View>}
  {pending&&<View style={s.series}><Text style={[ui.label,{color:theme.mint}]}>UNFINISHED BEST OF THREE</Text><Text style={s.seriesScore}>{profile.name} {pending.wins} – {pending.losses} {pending.opponent}</Text><Text style={s.note}>Resume together from League & records.</Text></View>}
  <Pressable accessibilityRole="button" onPress={open} style={({pressed})=>[ui.button,ui.secondary,pressed&&{opacity:.7}]}><Text style={[ui.buttonText,ui.secondaryText]}>League & records →</Text></Pressable>
 </CutPanel>;
}

const s=StyleSheet.create({
 title:{fontFamily:'ArenaHeading',fontSize:24,lineHeight:30,color:theme.paper},eyebrow:{fontFamily:'ArenaSubheading',fontSize:10,letterSpacing:1,color:theme.muted,textAlign:'center'},
 faceoff:{flexDirection:'row',gap:26,position:'relative'},trainer:{flex:1,alignItems:'center',gap:9},portraitRing:{padding:4,borderRadius:50,borderWidth:2,borderColor:'transparent'},leadingRing:{borderColor:theme.yellow},name:{fontFamily:'ArenaSubheading',fontSize:16,lineHeight:22,color:theme.paper,textAlign:'center'},score:{fontFamily:'ArenaHeading',fontSize:40,lineHeight:46},
 versus:{position:'absolute',top:36,left:'50%',width:32,marginLeft:-16,alignItems:'center'},versusText:{fontFamily:'ArenaHeading',fontSize:15,color:theme.muted},
 position:{paddingVertical:14,paddingHorizontal:12,gap:6,backgroundColor:theme.deep,borderRadius:12,alignItems:'center'},headline:{fontFamily:'ArenaSubheading',fontSize:16,lineHeight:22,color:theme.paper,textAlign:'center'},summary:{fontFamily:theme.font,fontSize:12,color:theme.muted},
 series:{gap:8,borderTopWidth:1,borderColor:theme.line,paddingTop:18},seriesScore:{fontFamily:'ArenaSubheading',fontSize:18,lineHeight:26,color:theme.paper},note:{fontFamily:theme.font,fontSize:12,lineHeight:20,color:theme.muted},
});
