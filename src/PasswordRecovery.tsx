import {useEffect,useState} from 'react';
import {createRecoveryClient} from './cloud';

export const recoveryLinkUrl='https://saddleschool.com/?reset-password=1';
export const recoveryLink=new URLSearchParams(window.location.search).get('reset-password')==='1';

async function openRecoverySession(){
 const params=new URLSearchParams(window.location.hash.slice(1));
 window.history.replaceState(null,'',window.location.pathname+window.location.search);
 const access_token=params.get('access_token');
 const refresh_token=params.get('refresh_token');
 if(params.get('type')!=='recovery'||!access_token||!refresh_token){
  throw new Error('This reset link is invalid or expired. Return to sign in to request a new link.');
 }
 const client=createRecoveryClient();
 const {error,data}=await client.auth.setSession({access_token,refresh_token});
 if(error||!data.session)throw new Error('Could not open this reset link. Return to sign in to request a new link.');
 return client;
}

let recoverySession:ReturnType<typeof openRecoverySession>|undefined;

export function PasswordRecovery(){
 const [client,setClient]=useState<Awaited<ReturnType<typeof openRecoverySession>>>();
 const [password,setPassword]=useState('');
 const [confirmation,setConfirmation]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [complete,setComplete]=useState(false);

 useEffect(()=>{
  let active=true;
  recoverySession??=openRecoverySession();
  recoverySession.then(
   next=>{if(active)setClient(next);},
   reason=>{if(active)setError(reason.message);},
  );
  return()=>{active=false;};
 },[]);

 return <div className="auth-page"><div className="auth-card">
  <h1>{complete?'Password updated.':'Choose a new password.'}</h1>
  {!client&&!error&&!complete&&<p role="status">Checking your reset link…</p>}
  {complete&&<p>Return to Saddle Up and sign in with your new password.</p>}
  {client&&!complete&&<form onSubmit={async event=>{
   event.preventDefault();
   if(busy)return;
   if(password!==confirmation){setError('The passwords do not match.');return;}
   setBusy(true);
   setError('');
   try{
    const {error}=await client.auth.updateUser({password});
    if(error)throw error;
    setPassword('');
    setConfirmation('');
    setComplete(true);
    await client.auth.signOut({scope:'local'}).catch(()=>{});
   }catch(reason){
    setError(reason instanceof Error?reason.message:'Could not update your password. Please try again.');
   }finally{setBusy(false);}
  }}>
   <label className="field"><span>New password · at least 10 characters</span><input type="password" autoComplete="new-password" minLength={10} required disabled={busy} value={password} onChange={event=>setPassword(event.target.value)}/></label>
   <label className="field"><span>Confirm new password</span><input type="password" autoComplete="new-password" minLength={10} required disabled={busy} value={confirmation} onChange={event=>setConfirmation(event.target.value)}/></label>
   <button className="primary" disabled={busy}>{busy?'Saving…':'Update password'}</button>
  </form>}
  {error&&<p className="error-text" role="alert">{error}</p>}
  <p><a href="/">Return to Saddle Up</a></p>
 </div></div>;
}
