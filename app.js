// ===== Helpers =====
const $ = (s,root=document)=>root.querySelector(s);
const $$ = (s,root=document)=>Array.from(root.querySelectorAll(s));
const fullDayNames = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
function uid(){return Math.random().toString(36).slice(2,9)}
function fmtDateTime(ts){
  const d = new Date(ts);
  const dd = d.toLocaleDateString('th-TH', {year:'numeric', month:'short', day:'numeric'});
  const tt = d.toLocaleTimeString('th-TH', {hour:'2-digit', minute:'2-digit'});
  return `${dd} ${tt}`;
}
function storeGet(key, fallback){ try{ return JSON.parse(localStorage.getItem(key)) ?? fallback }catch{ return fallback } }
function storeSet(key, val){ localStorage.setItem(key, JSON.stringify(val)) }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.style.display='block'; setTimeout(()=>t.style.display='none', 3000) }

// ===== Auth (demo) =====
const AUTH_USERS_KEY = 'pink.users';
const AUTH_CURR_KEY = 'pink.currentUser';
const getUsers = ()=>storeGet(AUTH_USERS_KEY, []);
const setUsers = (l)=>storeSet(AUTH_USERS_KEY, l);
const getCurrent = ()=>storeGet(AUTH_CURR_KEY, null);
const setCurrent = (u)=>storeSet(AUTH_CURR_KEY, u);
function signup(username,password){
  username=username.trim(); if(!username||!password) return {ok:false,msg:'กรอกข้อมูลให้ครบ'};
  const users=getUsers(); if(users.find(u=>u.username===username)) return {ok:false,msg:'มีผู้ใช้นี้แล้ว'};
  users.push({username,password}); setUsers(users); setCurrent({username}); return {ok:true};
}
function login(username,password){
  const u=getUsers().find(u=>u.username===username && u.password===password);
  if(!u) return {ok:false,msg:'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'}; setCurrent({username}); return {ok:true};
}
function logout(){ setCurrent(null) }

// ===== Per-user data =====
const userKey = (suffix)=>{ const u=getCurrent(); return u?`pink.${u.username}.${suffix}`:`pink.guest.${suffix}` };
const getHomeworks = ()=>storeGet(userKey('homeworks'), []);
const setHomeworks = (l)=>storeSet(userKey('homeworks'), l);
const getSchedule = ()=>storeGet(userKey('schedule'), []);
const setSchedule = (l)=>storeSet(userKey('schedule'), l);
const getNotifiedMap = ()=>storeGet(userKey('notified'), {});
const setNotifiedMap = (m)=>storeSet(userKey('notified'), m);

// ===== Session/UI =====
const authView = $('#authView');
const appView = $('#appView');
const userLabel = $('#userLabel');
const logoutBtn = $('#logoutBtn');
function updateSessionUI(){
  const u=getCurrent();
  if(u){ authView.style.display='none'; appView.style.display='block'; userLabel.textContent=u.username; logoutBtn.style.display='inline-flex'; $('#todayLabel').textContent=new Date().toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'short'}); renderAll(); }
  else{ authView.style.display='grid'; appView.style.display='none'; userLabel.textContent='Guest'; logoutBtn.style.display='none'; }
}

// Auth forms
$('#tabLogin').addEventListener('click',()=>{ $('#tabLogin').classList.add('active'); $('#tabSignup').classList.remove('active'); $('#loginForm').style.display='block'; $('#signupForm').style.display='none' })
$('#tabSignup').addEventListener('click',()=>{ $('#tabSignup').classList.add('active'); $('#tabLogin').classList.remove('active'); $('#signupForm').style.display='block'; $('#loginForm').style.display='none' })
$('#loginForm').addEventListener('submit', e=>{ e.preventDefault(); const ok=login($('#loginUser').value,$('#loginPass').value); if(!ok.ok) return toast(ok.msg); updateSessionUI(); toast('เข้าสู่ระบบสำเร็จ') })
$('#signupForm').addEventListener('submit', e=>{ e.preventDefault(); const ok=signup($('#signUser').value,$('#signPass').value); if(!ok.ok) return toast(ok.msg); updateSessionUI(); toast('สมัครสำเร็จ') })
logoutBtn.addEventListener('click', ()=>{ logout(); updateSessionUI(); })

// Tabs
$$('.tab').forEach(btn=>btn.addEventListener('click',()=>{
  $$('.tab').forEach(b=>b.classList.remove('active')); btn.classList.add('active');
  const name=btn.dataset.tab;
  $('#tab-homeworks').style.display = name==='homeworks'?'grid':'none';
  $('#tab-schedule').style.display  = name==='schedule' ?'grid':'none';
  $('#tab-upcoming').style.display  = name==='upcoming' ?'grid':'none';
}))

// Homeworks
const hwForm = $('#hwForm');
hwForm.addEventListener('submit', e=>{
  e.preventDefault();
  const list=getHomeworks();
  const item={ id:uid(), subject:$('#hwSubject').value.trim(), detail:$('#hwDetail').value.trim(), due:new Date($('#hwDue').value).getTime(), leadMin:parseInt($('#hwLead').value,10), done:false };
  if(!item.subject||!item.due) return toast('กรอกข้อมูลให้ครบ');
  list.push(item); setHomeworks(list); hwForm.reset(); toast('เพิ่มการบ้านแล้ว'); renderHomeworks(); renderUpcoming(); scheduleReminder(item);
})
function renderHomeworks(){
  const list=getHomeworks().sort((a,b)=>a.due-b.due);
  const box=$('#hwList'); box.innerHTML=''; if(list.length===0){ box.innerHTML='<p class="muted">ยังไม่มีการบ้าน</p>'; return }
  list.forEach(it=>{
    const row=document.createElement('div'); row.className='item';
    const cb=document.createElement('input'); cb.type='checkbox'; cb.checked=!!it.done; cb.addEventListener('change',()=>{ it.done=cb.checked; setHomeworks(list); renderHomeworks(); renderUpcoming() })
    const mid=document.createElement('div');
    const h=document.createElement('div'); h.innerHTML=`<strong>${it.subject}</strong> — <span class="muted">ครบ: ${fmtDateTime(it.due)}</span>`; if(it.done) h.classList.add('status-done');
    const p=document.createElement('div'); p.textContent=it.detail||''; mid.append(h,p);
    const right=document.createElement('div'); right.className='inline';
    const dueSoon=(it.due-Date.now())<=48*60*60*1000;
    const bd=document.createElement('span'); bd.className='badge'+(dueSoon && !it.done?' soon':''); bd.textContent=dueSoon?'ใกล้ครบ':'กำลังทำ';
    const del=document.createElement('button'); del.className='btn small ghost'; del.textContent='ลบ'; del.addEventListener('click',()=>{ const idx=list.findIndex(x=>x.id===it.id); list.splice(idx,1); setHomeworks(list); renderHomeworks(); renderUpcoming() })
    right.append(bd,del); row.append(cb,mid,right); box.append(row);
  })
}

// Schedule
const scForm=$('#scForm');
scForm.addEventListener('submit', e=>{
  e.preventDefault();
  const list=getSchedule();
  const item={ id:uid(), subject:$('#scSubject').value.trim(), room:$('#scRoom').value.trim(), day:parseInt($('#scDay').value,10), start:$('#scStart').value, end:$('#scEnd').value };
  if(!item.subject||!item.start||!item.end) return toast('กรอกข้อมูลให้ครบ');
  list.push(item); setSchedule(list); scForm.reset(); toast('เพิ่มวิชาลงตารางแล้ว'); renderSchedule();
})
let weeklyMode=false; $('#viewDaily').addEventListener('click',()=>{ weeklyMode=false; renderSchedule() })
$('#viewWeekly').addEventListener('click',()=>{ weeklyMode=true; renderSchedule() })
function renderSchedule(){
  const holder=$('#scheduleView'); holder.innerHTML='';
  const list=getSchedule().sort((a,b)=> a.day-b.day || a.start.localeCompare(b.start));
  if(list.length===0){ holder.innerHTML='<p class="muted">ยังไม่มีตารางเรียน</p>'; return }
  if(!weeklyMode){
    const today=new Date().getDay(); const todayList=list.filter(x=>x.day===today);
    if(todayList.length===0){ holder.innerHTML=`<p class="muted">วันนี้ (${fullDayNames[today]}) ไม่มีเรียน</p>`; return }
    const table=document.createElement('table'); table.className='table';
    table.innerHTML='<thead><tr><th>เวลา</th><th>วิชา</th><th>ห้อง</th></tr></thead>';
    const tb=document.createElement('tbody');
    todayList.forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${r.start}–${r.end}</td><td>${r.subject}</td><td>${r.room||'-'}</td>`; tb.appendChild(tr) });
    table.appendChild(tb); holder.appendChild(table);
  }else{
    const table=document.createElement('table'); table.className='table';
    table.innerHTML='<thead><tr><th>วัน/เวลา</th><th>เริ่ม</th><th>สิ้นสุด</th><th>วิชา</th><th>ห้อง</th></tr></thead>';
    const tb=document.createElement('tbody');
    list.forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${fullDayNames[r.day]}</td><td>${r.start}</td><td>${r.end}</td><td>${r.subject}</td><td>${r.room||'-'}</td>`; tb.appendChild(tr) });
    table.appendChild(tb); holder.appendChild(table);
  }
}

// Upcoming
function renderUpcoming(){
  const box=$('#nearList'); box.innerHTML='';
  const now=Date.now(); const twoDays=now+48*60*60*1000;
  const items=getHomeworks().filter(x=>!x.done && x.due>=now && x.due<=twoDays).sort((a,b)=>a.due-b.due);
  if(items.length===0){ box.innerHTML='<p class="muted">ไม่มีงานเร่งด่วนใน 48 ชั่วโมง</p>'; }
  items.forEach(it=>{ const row=document.createElement('div'); row.className='item'; row.innerHTML=`<div class="badge soon">ใกล้ครบ</div><div><div><strong>${it.subject}</strong> — <span class="muted">${fmtDateTime(it.due)}</span></div><div>${it.detail||''}</div></div>`; box.append(row) });
  const all=getHomeworks(); const done=all.filter(x=>x.done).length; const pending=all.length-done; $('#summaryBox').innerHTML=`<span class="chip">ทั้งหมด ${all.length}</span><span class="chip">ค้าง ${pending}</span><span class="chip">เสร็จแล้ว ${done}</span>`;
}

// Notifications
const notifyBtn=$('#notifyBtn');
notifyBtn.addEventListener('click', async ()=>{
  if(!('Notification' in window)) return toast('เบราว์เซอร์ไม่รองรับการแจ้งเตือน');
  let perm=Notification.permission; if(perm==='default') perm=await Notification.requestPermission();
  if(perm!=='granted') return toast('ไม่ได้รับอนุญาตการแจ้งเตือน'); toast('เปิดการแจ้งเตือนแล้ว');
})
function scheduleReminder(hw){ const map=getNotifiedMap(); const key=hw.id; if(!map[key]) map[key]={lead:false,due:false}; setNotifiedMap(map) }
function checkNotifications(){
  if(!('Notification' in window) || Notification.permission!=='granted') return;
  const now=Date.now(); const map=getNotifiedMap(); const list=getHomeworks();
  list.forEach(hw=>{
    const leadAt=hw.due - hw.leadMin*60*1000; const key=hw.id; if(!map[key]) map[key]={lead:false,due:false};
    if(!map[key].lead && now>=leadAt && now<hw.due && !hw.done){ new Notification(`เตือนล่วงหน้า: ${hw.subject}`, { body: hw.detail? hw.detail : `ครบกำหนด ${new Date(hw.due).toLocaleString('th-TH')}` }); map[key].lead=true; setNotifiedMap(map); }
    if(!map[key].due && now>=hw.due && !hw.done){ new Notification(`ครบกำหนดแล้ว: ${hw.subject}`, { body: hw.detail || 'ถึงเวลาส่งงาน!' }); map[key].due=true; setNotifiedMap(map); }
  })
}
setInterval(checkNotifications, 60*1000);

// Init
function renderAll(){ renderHomeworks(); renderSchedule(); renderUpcoming(); }
updateSessionUI();