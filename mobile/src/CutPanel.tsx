import type {ReactNode} from 'react';
import {StyleSheet,Text,View,type StyleProp,type ViewStyle} from 'react-native';
import {theme} from './theme';
const dots=Array.from({length:45},()=> '· '.repeat(32)).join('\n');
/** Six-sided panel with two clipped corners. Uses native views; no new runtime dependency. */
export function CutPanel({children,style,fill='#203b54',surround=theme.navy,texture=false,accent='#7ee6ff'}:{children:ReactNode;style?:StyleProp<ViewStyle>;fill?:string;surround?:string;texture?:boolean;accent?:string}){
 return <View style={[s.panel,style,{backgroundColor:fill,borderRadius:0,borderWidth:0,borderTopWidth:0,shadowColor:accent}]}>
  {texture&&<View pointerEvents="none" style={s.pattern}><Text style={s.dots}>{dots}</Text></View>}
  {children}
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
   <View style={[s.topMask,{borderTopColor:surround}]}/><View style={[s.bottomMask,{borderBottomColor:surround}]}/>
   <View style={[s.top,{backgroundColor:accent}]}/><View style={[s.bottom,{backgroundColor:accent}]}/><View style={[s.left,{backgroundColor:accent}]}/><View style={[s.right,{backgroundColor:accent}]}/>
   <View style={[s.slant,s.topSlant,{backgroundColor:accent}]}/><View style={[s.slant,s.bottomSlant,{backgroundColor:accent}]}/>
  </View>
 </View>;
}
const s=StyleSheet.create({panel:{padding:26,gap:18,shadowOpacity:.2,shadowRadius:9,shadowOffset:{width:0,height:0}},pattern:{position:'absolute',top:0,bottom:0,left:0,right:0,overflow:'hidden'},dots:{fontSize:19,lineHeight:19,letterSpacing:5,color:'#8ce5f5',opacity:.10},topMask:{position:'absolute',top:0,left:0,width:0,height:0,borderTopWidth:21,borderRightWidth:21,borderRightColor:'transparent'},bottomMask:{position:'absolute',bottom:0,right:0,width:0,height:0,borderBottomWidth:21,borderLeftWidth:21,borderLeftColor:'transparent'},top:{position:'absolute',top:0,left:20,right:0,height:1.5},bottom:{position:'absolute',bottom:0,left:0,right:20,height:1.5},left:{position:'absolute',left:0,top:20,bottom:0,width:1.5},right:{position:'absolute',right:0,top:0,bottom:20,width:1.5},slant:{position:'absolute',width:29,height:1.5,transform:[{rotate:'-45deg'}]},topSlant:{left:-4,top:9.6},bottomSlant:{right:-4,bottom:9.6}});
