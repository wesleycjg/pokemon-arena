import {mountGymGallery} from './gym-gallery.mjs';
const gallery=mountGymGallery(document.getElementById('gym-art-gallery'),{onClose:()=>{location.href='/tv?quality=illustrated';}});
gallery.open(new URLSearchParams(location.search).get('gym')||'boulder');
