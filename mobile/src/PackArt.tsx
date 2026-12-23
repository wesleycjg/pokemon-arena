import {Image} from 'react-native';
export const packImage=(tier:string)=>tier==='bronze'?require('../assets/packs/bronze-v1.png'):tier==='silver'?require('../assets/packs/silver-v1.png'):tier==='gold'?require('../assets/packs/gold-v1.png'):require('../assets/packs/starter-v1.png');
export const packName=(tier:string)=>tier==='starter'?'Starter Arena Pack':`${tier[0].toUpperCase()+tier.slice(1)} booster`;
export function PackArt({tier,width=176}:{tier:string;width?:number}){
 return <Image source={packImage(tier)} accessibilityLabel={`${packName(tier)} foil wrapper`} resizeMode="contain" style={{width,height:width*1.5,alignSelf:'center'}}/>;
}
