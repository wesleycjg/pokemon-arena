import {StyleSheet} from 'react-native';
export const theme={navy:'#19253b',deep:'#111c30',paper:'#f4f4f6',yellow:'#f5f81c',muted:'#b2afb9',line:'#35415a',mint:'#9de8d0',font:'ArenaSans'};
export const ui=StyleSheet.create({
 text:{fontFamily:theme.font,color:theme.paper},label:{fontFamily:'ArenaSubheading',color:theme.muted,fontSize:10,fontWeight:'700',letterSpacing:2},
 title:{fontFamily:'ArenaHeading',color:theme.paper,fontSize:34,lineHeight:40,fontWeight:'700',letterSpacing:-1.4,textShadowColor:'#37d9f966',textShadowRadius:8,textShadowOffset:{width:0,height:0}},
 body:{fontFamily:theme.font,color:'#c4c9d2',fontSize:14,lineHeight:24},
 button:{backgroundColor:theme.yellow,borderRadius:25,minHeight:50,paddingHorizontal:22,paddingVertical:14,alignItems:'center',justifyContent:'center'},
 buttonText:{fontFamily:theme.font,color:theme.navy,fontWeight:'800',fontSize:14},
 secondary:{backgroundColor:theme.line},secondaryText:{color:theme.paper},disabled:{opacity:.4},
 panel:{backgroundColor:'#223048',borderRadius:20,padding:26,gap:18},
 input:{fontFamily:theme.font,color:theme.paper,backgroundColor:theme.deep,borderWidth:1,borderColor:theme.line,borderRadius:12,padding:14,fontSize:15},
 row:{flexDirection:'row',gap:12,alignItems:'center'},grow:{flex:1},
});
