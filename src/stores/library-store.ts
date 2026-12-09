import { create } from 'zustand';
import type { CatalogType } from '../types/models';
export interface LibraryItem { key:string; id:string; catalogType:CatalogType; kind:'movie'|'episode'; name:string; image:string|null; currentTime:number; duration:number; updatedAt:number; }
interface Saved { favorites:LibraryItem[]; continueWatching:LibraryItem[]; }
interface LibraryState extends Saved { ownerId:string; setOwner:(owner:string)=>void; toggleFavorite:(item:Omit<LibraryItem,'currentTime'|'duration'|'updatedAt'>)=>void; isFavorite:(key:string)=>boolean; saveProgress:(item:Omit<LibraryItem,'key'|'updatedAt'>)=>void; removeProgress:(key:string)=>void; }
const STORAGE_KEY='vedootv-player-library-v1';
function readSaved(owner:string):Saved { try{const raw=localStorage.getItem(`${STORAGE_KEY}:${owner}`);if(!raw)return{favorites:[],continueWatching:[]};const parsed=JSON.parse(raw) as Partial<Saved>;return{favorites:parsed.favorites??[],continueWatching:parsed.continueWatching??[]};}catch{return{favorites:[],continueWatching:[]};}}
function persist(owner:string,saved:Saved){try{localStorage.setItem(`${STORAGE_KEY}:${owner}`,JSON.stringify(saved));}catch{/* Browser storage may be unavailable. */}}
const initialOwner='guest';
const initial=typeof window==='undefined'?{favorites:[],continueWatching:[]}:readSaved(initialOwner);
export const useLibraryStore=create<LibraryState>()((set,get)=>({
 ownerId:initialOwner,...initial,
 setOwner:(owner)=>{const next=owner.trim()||'guest';if(next===get().ownerId)return;set({ownerId:next,...(typeof window==='undefined'?{favorites:[],continueWatching:[]}:readSaved(next))});},
 toggleFavorite:(item)=>{const favorites=get().favorites.some(x=>x.key===item.key)?get().favorites.filter(x=>x.key!==item.key):[{...item,currentTime:0,duration:0,updatedAt:Date.now()},...get().favorites];const saved={favorites,continueWatching:get().continueWatching};set(saved);persist(get().ownerId,saved);},
 isFavorite:(key)=>get().favorites.some(x=>x.key===key),
 saveProgress:(item)=>{if(!Number.isFinite(item.currentTime)||item.currentTime<5)return;const key=`${item.catalogType}:${item.id}`;const continueWatching=[{...item,key,updatedAt:Date.now()},...get().continueWatching.filter(x=>x.key!==key)].filter(x=>x.duration<=0||x.currentTime<x.duration-30).slice(0,50);const saved={favorites:get().favorites,continueWatching};set({continueWatching});persist(get().ownerId,saved);},
 removeProgress:(key)=>{const continueWatching=get().continueWatching.filter(x=>x.key!==key);const saved={favorites:get().favorites,continueWatching};set({continueWatching});persist(get().ownerId,saved);},
}));
