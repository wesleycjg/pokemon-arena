import type {ReactNode,ComponentRef} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import type {Card,Player,Slot} from '../types';
import {CardBack,colors} from './visuals';
import {StadiumChip} from './StadiumAction';
import {phoneOpponent,type PhoneLayout} from './phoneLayout';

type NativeView=ComponentRef<typeof View>;
export function PhonePlaymat({layout,me,rival,revealed,stadium,stadiumReady,turn,server,renderSlot,inspectDiscard,inspectStadium,registerDeck,measure}: {
  layout:PhoneLayout;me:Player;rival:Player;revealed:boolean;stadium?:Card|null;stadiumReady?:boolean;turn:number;server:string;
  renderSlot:(slot:Slot,index:number,own:boolean)=>ReactNode;inspectDiscard:(own:boolean)=>void;inspectStadium:()=>void;
  registerDeck:(node:NativeView|null)=>void;measure:()=>void;
}) {
  const opponent=phoneOpponent(rival,revealed);
  return <>
    <View style={s.opponentHeader}><Text numberOfLines={1} style={s.name}>{rival.name}</Text>
      {stadium?<StadiumChip compact card={stadium} server={server} ready={!!stadiumReady} open={inspectStadium}/>:<View accessibilityLabel={`Opponent hand: ${opponent.handCount} face-down cards`} style={s.hiddenHand}>
        {Array.from({length:Math.min(7,opponent.handCount)},(_,i)=><View key={i} style={[s.handBack,{transform:[{rotate:`${(i-3)*4}deg`}]}]}><CardBack red/></View>)}
        <Text style={s.handCount}>{opponent.handCount}</Text>
      </View>}<Text style={s.turn}>{stadium?`${opponent.handCount} CARDS · `:''}{revealed?`TURN ${turn}`:'SETUP'}</Text>
    </View>
    {layout.opponent.map((frame,i)=><View key={`rival-${i}`} style={[s.slot,{left:frame.x,top:frame.y}]}>{renderSlot(opponent.slots[i],i,false)}</View>)}
    {layout.own.map((frame,i)=><View key={`own-${i}`} style={[s.slot,{left:frame.x,top:frame.y}]}>{renderSlot(i===0?me.active:me.bench[i-1],i,true)}</View>)}
    {[false,true].map(own=>{
      const owner=own?me:opponent,top=own?layout.activeTop:layout.rivalActiveTop;
      return <View key={String(own)} pointerEvents="box-none" style={[StyleSheet.absoluteFill,{top}]}>
        <View style={[s.rail,own?{right:2}:{left:2}]}>
          <PublicPile title="PRIZES" count={owner.prizes} red={!own} compact={layout.activeHeight<124}/>
          <View ref={own?registerDeck:undefined} collapsable={false} onLayout={own?measure:undefined}><PublicPile title="DECK" count={owner.deckCount} red={!own} compact={layout.activeHeight<124}/></View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${own?'Your':'Opponent'} discard pile: ${owner.discard.length} cards`} onPress={()=>inspectDiscard(own)} style={s.discard}>
            <Text style={s.pileLabel}>↙ {owner.discard.length} DISCARD</Text>
          </Pressable>
        </View>
      </View>;
    })}
    <View pointerEvents="none" style={[s.activeLabels,{top:layout.activeTop-10}]}><Text style={s.foe}>OPPONENT</Text><Text style={s.you}>YOUR ACTIVE</Text></View>
  </>;
}
function PublicPile({title,count,red,compact=false}:{title:string;count:number;red:boolean;compact?:boolean}) {
  if(compact)return <View accessible accessibilityLabel={`${red?'Opponent':'Your'} ${title.toLowerCase()}: ${count}`} style={s.pile}><Text style={[s.handCount,{marginLeft:0,color:red?colors.red:colors.cyan}]}>{count}</Text><Text style={s.pileLabel}>{title}</Text></View>;
  return <View accessible accessibilityLabel={`${red?'Opponent':'Your'} ${title.toLowerCase()}: ${count}`} style={s.pile}>
    <View style={s.back}><View style={s.under}/><CardBack red={red}/><View style={s.count}><Text style={s.number}>{count}</Text></View></View>
    <Text style={s.pileLabel}>{title}</Text>
  </View>;
}
const s=StyleSheet.create({
  slot:{position:'absolute'},opponentHeader:{position:'absolute',left:12,right:12,top:0,height:24,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  name:{color:colors.red,fontFamily:'ArenaSubheading',fontSize:10,maxWidth:'34%'},turn:{color:colors.muted,fontSize:8,fontWeight:'800'},
  hiddenHand:{flexDirection:'row',alignItems:'center'},handBack:{width:12,height:17,marginLeft:-3},handCount:{color:colors.white,fontSize:10,fontWeight:'800',marginLeft:6},
  rail:{position:'absolute',width:44,alignItems:'center',gap:8},pile:{alignItems:'center',gap:4},back:{width:27,height:38},
  activeLabels:{position:'absolute',left:52,right:52,flexDirection:'row',justifyContent:'space-between'},foe:{color:colors.red,fontSize:7,fontWeight:'800'},you:{color:colors.cyan,fontSize:7,fontWeight:'800'},
  under:{position:'absolute',left:-2,right:2,top:2,bottom:-2,borderRadius:3,borderWidth:1,borderColor:'#8eacbd'},
  count:{position:'absolute',bottom:-3,right:-5,paddingHorizontal:4,borderRadius:3,backgroundColor:colors.white},number:{fontSize:9,fontWeight:'900',color:colors.ink},
  pileLabel:{fontSize:6,fontWeight:'800',color:colors.muted,letterSpacing:.4},discard:{minHeight:28,minWidth:44,alignItems:'center',justifyContent:'center'},
});
