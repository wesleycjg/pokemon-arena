// Presentation catalog only. Challenge availability and badge awards remain
// exclusively in the server's gym progression code.
export const gymArtwork=Object.freeze([
 {id:'boulder',leaderId:'brock',name:'Brock',city:'Pewter',type:'Rock',badge:'Boulder',description:'Marble and mountain stone beneath warm shafts of light.'},
 {id:'cascade',leaderId:'misty',name:'Misty',city:'Cerulean',type:'Water',badge:'Cascade',description:'A sunlit aquatic court surrounded by turquoise pools and waterfalls.'},
 {id:'thunder',leaderId:'surge',name:'Lt. Surge',city:'Vermilion',type:'Electric',badge:'Thunder',description:'An industrial battle hall framed by turbines and golden coils.'},
 {id:'rainbow',leaderId:'erika',name:'Erika',city:'Celadon',type:'Grass',badge:'Rainbow',description:'A quiet glasshouse filled with bamboo, blossoms and filtered sunlight.'},
 {id:'soul',leaderId:'koga',name:'Koga',city:'Fuchsia',type:'Poison',badge:'Soul',description:'A lantern-lit dojo with plum stone, jade light and a moss garden.'},
 {id:'marsh',leaderId:'sabrina',name:'Sabrina',city:'Saffron',type:'Psychic',badge:'Marsh',description:'A violet mirrored hall of floating geometry and luminous doorways.'},
 {id:'volcano',leaderId:'blaine',name:'Blaine',city:'Cinnabar',type:'Fire',badge:'Volcano',description:'A polished obsidian court inside a volcanic research cavern.'},
 {id:'earth',leaderId:'giovanni',name:'Giovanni',city:'Viridian',type:'Ground',badge:'Earth',description:'An imposing stone sanctuary with amber lines and layered earth.'},
].map(g=>Object.freeze({...g,badgeImage:`/dist/badges/${g.id}-v1.svg`,portrait:`/art/${g.leaderId}-leader-lgpe.png`,background:`/dist/scenes/${g.city.toLowerCase()}-gym-v1.jpg`})));
export function gymArt(id){return gymArtwork.find(g=>g.id===id)||gymArtwork[0];}
export function galleryStep(id,direction){const at=gymArtwork.findIndex(g=>g.id===id);return gymArtwork[((at<0?0:at)+(direction<0?-1:1)+gymArtwork.length)%gymArtwork.length].id;}
