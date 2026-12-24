// Login Google + sinkron data lewat Supabase. Publishable key memang untuk publik; data dijaga RLS (lihat supabase.sql).
(()=>{
// login wajib: tanpa sesi tersimpan, yang tampil hanya kenalan dan layar masuk
window.loginRequired=true;
const hasSession=()=>Object.keys(localStorage).some(k=>k.startsWith('sb-')&&k.endsWith('auth-token'));
const gate=()=>{if(localStorage.getItem('seen'))document.getElementById('mulai').click();else show('intro')};
const sb=window.supabase?.createClient('https://ufhrrxnifaiwkyenfflw.supabase.co','sb_publishable_L2cf12BAuOTZsqCWfSgO8Q_MFHBRgcU');
if(!sb){if(!hasSession()){window.googleLogin=()=>toast('Butuh internet untuk masuk');gate()}return}
const KEYS=['jam','cm','log','air','plan','ex','mine','bb','bbt','full8'];
const snap=()=>JSON.stringify(Object.fromEntries(KEYS.map(k=>[k,localStorage.getItem(k)]).filter(x=>x[1]!=null)));
const meta=()=>{try{return JSON.parse(localStorage.getItem('sync'))||{}}catch{return{}}};
let user=null,busy=false,ready=false,status='';
const say=t=>{status=t;const el=document.getElementById('cstat');if(el)el.textContent=t};

function apply(row){
  for(const k of KEYS){const v=row.data[k];if(typeof v==='string')localStorage.setItem(k,v.replace(/[<>]/g,''));else localStorage.removeItem(k)}
  localStorage.setItem('sync',JSON.stringify({uid:user.id,at:row.updated_at,snap:snap()}));location.reload()}

async function sync(){
  if(!user||busy)return;
  if(!hasSession()){user=null;return} // data lokal baru dihapus: jangan dipulihkan diam-diam
  busy=true;
  try{
    const{data:row,error}=await sb.from('user_data').select('data,updated_at').eq('user_id',user.id).maybeSingle();
    if(error)throw error;
    const m=meta(),local=snap(),mine=m.uid===user.id,changed=!mine||m.snap!==local,remote=row&&(!mine||m.at!==row.updated_at);
    if(remote){
      // HP baru langsung ambil data akun; kalau dua sisi sama-sama berubah, pengguna yang memilih
      if(!localStorage.getItem('cm')||!changed||row.data&&confirm('Data di akun berbeda dengan data di perangkat ini.\n\nOK = pakai data akun\nBatal = pakai data perangkat ini'))return apply(row);
    }
    if(local!=='{}'&&(changed||!row||remote)){
      const at=new Date().toISOString();
      const{data:saved,error:e}=await sb.from('user_data').upsert({user_id:user.id,data:JSON.parse(local),updated_at:at}).select('updated_at').single();
      if(e)throw e;
      localStorage.setItem('sync',JSON.stringify({uid:user.id,at:saved.updated_at,snap:local}))}
    say('Tersinkron ✓')
  }catch(e){console.warn(e);say('Belum tersinkron. Cek internet, lalu buka lagi.')}
  finally{busy=false;ready=true}}

const login=async()=>{const{error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}});if(error)toast('Login gagal, coba lagi')};

function box(){
  const el=document.createElement('div');el.className='card cloud';
  if(user){el.innerHTML='<b></b><p id="cstat"></p><button class="ghost" type="button">Keluar</button>';
    el.querySelector('b').textContent=user.email;el.querySelector('p').textContent=status;
    el.querySelector('button').onclick=async()=>{await sync();
      if(meta().snap!==snap()&&!confirm('Data terbaru belum tersimpan online. Kalau keluar sekarang, data itu hilang. Tetap keluar?'))return;
      ready=false;user=null;await sb.auth.signOut({scope:'local'});localStorage.clear();localStorage.setItem('seen','1');location.reload()}}
  else{el.innerHTML='<p>Simpan data online supaya tidak hilang dan bisa dibuka di HP lain.</p><button type="button">Masuk dengan Google</button>';
    el.querySelector('button').onclick=login}
  return el}
function paint(){
  document.querySelectorAll('.cloud').forEach(x=>x.remove());
  const h=[...document.querySelectorAll('#akun h2')].find(x=>x.textContent==='Pengaturan');if(h)h.before(box())}

window.googleLogin=login;
if(!hasSession())gate();
const err=new URLSearchParams(location.hash.slice(1)||location.search).get('error_description');if(err)toast('Login Google gagal: '+err);
const next=()=>{if(!user||!['intro','daftar'].some(i=>!document.getElementById(i).hidden))return;if(!localStorage.getItem('cm'))show('data')}; // kalau cm ada, apply() sudah memuat ulang halaman
const open=openAkun;openAkun=()=>{open();paint()};
if(!document.getElementById('home').hidden)render();
sb.auth.onAuthStateChange((_,session)=>{const id=user?.id;user=session?.user||null;
  if(user){localStorage.setItem('seen','1');const m=meta();if(m.uid&&m.uid!==user.id){KEYS.forEach(k=>localStorage.removeItem(k));localStorage.removeItem('sync');return location.reload()}}
  else if(!hasSession()&&['intro','daftar'].every(i=>document.getElementById(i).hidden))gate();
  paint();
  if(user&&user.id!==id)setTimeout(()=>sync().then(next))}); // setTimeout: supabase-js melarang query di dalam callback ini
setInterval(()=>{if(ready&&user&&meta().snap!==snap())sync()},5000);
document.addEventListener('visibilitychange',()=>{if(ready)sync()});
})();
