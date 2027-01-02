import type {ImageSourcePropType} from 'react-native';
import {gymJourneyArt} from './gymJourneyArt';
const trainers:Record<string,ImageSourcePropType>={wesley:require('../assets/trainers/wes-trainer-v1.png'),taryn:require('../assets/trainers/taryn-trainer-v1.png')};
export function trainerPortrait(id:string|null){return id?(trainers[id]||gymJourneyArt[id]?.portrait||null):null;}
