import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Card } from '../types';
import {CachedArtwork} from '../CachedArtwork';
import {cardArtworkUri} from '../artworkCacheModel';

export const colors = { ink: '#19253b', background: '#19253b', panel: '#223048', line: '#35415a',
  cyan: '#9de8d0', blue: '#348de4', red: '#f18080', gold: '#f5f81c', white: '#f4f4f6', muted: '#b2afb9' };
export const pretty = (value: string) => value.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
export const typeColor = (type?: string) => type === 'FIRE' ? '#ffab69' : type === 'WATER' ? '#68d9ff' :
  type === 'GRASS' ? '#9ce484' : type === 'LIGHTNING' ? '#ffe374' : type === 'PSYCHIC' ? '#d1a1fc' : colors.cyan;

export function CardArt({card, server}: {card: Card; server: string}) {
  return <View style={styles.art}><CachedArtwork uri={cardArtworkUri(server,card)} resizeMode="contain" style={styles.cardImage} accessibilityLabel={card.name}
    fallback={<View style={[styles.fallback,{backgroundColor:card.types.includes('FIRE')?'#a74d36':'#276a8f'}]}>
      <Text style={styles.fallbackName}>{card.name}</Text><Text style={styles.fallbackType}>{card.hp?`${card.hp} HP`:pretty(card.kind)}</Text>
      <Text style={styles.fallbackSymbol}>{card.kind==='ENERGY'?'◉':'✦'}</Text>
    </View>}/>{card.arenaShiny&&<View pointerEvents="none" style={styles.foil} accessibilityLabel="Arena Shiny edition"><View style={[styles.foilBand,{left:'12%',backgroundColor:'#a5f4ed'}]}/><View style={[styles.foilBand,{left:'45%',backgroundColor:'#e6bdff'}]}/><View style={[styles.foilBand,{left:'75%',backgroundColor:'#ffeb9c'}]}/><Text style={styles.foilStar}>✦</Text></View>}{!!card.shinyHpBonus&&<View pointerEvents="none" style={styles.shinyHp}><Text style={styles.shinyHpText}>{card.hp} HP ✦</Text></View>}</View>;
}

export function CardBack({red = false}: {red?: boolean}) {
  return <View style={[styles.back, red && {borderColor: colors.red}]}>
    <Image source={require('../../assets/card-back.jpg')} resizeMode="contain" style={styles.backImage} accessibilityLabel="Face-down Pokémon card"/>
  </View>;
}

export function EnergyDots({types, small = false}: {types: string[]; small?: boolean}) {
  return <View style={styles.energies}>{types.slice(0, 8).map((type, i) => <View key={i} style={[styles.energy,
    small && styles.energySmall, {backgroundColor: type === 'FIRE' ? '#d96541' : type === 'WATER' ? '#389de5' : type === 'GRASS' ? '#65a95c' : '#8396a9'}]}>
    <Text style={[styles.energyText, small && {fontSize: 8}]}>{type === 'COLORLESS' ? '★' : type[0]}</Text>
  </View>)}{types.length > 8 && <Text style={styles.moreEnergy}>+{types.length - 8}</Text>}</View>;
}

export function EnergyBadge({cards,small=false}: {cards: Card[];small?:boolean}) {
  if (!cards.length) return null;
  const types = [...new Set(cards.flatMap(card => card.types))];
  const type = types.length === 1 ? types[0] : 'COLORLESS';
  return <View accessibilityLabel={`${cards.length} attached Energy cards: ${types.map(pretty).join(', ')}`} style={[styles.energyBadge,small&&{height:16}]}>
    <View style={[styles.energy, styles.energySmall, {backgroundColor: type === 'FIRE' ? '#d96541' : type === 'WATER' ? '#389de5' : '#8396a9'}]}>
      <Text style={[styles.energyText, {fontSize: 9}]}>{type === 'COLORLESS' ? '★' : type[0]}</Text>
    </View><Text style={[styles.energyCount,small&&{fontSize:9}]}>{cards.length}</Text>
  </View>;
}

export function ActionButton({title, onPress, disabled = false, secondary = false}: {
  title: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled}
    onPress={onPress} style={({pressed}) => [styles.button, secondary && styles.secondary, disabled && {opacity: 0.35}, pressed && {opacity: 0.7}]}>
    <Text style={[styles.buttonText, secondary && {color: colors.white}]}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  // Keep the source's transparent corners and never paint a rectangle behind a
  // contained image. A clipping mask on a rotated view gives the edge a hard cut.
  art: {width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center'},
  shinyHp:{position:'absolute',right:'2%',top:'1.5%',backgroundColor:'#eef6de',paddingHorizontal:4,paddingVertical:2,borderRadius:4},shinyHpText:{fontSize:10,fontWeight:'900',color:'#244437'},
  foil:{position:'absolute',left:0,top:0,right:0,bottom:0,overflow:'hidden',borderRadius:5},foilBand:{position:'absolute',top:'-30%',width:'12%',height:'160%',opacity:.13,transform:[{rotate:'30deg'}]},foilStar:{position:'absolute',right:'4%',top:'3%',color:'#fff8b8',fontSize:19,textShadowColor:'#523b7f',textShadowRadius:3},
  cardImage: {width: '100%', height: '100%'},
  fallback: {width:'100%',height:'100%',overflow: 'hidden', padding: 5, justifyContent: 'space-between'}, fallbackName: {fontSize: 11, fontWeight: '900', color: '#fff'},
  fallbackType: {color: '#fff', fontSize: 10}, fallbackSymbol: {fontSize: 36, color: '#ffffffaa', textAlign: 'center'},
  back: {flex: 1, overflow: 'hidden', backgroundColor: '#183e69', borderColor: '#6ba6cd', borderWidth: 0, borderRadius: 5, alignItems: 'center', justifyContent: 'center'},
  // Bundled images supply intrinsic dimensions. Explicit percentages override
  // those dimensions; absolute edges alone leave the 660×921 asset clipped.
  backImage: {width: '100%', height: '100%'},
  energies: {flexDirection: 'row', gap: 3, flexWrap: 'wrap'}, energy: {width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#ffffff66'},
  energySmall: {width: 14, height: 14, borderRadius: 7}, energyText: {color: '#fff', fontWeight: '900', fontSize: 10}, moreEnergy: {color: colors.white, fontSize: 9},
  energyBadge: {height: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 3, borderRadius: 6, backgroundColor: '#0b1d30', borderWidth: 1, borderColor: '#547088'},
  energyCount: {fontSize: 12, color: colors.white, fontWeight: '900'},
  button: {minHeight: 48, borderRadius: 12, backgroundColor: colors.gold, padding: 14, alignItems: 'center', justifyContent: 'center'},
  secondary: {backgroundColor: '#213d56', borderWidth: 1, borderColor: colors.line}, buttonText: {color: colors.ink, fontSize: 14, fontWeight: '900'},
});
