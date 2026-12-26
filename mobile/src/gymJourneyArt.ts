import type {ImageSourcePropType} from 'react-native';
type JourneyArt={x:number;y:number;hint:string;portrait:ImageSourcePropType;portraitRatio:number;scene:ImageSourcePropType};
export const gymJourneyArt:Record<string,JourneyArt>={
 boulder:{x:24,y:21,hint:"Onix and powerful Fighting evolutions await in the caverns of Mt. Moon.",portrait:require('../assets/gym-leaders/brock-leader-lgpe.png'),portraitRatio:400/1020,scene:require('../assets/gyms/pewter-gym-v1.jpg')},
 cascade:{x:67,y:22,hint:"Turquoise pools and a Water-type rival lie ahead in Cerulean City.",portrait:require('../assets/gym-leaders/misty-leader-lgpe.png'),portraitRatio:648/942,scene:require('../assets/gyms/cerulean-gym-v1.jpg')},
 thunder:{x:66,y:55,hint:"Golden coils and an Electric-type showdown at the harbour gym.",portrait:require('../assets/gym-leaders/surge-leader-lgpe.png'),portraitRatio:728/1022,scene:require('../assets/gyms/vermilion-gym-v1.jpg')},
 rainbow:{x:40,y:39,hint:"A garden of blossoms, quiet paths and Grass-type surprises.",portrait:require('../assets/gym-leaders/erika-leader-lgpe.png'),portraitRatio:510/1065,scene:require('../assets/gyms/celadon-gym-v1.jpg')},
 soul:{x:50,y:71,hint:"Step into a lantern-lit dojo with a Poison-type master.",portrait:require('../assets/gym-leaders/koga-leader-lgpe.png'),portraitRatio:927/1070,scene:require('../assets/gyms/fuchsia-gym-v1.jpg')},
 marsh:{x:64,y:36,hint:"A mirrored hall of psychic energy in the heart of the city.",portrait:require('../assets/gym-leaders/sabrina-leader-lgpe.png'),portraitRatio:752/1042,scene:require('../assets/gyms/saffron-gym-v1.jpg')},
 volcano:{x:20,y:83,hint:"An island of obsidian, lava light and Fire-type resolve.",portrait:require('../assets/gym-leaders/blaine-leader-lgpe.png'),portraitRatio:838/1280,scene:require('../assets/gyms/cinnabar-gym-v1.jpg')},
 earth:{x:21,y:46,hint:"A final Ground-type test beyond Viridian’s forest paths.",portrait:require('../assets/gym-leaders/giovanni-leader-lgpe.png'),portraitRatio:709/895,scene:require('../assets/gyms/viridian-gym-v1.jpg')},
};
