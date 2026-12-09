import { useState } from 'react';
import { Clapperboard, Star, Tv, Heart } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { resolveLocalChannelLogo } from './channelLogos';
export type CardVariant='channel'|'poster';
const FALLBACK_ICONS:Record<CardVariant,LucideIcon>={channel:Tv,poster:Clapperboard};
function logoFallback(name:string):string|null{return resolveLocalChannelLogo(name);}
interface Props{title:string;imageUrl:string|null;variant:CardVariant;subtitle?:string|null;badge?:string|null;onClick?:()=>void;isFavorite?:boolean;onToggleFavorite?:()=>void;}
export function MediaCard({title,imageUrl,variant,subtitle,badge,onClick,isFavorite,onToggleFavorite}:Props){
 const [imageFailed,setImageFailed]=useState(false),[fallbackFailed,setFallbackFailed]=useState(false),FallbackIcon=FALLBACK_ICONS[variant],fallbackLogo=variant==='channel'?logoFallback(title):null;
 const chosenImage=imageFailed&&fallbackLogo?fallbackLogo:imageUrl||fallbackLogo,showImage=chosenImage!==null&&!(fallbackFailed&&chosenImage===fallbackLogo)&&!(imageFailed&&chosenImage===imageUrl),interactive=typeof onClick==='function',Wrapper=interactive?'button':'div';
 return <div className="relative min-w-0 overflow-hidden rounded-[14px] border border-line bg-surface transition duration-200 hover:border-accent/30">
 <Wrapper {...(interactive?{type:'button' as const,onClick}: {})} title={title} className={`group w-full min-w-0 overflow-hidden text-left ${interactive?'cursor-pointer hover:bg-hover':''}`}>
 <div className={`relative flex w-full items-center justify-center bg-surface-raised ${variant==='channel'?'aspect-video p-4':'aspect-[2/3] p-0'}`}>{showImage?<img src={chosenImage as string} alt="" loading="lazy" decoding="async" onError={()=>{if(chosenImage===imageUrl&&fallbackLogo)setImageFailed(true);else if(chosenImage===fallbackLogo)setFallbackFailed(true);else setImageFailed(true);}} className={`h-full w-full ${variant==='channel'?'object-contain':'object-cover'}`}/>:<FallbackIcon className="h-8 w-8 text-white/20"/>}{badge&&<span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-medium text-white"><Star className="h-3 w-3"/>{badge}</span>}</div>
 <div className="px-2.5 py-2.5"><p title={title||undefined} className="line-clamp-2 min-h-[2rem] text-[13px] font-medium leading-tight text-white">{title||'â€¦'}</p>{subtitle&&<p title={subtitle} className="mt-1 truncate text-[11px] text-white/46">{subtitle}</p>}</div></Wrapper>
 {onToggleFavorite&&<button type="button" aria-label={isFavorite?'Remove from My Favorites':'Add to My Favorites'} title={isFavorite?'Remove from My Favorites':'Add to My Favorites'} onClick={onToggleFavorite} className={`absolute left-2 top-2 z-10 rounded-lg border p-2 shadow-lg backdrop-blur transition ${isFavorite?'border-rose-400/30 bg-rose-500/90 text-white':'border-white/15 bg-black/65 text-white/80 hover:border-rose-300/50 hover:text-rose-200'}`}><Heart className={`h-4 w-4 ${isFavorite?'fill-current':''}`}/></button>}
 </div>;
}

