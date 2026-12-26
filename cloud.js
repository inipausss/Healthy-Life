// Login Google + sinkron data lewat Supabase. Publishable key memang untuk publik; data dijaga RLS (lihat supabase.sql).
(()=>{
// bisa dipasang dan tetap terbuka tanpa internet
if(location.protocol==='https:'||location.hostname==='localhost')navigator.serviceWorker?.register('sw.js').catch(()=>{});
// login wajib: tanpa sesi tersimpan, yang tampil hanya kenalan dan layar masuk
window.loginRequired=true;
const hasSession=()=>!!localStorage.getItem('sb-ufhrrxnifaiwkyenfflw-auth-token');
const gate=()=>{if(localStorage.getItem('seen'))document.getElementById('mulai').click();else show('intro')};
const sb=window.supabase?.createClient('https://ufhrrxnifaiwkyenfflw.supabase.co','sb_publishable_L2cf12BAuOTZsqCWfSgO8Q_MFHBRgcU');
if(!sb){if(!hasSession()){window.googleLogin=()=>toast('Butuh internet untuk masuk');gate()}return}
const KEYS=['jam','cm','log','air','plan','ex','mine','bb','bbt','full8','airlog','paket'];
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

// konfirmasi di dalam app, bukan dialog bawaan browser
const sheet=(judul,isi,ya)=>new Promise(done=>{const el=document.createElement('div');el.className='shade';
  el.innerHTML=`<div class="sheet" role="dialog" aria-modal="true"><b></b><p></p><button type="button" class="out">${ya}</button><button type="button" class="ghost">Batal</button></div>`;
  el.querySelector('b').textContent=judul;el.querySelector('p').textContent=isi;
  const[y,t]=el.querySelectorAll('button'),close=v=>{el.remove();done(v)};
  y.onclick=()=>close(true);t.onclick=()=>close(false);el.onclick=e=>{if(e.target===el)close(false)};document.body.append(el);t.focus()});
async function logout(){
  if(!await sheet('Keluar dari akun?','Datamu tetap tersimpan di akun Google ini.','Keluar'))return;
  await sync();
  if(meta().snap!==snap()&&!await sheet('Data terbaru belum tersimpan','Kalau keluar sekarang, perubahan terakhir hilang.','Tetap keluar'))return;
  const email=user.email;ready=false;user=null;await sb.auth.signOut({scope:'local'});hapusData();localStorage.setItem('seen','1');localStorage.setItem('bye',email);location.reload()}
async function hapusAkun(){
  if(!await sheet('Hapus akun?','Akun dan semua data online serta di HP ini dihapus permanen. Tidak bisa dibatalkan.','Hapus permanen'))return;
  ready=false;
  const{error}=await sb.rpc('hapus_akun');
  if(error){console.warn(error);ready=true;return toast('Akun belum bisa dihapus. Coba lagi nanti.')}
  user=null;try{await sb.auth.signOut({scope:'local'})}catch{}hapusData();localStorage.setItem('seen','1');location.reload()}
function paint(){
  document.querySelectorAll('.cloud').forEach(x=>x.remove());
  const top=document.querySelector('#akun>.row');if(!top)return;
  if(!user){const b=document.createElement('button');b.type='button';b.className='cloud';b.textContent='Masuk dengan Google';b.onclick=login;top.after(b);return}
  const el=document.createElement('div');el.className='card cloud';el.innerHTML='<b></b><p id="cstat"></p>';
  el.querySelector('b').textContent=user.email;el.querySelector('p').textContent=status;top.after(el);
  document.getElementById('reset')?.remove();
  const out=document.createElement('button');out.type='button';out.className='cloud out';out.textContent='Keluar dari akun';out.onclick=logout;const del=document.createElement('button');del.type='button';del.className='cloud link';del.textContent='Hapus akun dan semua data';del.onclick=hapusAkun;
  document.getElementById('akun').append(out,del)}

window.googleLogin=login;
if(!hasSession())gate();
const err=new URLSearchParams(location.hash.slice(1)||location.search).get('error_description');if(err)toast('Login Google gagal: '+err);
// catat error dari HP pengguna (tabel galat), maksimal 3 per sesi; hanya bisa ditulis, dibaca lewat dashboard
let sisa=3;
const lapor=m=>{if(user&&sisa-->0)sb.from('galat').insert({pesan:String(m).slice(0,500),info:navigator.userAgent.slice(0,200)}).then(()=>{},()=>{})};
addEventListener('error',e=>lapor(`${e.message} @${(e.filename||'').split('/').pop()}:${e.lineno}`));
addEventListener('unhandledrejection',e=>lapor(e.reason?.stack||e.reason));
const next=()=>{if(!user||!['intro','daftar'].some(i=>!document.getElementById(i).hidden))return;if(!localStorage.getItem('cm'))show('data')}; // kalau cm ada, apply() sudah memuat ulang halaman
const open=openAkun;openAkun=()=>{open();paint()};
if(!document.getElementById('home').hidden)render();
sb.auth.onAuthStateChange((_,session)=>{const id=user?.id;user=session?.user||null;
  if(user){localStorage.setItem('seen','1');localStorage.removeItem('bye');const m=meta();if(m.uid&&m.uid!==user.id){KEYS.forEach(k=>localStorage.removeItem(k));localStorage.removeItem('sync');return location.reload()}}
  else if(!hasSession()&&['intro','daftar'].every(i=>document.getElementById(i).hidden))gate();
  paint();
  if(user&&user.id!==id)setTimeout(()=>sync().then(next))}); // setTimeout: supabase-js melarang query di dalam callback ini
setInterval(()=>{if(ready&&user&&meta().snap!==snap())sync()},5000);
document.addEventListener('visibilitychange',()=>{if(ready)sync()});
})();
