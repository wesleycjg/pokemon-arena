import {mountGymGallery} from './gym-gallery.mjs';
let motion;try{motion=JSON.parse(localStorage.getItem('arena-tv-preferences'))?.motion;}catch{}
const gallery=mountGymGallery(document.getElementById('gym-art-gallery'),{reduced:['express','reduced'].includes(motion),onClose:()=>{location.href='/tv?quality=illustrated';}});
gallery.open(new URLSearchParams(location.search).get('gym')||'boulder');
