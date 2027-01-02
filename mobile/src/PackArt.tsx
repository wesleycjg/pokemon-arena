import {Image} from 'react-native';
import {packName} from './packDetails';
export {packName} from './packDetails';
export const packImage=(tier:string)=>tier==='energy'?require('../assets/packs/energy-v1.png'):tier==='bronze'?require('../assets/packs/bronze-v1.png'):tier==='silver'?require('../assets/packs/silver-v1.png'):tier==='gold'?require('../assets/packs/gold-v1.png'):require('../assets/packs/starter-v1.png');
export function PackArt({tier,width=176}:{tier:string;width?:number}){
 return <Image source={packImage(tier)} accessibilityLabel={`${packName(tier)} foil wrapper`} resizeMode="contain" style={{width,height:width*1.5,alignSelf:'center'}}/>;
}
