import { Capacitor } from '@capacitor/core';
import {PrivateRiderAvatar,RiderPictureSettings} from './RiderPicture';
import {ThemeControl} from './ThemeControl';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Home, Heart, NotebookPen, BookOpen, UserRound, Sparkles, Plus, ArrowRight, ArrowLeft, Camera, X, Check, Download, Upload, Video, Share2, Archive, Pencil, Trash2, Leaf, ChevronRight } from 'lucide-react';
import type { Horse, Ride, State } from './data';
import { emptyState, newHorse, newRide, uid, localDate, validateBackup, exportable } from './data';
import { loadState, saveState, replaceState, photoData, getVideo } from './storage';
import { lessons } from './lessons';
import './style.css';
import { exportBackup, shareJson } from './backupExport';
import { exportHorse, importHorse, horseShareMaxBytes } from './horseShare';
import { Community } from './Community';
import { TrophyRoom } from './TrophyRoom';
import { HorseStable } from './HorseStable';
import { VolunteerLog } from './VolunteerLog';
import { DeleteAccountForm } from './DeleteAccountForm';
import { Users, Trophy, HandHeart, ExternalLink } from 'lucide-react';
import { VideoCoach } from './VideoCoach';
import { Auth } from './Auth';
import { cloud, listVersions, loadVersion } from './cloud';
import { loadLegacyState } from './storage';
import type { User } from '@supabase/supabase-js';

type Tab = 'Home'|'My horses'|'Training'|'Learn'|'Profile'|'AI coach'|'Community'|'Trophy room'|'Volunteer';
const communityAvailable = Capacitor.getPlatform() !== 'ios';
const tabs: {name:Tab;icon:typeof Home}[] = [{name:'Home',icon:Home},{name:'My horses',icon:Heart},{name:'Training',icon:NotebookPen},{name:'Volunteer',icon:HandHeart},{name:'Learn',icon:BookOpen},{name:'Profile',icon:UserRound},{name:'AI coach',icon:Sparkles},{name:'Trophy room',icon:Trophy},{name:'Community',icon:Users}];
const pretty = (d:string) => new Date(d+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
function App({user}:{user:User}) {
 const [state,setState] = useState<State>(structuredClone(emptyState));
 const [loaded,setLoaded] = useState(false); const [busy,setBusy] = useState(false); const [error,setError] = useState('');
 const [tab,setTab] = useState<Tab>('Home'); const [selected,setSelected] = useState<string|null>(null);
 const [horseEdit,setHorseEdit] = useState<Horse|null>(null); const [rideEdit,setRideEdit] = useState<Ride|null>(null);
 const [importedHorse,setImportedHorse] = useState<Horse|null>(null);
 const [lesson,setLesson] = useState<string|null>(null); const [archived,setArchived] = useState(false);
 const [versions,setVersions]=useState<{version:number;created_at:string}[]|null>(null);
 const [play,setPlay] = useState<{url:string;name:string}|null>(null); const [notice,setNotice] = useState('');
 const saving = useRef(false);
 const [deleteAccountOpen,setDeleteAccountOpen]=useState(false);
 async function runAccountDeletion(operation:()=>Promise<void>) {
  if(saving.current)return;
  saving.current=true;
  setBusy(true);
  try {await operation();}
  finally {saving.current=false;setBusy(false);}
 }
 useEffect(()=>{loadState().then(s=>{setState(s);setLoaded(true);}).catch(e=>setError(e instanceof Error?e.message:'Could not load cloud records. Reload to retry.'));},[]);
 useEffect(()=>()=>{if(play) URL.revokeObjectURL(play.url);},[play]);
 async function commit(next:State, video?:{id:string;file:Blob}, removeVideo?:string) {
   if(saving.current) return false; saving.current=true;setBusy(true);setError('');
   try {await saveState(next,video,removeVideo);setState(next);return true;} catch(e) {setError(e instanceof Error?e.message:'Cloud save failed. Check your connection.');return false;} finally {saving.current=false;setBusy(false);}
 }
 function navigate(t:Tab) {setTab(t);setSelected(null);setLesson(null);setNotice('');}
 const active=state.horses.filter(h=>!h.archived); const horse=state.horses.find(h=>h.id===selected);
 const recent=[...state.rides].sort((a,b)=>b.date.localeCompare(a.date));
 const countHours = Math.round(state.rides.reduce((n,r)=>n+r.minutes,0)/60*10)/10;
 async function openVideo(ride:Ride) {try {const blob=ride.videoId?await getVideo(ride.videoId):undefined;if(!blob) throw new Error();setPlay({url:URL.createObjectURL(blob),name:ride.videoName||'Ride video'});}catch{setError('Could not load this private clip. Check your connection and retry.');}}
 async function shareHorse(horse:Horse) {
  if(!confirm('Share a copy of this horse’s profile, including its photo, tack, and temperament notes?'))return;
  setError('');
  try {
   const profile=exportHorse(horse);
   if(new Blob([profile]).size>horseShareMaxBytes) {
    setError('This horse profile is too large to share. Try a smaller photo.');
    return;
   }
   const result=await shareJson(profile,`saddle-horse-${uid().slice(0,8)}.json`,`${horse.name} · Saddle School horse profile`,'Share horse profile');
   if(result==='downloaded')setNotice('Horse profile downloaded. Send the file to a rider to import in My horses.');
  } catch {setError('Could not share this horse profile. Please try again.');}
 }
 async function reviewHorseFile(file:File) {
  setError('');setNotice('');
  try {
   if(file.size>horseShareMaxBytes)throw new Error();
   setImportedHorse(importHorse(JSON.parse(await file.text())));
  } catch {setError('Choose a valid Saddle School horse profile file under 8 MB.');}
 }
 async function backup() {try{const result=await exportBackup(JSON.stringify(exportable(state),null,2),`saddle-school-backup-${localDate()}.json`);setNotice(result==='shared'?'Backup share sheet closed. Confirm you saved a copy in Files. Records and horse photos are included; clips are excluded.':'Backup downloaded: records and horse photos included. Video files are not included; keep your originals.');}catch{setError('Backup export was canceled or could not finish. Try again and choose Save to Files on iPhone.');} }
 async function restore(file:File) {
  if(file.size>40*1024*1024) {setError('Backup must be under 40 MB.');return;}
  try {const next=validateBackup(JSON.parse(await file.text()));if(!confirm(`Replace your cloud records with ${next.horses.length} horses, ${next.rides.length} rides, and ${next.volunteer.length} volunteer entries? This applies across your devices. Your previous saved version and clip files remain retained for owner-assisted recovery. Download a backup first.`))return;
   if(saving.current)return;saving.current=true;setBusy(true);
   try{await replaceState(next);setState(next);setNotice('Records restored to your private cloud account. JSON backups exclude clip files and their links.');}finally{saving.current=false;setBusy(false);}
  }catch(e){setError(e instanceof Error?e.message:'Restore failed.');}
 }
 const headerTitles:Record<Tab,string>={'Home':'A little better, every ride.','My horses':'Your partners in progress.','Training':'Make every ride count.','Learn':'Good riding starts with curiosity.','Profile':'Your riding journey.','AI coach':'A thoughtful second opinion.','Community':'Find your riding circle.','Trophy room':'Every ribbon has a story.','Volunteer':'Volunteer log'};
 return <div className="app">
  <aside className="sidebar"><a className="brand" href="#" onClick={e=>{e.preventDefault();navigate('Home');}}><img className="brand-wordmark" src="/images/saddle-up-wordmark.png" alt="Saddle Up home" width="2172" height="724"/></a>
   <div className="nav-label">YOUR RIDING SPACE</div><nav>{tabs.filter(({name})=>name!=='Community'||communityAvailable).map(({name,icon:Icon})=><button key={name} className={tab===name?'active':''} onClick={()=>navigate(name)}><Icon size={19}/><span>{name}</span></button>)}</nav>
   <div className="sidebar-note"><Leaf size={23}/><strong>Progress, at your pace.</strong><p>Small observations. Stronger partnerships.</p></div><div className="local-badge"><span/>Private cloud account</div>
  </aside>
  <main><header className="topbar"><span>SADDLE UP / YOUR RIDING WORLD</span><ThemeControl/><button className="text-button" disabled={busy} onClick={async()=>{if(confirm('Sign out of this account? Any unsaved form changes will be lost.')){const {error}=await cloud!.auth.signOut({scope:'local'});if(error)setError('Could not sign out. Please retry.');}}}>Sign out</button><button className="avatar" onClick={()=>navigate('Profile')} aria-label="Open rider profile"><PrivateRiderAvatar userId={user.id} name={state.rider.name}/></button></header>
   {error&&<div className="message error" role="alert">{error}<button aria-label="Dismiss error" onClick={()=>setError('')}><X size={17}/></button></div>}
   {notice&&<div className="message" role="status">{notice}<button aria-label="Dismiss notice" onClick={()=>setNotice('')}><X size={17}/></button></div>}
   {!loaded?<div className="empty"><h2>Opening your riding space…</h2><p>Loading records for your signed-in account.</p></div>:<>
   <div className="page-heading"><div><p className="eyebrow">{tab==='Home'?`WELCOME${state.rider.name?', '+state.rider.name.toUpperCase():' TO YOUR STABLE'}`:tab.toUpperCase()}</p><h1>{headerTitles[tab]}</h1></div>{(tab==='Home'||tab==='Training')&&<button className="primary" disabled={!active.length||busy} onClick={()=>setRideEdit(newRide(active[0].id))}><Plus size={18}/>Log a ride</button>}{tab==='My horses'&&!horse&&<button className="primary" onClick={()=>setHorseEdit(newHorse())}><Plus size={18}/>Add horse</button>}</div>
   {tab==='Home'&&<>
    <section className="hero home-hero"><div className="hero-copy"><span className="pill">YOUR NEXT CHAPTER STARTS IN THE SADDLE</span><h2><img className="hero-wordmark" src="/images/saddle-up-wordmark.png" alt="Saddle Up" width="2172" height="724"/>Make every<br className="hero-desktop-break"/> ride count.</h2><p>Your horses, your progress,<br/>your riding circle.</p><button className="cream-button" onClick={()=>active.length?setRideEdit(newRide(active[0].id)):setHorseEdit(newHorse())}>{active.length?'Log a ride':'Add your first horse'}<ArrowRight size={17}/></button><span className="hero-footnote">Small wins. Stronger partnerships.</span></div><div className="home-hero-art"><img src="/images/home-horse-blue-ribbon.jpg" width="1254" height="1254" alt="A bay horse wearing an English bridle and blue prize ribbon" fetchPriority="high" decoding="async"/></div></section>
    <div className="button-row"><a className="text-button" href="https://saddle-up-7d4135194e.printify.me" target="_blank" rel="noopener noreferrer">Shop Saddle Up merch<ExternalLink size={16} aria-hidden="true"/></a></div>
    <div className="stats"><Stat value={String(active.length).padStart(2,'0')} label="Horses in your stable"/><Stat value={String(state.rides.length).padStart(2,'0')} label="Rides remembered"/><Stat value={`${countHours} h`} label="Time in the saddle"/><Stat value={`${state.completed.length}/${lessons.length}`} label="Guides completed"/></div>
    <div className="section-heading"><h2>Your stable</h2><button className="text-button" onClick={()=>navigate('My horses')}>View all horses<ArrowRight size={16}/></button></div>
    {active.length?<div className="horse-grid">{active.slice(0,3).map(h=><HorseCard key={h.id} horse={h} rides={state.rides.filter(r=>r.horseId===h.id).length} open={()=>{navigate('My horses');setSelected(h.id);}}/>)}</div>:<Empty title="Every partnership has a first page." text="Add a horse you own, lease, or ride in lessons. A name is all you need to start." action="Add a horse" onClick={()=>setHorseEdit(newHorse())}/>}
    <div className="bottom-grid"><section className="panel"><div className="section-heading"><h2>Last time in the saddle</h2><NotebookPen size={20}/></div>{recent[0]?<RideSummary ride={recent[0]} name={state.horses.find(h=>h.id===recent[0].horseId)?.name||'Horse'} edit={()=>setRideEdit({...recent[0]})} play={()=>openVideo(recent[0])}/>:<p className="muted">Your first ride will appear here. Start with a goal and one observation.</p>}</section><section className="panel warm"><p className="eyebrow">A LITTLE LEARNING</p><h2>Turn a ride into a lesson.</h2><p>One observation. One question. One focus for next time.</p><button className="text-button" onClick={()=>{navigate('Learn');setLesson('reflect');}}>Read the guide<ArrowRight size={16}/></button></section></div>
   </>}
   {tab==='My horses'&&(horse?<>
    <button className="text-button back" onClick={()=>setSelected(null)}><ArrowLeft size={16}/>Back to stable</button>
    <div className="horse-detail"><HorseImage horse={horse}/><div><span className="pill light">{horse.archived?'ARCHIVED':horse.relationship.toUpperCase()}</span><h2>{horse.name}</h2><p>{horse.breed||'Breed not recorded'} · {horse.discipline}</p><div className="button-row"><button className="primary" onClick={()=>setHorseEdit({...horse})}><Pencil size={16}/>Edit profile</button><button className="secondary" disabled={horse.archived} onClick={()=>setRideEdit(newRide(horse.id))}><Plus size={16}/>Log ride</button><button className="secondary" disabled={busy} onClick={()=>void shareHorse(horse)}><Share2 size={16}/>Share horse</button></div></div></div>
    {horse.relationship==='Owned'&&<HorseStable communityAvailable={communityAvailable} key={horse.id} userId={user.id} horse={horse} rides={state.rides}/>}
    {horse.relationship!=='Owned'&&<section className="panel"><h3>Stable decorations</h3><p>Backgrounds, stickers, and charms are available for horses you own. If this is your horse, edit its profile and set Your relationship to Owned.</p><button className="secondary" onClick={()=>setHorseEdit({...horse})}>Edit horse relationship</button></section>}
    <div className="bottom-grid"><section className="panel"><h2>Tack & saddle</h2><p className="prewrap">{horse.tack||'Add equipment and fitting instructions from the owner or instructor.'}</p></section><section className="panel"><h2>Care & temperament</h2><p className="prewrap">{horse.notes||'Keep dated observations and owner-provided instructions here.'}</p></section></div>
    <div className="section-heading"><h2>Ride history</h2><span>{state.rides.filter(r=>r.horseId===horse.id).length} rides</span></div>
    <div className="ride-list">{recent.filter(r=>r.horseId===horse.id).map(r=><RideSummary key={r.id} ride={r} name={horse.name} edit={()=>setRideEdit({...r})} play={()=>openVideo(r)}/>)}</div>
    <button className="text-button archive" disabled={busy} onClick={()=>commit({...state,horses:state.horses.map(h=>h.id===horse.id?{...h,archived:!h.archived}:h)})}><Archive size={16}/>{horse.archived?'Restore to stable':'Archive horse (keeps history)'}</button>
   </>:<><div className="filters"><button className={!archived?'selected':''} onClick={()=>setArchived(false)}>Active horses</button><button className={archived?'selected':''} onClick={()=>setArchived(true)}>Archived</button></div><label className="secondary upload-button"><Upload size={16}/>Import horse<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void reviewHorseFile(file);}}/></label><div className="horse-grid">{state.horses.filter(h=>h.archived===archived).map(h=><HorseCard key={h.id} horse={h} rides={state.rides.filter(r=>r.horseId===h.id).length} open={()=>setSelected(h.id)}/>)}</div>{!state.horses.some(h=>h.archived===archived)&&<Empty title={archived?'No archived horses':'Your stable is ready.'} text={archived?'Archived horses retain their profiles and ride history.':'Add a horse, upload a photo, and start recording your partnership.'} action={archived?undefined:'Add a horse'} onClick={()=>setHorseEdit(newHorse())}/>}</>)}
   {tab==='Training'&&<><div className="info-bar"><Video size={19}/><span>Attach a clip for private playback, or open AI coach to upload a short video for critique.</span></div>{!active.length&&<button className="secondary" onClick={()=>setHorseEdit(newHorse())}>Add a horse to start logging</button>}<div className="ride-list">{recent.map(r=><div className="panel" key={r.id}><RideSummary ride={r} name={state.horses.find(h=>h.id===r.horseId)?.name||'Horse'} edit={()=>setRideEdit({...r})} play={()=>openVideo(r)}/></div>)}</div>{!recent.length&&<Empty title="A journal worth coming back to." text="Log your ride, note what you noticed, and choose one focus for next time."/>}</>}
   {tab==='Learn'&&(()=>{const l=lessons.find(l=>l.id===lesson);return l?<article className="lesson-detail panel"><button className="text-button" onClick={()=>setLesson(null)}><ArrowLeft size={16}/>All guides</button><p className="eyebrow">{l.category} · {l.minutes} MIN READ</p><h2>{l.title}</h2><p className="intro">{l.intro}</p><ol>{l.steps.map(s=><li key={s}>{s}</li>)}</ol><div className="practice"><strong>Your next step</strong><p>{l.prompt}</p></div><p className="small muted">Starter learning guide · not yet reviewed by an instructor. Work with your instructor on mounted exercises.</p><button className="primary" disabled={busy} onClick={()=>commit({...state,completed:state.completed.includes(l.id)?state.completed.filter(id=>id!==l.id):[...state.completed,l.id]})}><Check size={17}/>{state.completed.includes(l.id)?'Completed · mark unread':'Mark as complete'}</button></article>:<><div className="info-bar"><BookOpen size={19}/><span>Six starter guides for reflection and record keeping. A full instructor-reviewed riding curriculum comes next.</span></div><div className="lesson-grid">{lessons.map((l,i)=><button className="lesson-card" key={l.id} onClick={()=>setLesson(l.id)}><div className="lesson-number">{String(i+1).padStart(2,'0')}{state.completed.includes(l.id)&&<Check size={20}/>}</div><p className="eyebrow">{l.category}</p><h2>{l.title}</h2><span>{l.minutes} min read<ChevronRight size={18}/></span></button>)}</div></>})()}
   {tab==='Profile'&&<><div className="button-row small"><a href="./privacy.html">Privacy policy</a><a href="./support.html">Support</a></div><RiderPictureSettings userId={user.id}/><section className="panel appearance-settings"><h2>Make yourself comfortable.</h2><p className="small muted">Choose a light or dark appearance, or follow your device. Saved on this device.</p><ThemeControl/></section><ProfileForm key={JSON.stringify(state.rider)} rider={state.rider} busy={busy} save={async rider=>{if(await commit({...state,rider}))setNotice('Rider profile saved.');}}/><section className="panel settings"><h2>Your data, your control.</h2><p>Signed in as {user.email}. Records and horse photos are stored in your private cloud document. Video clips are in private account storage. Open or reload the app on another device to load your latest saved records. Internet access is required to save.</p><div className="button-row"><button className="secondary" onClick={backup}><Download size={17}/>Download backup</button><label className="secondary upload-button"><Upload size={17}/>Restore backup<input type="file" accept="application/json,.json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void restore(f);e.target.value='';}}/></label></div><p className="small muted">Manual JSON downloads include photos and records but exclude clip files. Owner-managed external backups can include clips once configured. Previous document versions and removed clips are retained for recovery; removing a clip link does not permanently erase its stored file.</p></section><section className="panel settings"><h2>Recovery & migration</h2><p>Each successful save retains the previous document version. These versions are in the same Supabase project; they are not a substitute for your owner’s separate Google Drive backups.</p><div className="button-row"><button className="secondary" disabled={busy} onClick={async()=>{try{setVersions(await listVersions());}catch(e){setError(e instanceof Error?e.message:'Could not load history.');}}}>View saved history</button><button className="secondary" disabled={busy} onClick={async()=>{try{const local=await loadLegacyState();if(!local.horses.length&&!local.rides.length){setNotice('No earlier local records found in this browser.');return;}if(confirm('Import the earlier local records from this browser into THIS signed-in account? This replaces current cloud records. Video files remain local; reattach them after import.')){const safe=validateBackup(local);if(await commit(safe))setNotice('Earlier local records and horse photos imported. Reattach original clips if needed.');}}catch{setError('Could not import earlier local records.');}}}>Import earlier local records</button></div>{versions&&<div className="version-list">{!versions.length&&<p>No earlier saved versions yet.</p>}{versions.map(v=><div key={v.version}><span>Version {v.version} · {new Date(v.created_at).toLocaleString()}</span><button className="text-button" disabled={busy} onClick={async()=>{try{const old=await loadVersion(v.version);if(confirm(`Restore version ${v.version} as a new save? Current records will be retained as another saved version.`)&&await commit(old)){setNotice('Previous version restored as a new save.');setVersions(null);}}catch(e){setError(e instanceof Error?e.message:'Restore failed.');}}}>Restore as new save</button></div>)}</div>}<p className="small muted">An account owner can access their own version history. External backup scheduling must be configured separately; see CLOUD_SETUP.md.</p></section></>}
   {tab==='Profile'&&<section className="panel settings">
    <h2>Delete account</h2>
    <p>Permanently delete your Saddle School account and its live records. Download any records you want to keep first.</p>
    <button className="danger" disabled={busy} onClick={()=>setDeleteAccountOpen(true)}>Delete account</button>
   </section>}
   {tab==='Volunteer'&&<VolunteerLog entries={state.volunteer} busy={busy} save={async volunteer=>{
     const saved=await commit({...state,volunteer});
     if(saved)setNotice('Volunteer log updated.');
     return saved;
   }}/>}
   {communityAvailable&&tab==='Community'&&<Community user={user} rider={state.rider}/>}
   {tab==='Trophy room'&&<TrophyRoom userId={user.id} horses={state.horses} rides={state.rides}/>}
   {tab==='AI coach'&&<VideoCoach rides={state.rides}/>}
   <footer>Made for the partnership. Built around your progress.<span>SADDLE UP · PRIVATE JOURNAL</span></footer>
   </>}
  </main>
  {importedHorse&&<HorseForm key={importedHorse.id} horse={importedHorse} importing busy={busy} close={()=>setImportedHorse(null)} save={async h=>{
   if(await commit({...state,horses:[...state.horses,h]})){
    setImportedHorse(null);navigate('My horses');setArchived(false);setSelected(h.id);setNotice('Horse added to your stable.');
   }
  }}/>}
  {deleteAccountOpen&&<Modal title="Delete your account" close={()=>{if(!busy)setDeleteAccountOpen(false);}}>
   <DeleteAccountForm email={user.email} busy={busy} cancel={()=>setDeleteAccountOpen(false)} run={runAccountDeletion}/>
  </Modal>}
  {horseEdit&&<HorseForm horse={horseEdit} busy={busy} close={()=>setHorseEdit(null)} save={async h=>{if(await commit({...state,horses:state.horses.some(x=>x.id===h.id)?state.horses.map(x=>x.id===h.id?h:x):[...state.horses,h]}))setHorseEdit(null);}}/>}
  {rideEdit&&<RideForm ride={rideEdit} horses={state.horses} busy={busy} existing={state.rides.some(r=>r.id===rideEdit.id)} close={()=>setRideEdit(null)} save={async(r,video,remove)=>{if(await commit({...state,rides:state.rides.some(x=>x.id===r.id)?state.rides.map(x=>x.id===r.id?r:x):[...state.rides,r]},video,remove))setRideEdit(null);}} remove={async()=>{if(confirm('Remove this ride from your current records? Earlier versions and clip files remain retained for recovery.')&&await commit({...state,rides:state.rides.filter(r=>r.id!==rideEdit.id)},undefined,rideEdit.videoId))setRideEdit(null);}}/>}
  {play&&<Modal title={play.name} close={()=>setPlay(null)}><video className="player" controls autoPlay playsInline src={play.url}/><div className="practice"><strong>Observe, then reflect.</strong><p>Pause at one moment. Note the timestamp and what you can actually see. Ask your instructor for interpretation and record one practice focus in the ride.</p></div></Modal>}
 </div>;
}
function Stat({value,label}:{value:string;label:string}) {return <div className="stat"><strong>{value}</strong><span>{label}</span></div>;}
function HorseImage({horse}:{horse:Horse}) {return horse.photo?<img className="horse-image" src={horse.photo} alt={horse.name}/>:<div className="horse-image placeholder"><Heart size={42} strokeWidth={1}/><span>A partnership in the making</span></div>;}
function HorseCard({horse,rides,open}:{horse:Horse;rides:number;open:()=>void}) {return <button className="horse-card" onClick={open}><HorseImage horse={horse}/><div className="horse-card-body"><span className="eyebrow">{horse.relationship}</span><h3>{horse.name}<ArrowRight size={18}/></h3><p>{horse.breed||'Breed not recorded'}</p><div className="horse-meta"><span>{horse.discipline}</span><span>{rides} rides</span></div></div></button>;}
function Empty({title,text,action,onClick}:{title:string;text:string;action?:string;onClick?:()=>void}) {return <div className="empty"><Leaf size={30} strokeWidth={1.3}/><h2>{title}</h2><p>{text}</p>{action&&<button className="secondary" onClick={onClick}><Plus size={16}/>{action}</button>}</div>;}
function RideSummary({ride,name,edit,play}:{ride:Ride;name:string;edit:()=>void;play:()=>void}) {return <div className="ride-summary"><div className="ride-top"><div><span className="eyebrow">{pretty(ride.date)} · {ride.minutes} MIN</span><h3>{name}<small>{ride.gait}</small></h3></div><button className="icon-button" aria-label={`Edit ride with ${name}`} onClick={edit}><Pencil size={17}/></button></div>{ride.exercises&&<p>{ride.exercises}</p>}{ride.notes&&<p className="prewrap muted">{ride.notes}</p>}{ride.focus&&<div className="focus"><Leaf size={15}/><span>Next focus: {ride.focus}</span></div>}<div className="assessment"><span>Balance: {ride.balance}</span><span>Hands: {ride.hands}</span></div>{ride.videoId&&<button className="text-button" onClick={play}><Video size={17}/>Watch clip · guided review</button>}</div>;}
function Modal({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}) {
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{const old=document.activeElement as HTMLElement;ref.current?.focus();const overflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=overflow;old?.focus();};},[]);
 return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close();}}><div className="modal" ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onKeyDown={e=>{if(e.key==='Escape')close();if(e.key==='Tab'){const list=Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')||[]);const first=list[0],last=list[list.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===ref.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={close} aria-label="Close dialog"><X size={22}/></button></div>{children}</div></div>;
}
function Field({label,children}:{label:string;children:React.ReactNode}) {return <label className="field"><span>{label}</span>{children}</label>;}
function HorseForm({horse,busy,close,save,importing=false}:{horse:Horse;busy:boolean;importing?:boolean;close:()=>void;save:(h:Horse)=>Promise<void>}) {
 const [h,setH]=useState({...horse});const [error,setError]=useState('');const [processing,setProcessing]=useState(false);
 const update=(k:keyof Horse,v:string)=>setH(h=>({...h,[k]:v}));
 return <Modal title={importing?'Review shared horse':horse.name?'Edit horse':'Add a horse'} close={()=>{if(!busy&&!processing)close();}}><form onSubmit={e=>{e.preventDefault();void save({...h,name:h.name.trim()});}}>
  <div className="photo-picker"><HorseImage horse={h}/><div><label className="secondary upload-button"><Camera size={16}/>{processing?'Processing…':'Choose horse photo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={processing||busy} onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setProcessing(true);setError('');try{update('photo',await photoData(f));}catch(e){setError(e instanceof Error?e.message:'Photo failed.');}finally{setProcessing(false);}}}/></label><p className="small muted">JPG, PNG, or WebP · up to 15 MB</p>{h.photo&&<button className="text-button" type="button" onClick={()=>update('photo','')}>Remove photo</button>}</div></div>
  {error&&<p className="error-text" role="alert">{error}</p>}<div className="form-grid"><Field label="Horse name *"><input required maxLength={80} value={h.name} onChange={e=>update('name',e.target.value)}/></Field><Field label="Breed"><input value={h.breed} onChange={e=>update('breed',e.target.value)} placeholder="Unknown is fine"/></Field><Field label="Birth year"><input type="number" min="1960" max={new Date().getFullYear()} value={h.birthYear} onChange={e=>update('birthYear',e.target.value)}/></Field><Field label="Your relationship"><select value={h.relationship} onChange={e=>update('relationship',e.target.value)}>{['Lesson horse','Owned','Leased','Other'].map(s=><option key={s}>{s}</option>)}</select></Field></div><Field label="Discipline"><select value={h.discipline} onChange={e=>update('discipline',e.target.value)}>{['English flatwork','Dressage','Show jumping','Eventing','Other'].map(s=><option key={s}>{s}</option>)}</select></Field><Field label="Tack & saddle notes"><textarea value={h.tack} onChange={e=>update('tack',e.target.value)} placeholder="Owner or instructor instructions, equipment used…"/></Field><Field label="Care, temperament & other notes"><textarea value={h.notes} onChange={e=>update('notes',e.target.value)} placeholder="Include dates for care observations."/></Field><div className="form-actions"><button type="button" className="secondary" disabled={busy||processing} onClick={close}>Cancel</button><button className="primary" disabled={busy||processing||!h.name.trim()}>{busy?'Saving…':importing?'Add to my stable':'Save horse'}</button></div>
 </form></Modal>;
}
function RideForm({ride,horses,busy,existing,close,save,remove}:{ride:Ride;horses:Horse[];busy:boolean;existing:boolean;close:()=>void;save:(r:Ride,v?:{id:string;file:Blob},remove?:string)=>Promise<void>;remove:()=>Promise<void>}) {
 const [r,setR]=useState({...ride});const [file,setFile]=useState<File|null>(null);const [error,setError]=useState('');
 const update=(k:keyof Ride,v:string|number)=>setR(r=>({...r,[k]:v}));
 return <Modal title={existing?'Edit ride':'Log a ride'} close={()=>{if(!busy)close();}}><form onSubmit={e=>{e.preventDefault();let next={...r};let v;if(file){const id=uid();next={...next,videoId:id,videoName:file.name};v={id,file};}void save(next,v,ride.videoId!==next.videoId?ride.videoId:undefined);}}>
  <div className="form-grid"><Field label="Horse"><select value={r.horseId} onChange={e=>update('horseId',e.target.value)}>{horses.filter(h=>!h.archived||h.id===r.horseId).map(h=><option key={h.id} value={h.id}>{h.name}{h.archived?' (archived)':''}</option>)}</select></Field><Field label="Date"><input required type="date" value={r.date} onChange={e=>update('date',e.target.value)}/></Field><Field label="Duration (minutes)"><input required type="number" min="1" max="600" value={r.minutes} onChange={e=>update('minutes',Number(e.target.value))}/></Field><Field label="Gait / session"><select value={r.gait} onChange={e=>update('gait',e.target.value)}>{['Walk','Trot','Walk / trot','Canter','Mixed session','Groundwork'].map(s=><option key={s}>{s}</option>)}</select></Field></div>
  <Field label="Exercises / session goal"><input value={r.exercises} onChange={e=>update('exercises',e.target.value)} placeholder="What did you work on?"/></Field><Field label="Ride notes"><textarea value={r.notes} onChange={e=>update('notes',e.target.value)} placeholder="What went well? What did you notice?"/></Field><Field label="One focus for next time"><input value={r.focus} onChange={e=>update('focus',e.target.value)} placeholder="A specific cue agreed with your instructor"/></Field>
  <fieldset><legend>Self-reflection · not an AI or instructor score</legend><div className="form-grid">{(['balance','hands'] as const).map(key=><Field key={key} label={key==='balance'?'Balance & seat':'Hands & contact'}><select value={r[key]} onChange={e=>update(key,e.target.value)}>{['Not assessed','Ask my instructor','My practice focus','Felt consistent'].map(s=><option key={s}>{s}</option>)}</select></Field>)}</div></fieldset>
  <div className="video-attach"><Video size={21}/><div><strong>Optional ride clip</strong><p className="small muted">Uploaded to your private cloud account · MP4 / MOV / WebM · up to 50 MB. Keep a short 15–30 second clip for review.</p><input type="file" aria-label="Attach ride video" accept="video/mp4,video/quicktime,video/webm" onChange={e=>{const f=e.target.files?.[0];setError('');if(!f)return;if(f.size>50*1024*1024||!['video/mp4','video/quicktime','video/webm'].includes(f.type)){setError('Choose an MP4, MOV, or WebM clip under 50 MB.');e.target.value='';return;}setFile(f);}}/>{(file||r.videoName)&&<p className="small">{file?.name||r.videoName} <button type="button" className="text-button" onClick={()=>{setFile(null);setR({...r,videoId:undefined,videoName:undefined});}}>Remove clip</button></p>}</div></div>{error&&<p role="alert" className="error-text">{error}</p>}
  <div className="form-actions">{existing&&<button type="button" className="danger" disabled={busy} onClick={()=>void remove()}><Trash2 size={16}/>Delete</button>}<button type="button" className="secondary" disabled={busy} onClick={close}>Cancel</button><button className="primary" disabled={busy}>{busy?'Saving…':'Save ride'}</button></div>
 </form></Modal>;
}
function ProfileForm({rider,busy,save}:{rider:State['rider'];busy:boolean;save:(r:State['rider'])=>Promise<void>}) {const [r,setR]=useState({...rider});return <form className="panel profile-form" onSubmit={e=>{e.preventDefault();void save(r);}}><h2>Meet the rider.</h2><Field label="Your name"><input value={r.name} onChange={e=>setR({...r,name:e.target.value})}/></Field><Field label="Experience"><select value={r.level} onChange={e=>setR({...r,level:e.target.value})}>{['Beginner','Intermediate','Experienced','Returning rider'].map(s=><option key={s}>{s}</option>)}</select></Field><Field label="Your learning goal"><textarea value={r.goal} onChange={e=>setR({...r,goal:e.target.value})} placeholder="What would you like to work toward?"/></Field><button className="primary" disabled={busy}>Save rider profile</button></form>;}
createRoot(document.getElementById('root')!).render(<React.StrictMode><Auth>{user=><App key={user.id} user={user}/>}</Auth></React.StrictMode>);
