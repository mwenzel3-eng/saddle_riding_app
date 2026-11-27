import {localDate} from './data.ts';
import type {Ride} from './data.ts';
type ShowResult={show_name:string;show_date:string;venue?:string};
const showKey=(show:ShowResult)=>JSON.stringify([show.show_date,show.show_name.trim().toLowerCase(),(show.venue||'').trim().toLowerCase()]);
export function showCount(results:ShowResult[],today=localDate()){
 return new Set(results.filter(s=>s.show_date<=today).map(showKey)).size;
}
export function seasonStandings(results:(ShowResult&{season?:string;points?:number|null})[],today=localDate()){
 const seasons=new Map<string,{label:string;cents:number;shows:Map<string,{key:string;name:string;date:string;venue?:string;cents:number}>}>();
 for(const row of results){
  const label=row.season?.trim().replace(/\s+/g,' ');
  if(!label||row.points==null||row.show_date>today)continue;
  const seasonKey=label.toLowerCase();
  const season=seasons.get(seasonKey)??{label,cents:0,shows:new Map()};
  const key=showKey(row);
  const show=season.shows.get(key)??{key,name:row.show_name,date:row.show_date,venue:row.venue,cents:0};
  const cents=Math.round(row.points*100);
  show.cents+=cents;
  season.cents+=cents;
  season.shows.set(key,show);
  seasons.set(seasonKey,season);
 }
 return [...seasons.values()].map(season=>({
  label:season.label,
  points:season.cents/100,
  shows:[...season.shows.values()]
   .sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name))
   .map(({cents,...show})=>({...show,points:cents/100})),
 })).sort((a,b)=>b.shows[0].date.localeCompare(a.shows[0].date)||a.label.localeCompare(b.label));
}
export function milestones(rides:number,shows:number,ribbonCount:number){
 return [
  ...[1,10,25,50,100].map(n=>({id:`rides-${n}`,label:n===1?'First ride':`${n} rides`,icon:'🐎',earned:rides>=n,progress:`${Math.min(rides,n)} / ${n} rides`})),
  ...[1,5,10].map(n=>({id:`shows-${n}`,label:n===1?'Show debut':`${n} shows`,icon:'🏆',earned:shows>=n,progress:`${Math.min(shows,n)} / ${n} shows`})),
  ...[1,5,10].map(n=>({id:`ribbons-${n}`,label:n===1?'First ribbon':`${n} ribbons`,icon:'🎗️',earned:ribbonCount>=n,progress:`${Math.min(ribbonCount,n)} / ${n} ribbons`}))
 ];
}
export function completedRides(rides:Ride[],horseId?:string){return rides.filter(r=>(!horseId||r.horseId===horseId)&&r.date<=localDate()).length;}
