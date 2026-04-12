// Initialize Socket connection
const socket = io();

const state = { username:'', roomCode:'', timerSecs:300, msgCount:0, vanishedCount:0, sessionStart:Date.now(), rooms:[], activeRoom:0, emojiOpen:false, uptimeInterval:null };
const GRADS=['linear-gradient(135deg,#3ecfff,#7c3aed)','linear-gradient(135deg,#f472b6,#7c3aed)','linear-gradient(135deg,#10b981,#3ecfff)','linear-gradient(135deg,#f59e0b,#ef4444)','linear-gradient(135deg,#a78bfa,#3ecfff)'];
const ROOM_EMOJIS=['🌀','🔮','👁','🌌','🕳','💠','🧿','⚡','🔭','🛸'];

const getGrad=n=>{let h=0;for(let c of n)h=(h*31+c.charCodeAt(0))%GRADS.length;return GRADS[h]};
const getRoomEmoji=n=>{let h=0;for(let c of n)h=(h*31+c.charCodeAt(0))%ROOM_EMOJIS.length;return ROOM_EMOJIS[h]};
const escHtml=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const formatTimer=s=>{if(s===0)return'∞';if(s===-1)return'on read';if(s<60)return s+'s';if(s<3600)return Math.floor(s/60)+'m';return Math.floor(s/3600)+'h'};

// Particles
(()=>{const el=document.getElementById('particles');for(let i=0;i<16;i++){const p=document.createElement('div');p.className='particle';p.style.left=Math.random()*100+'%';p.style.setProperty('--dur',(6+Math.random()*8)+'s');p.style.setProperty('--delay',(Math.random()*10)+'s');if(Math.random()>0.5)p.style.background='var(--accent2)';el.appendChild(p);}})();

function showScreen(id){document.querySelectorAll('.screen').forEach(s=>s.classList.add('hidden'));document.getElementById(id).classList.remove('hidden');}
function openSidebar(){document.getElementById('sidebar').classList.add('open');document.getElementById('sidebar-overlay').classList.add('show');}
function closeSidebar(){document.getElementById('sidebar').classList.remove('open');document.getElementById('sidebar-overlay').classList.remove('show');}
function openInfoSheet(){syncSheet();document.getElementById('info-sheet').classList.add('open');document.getElementById('sheet-overlay').classList.add('show');}
function closeInfoSheet(){document.getElementById('info-sheet').classList.remove('open');document.getElementById('sheet-overlay').classList.remove('show');}
function syncSheet(){document.getElementById('sheet-code-val').textContent=state.roomCode;document.getElementById('sheet-stat-msgs').textContent=state.msgCount;document.getElementById('sheet-stat-online').textContent=document.getElementById('stat-online').textContent;document.getElementById('sheet-stat-vanished').textContent=state.vanishedCount;document.getElementById('sheet-stat-uptime').textContent=document.getElementById('stat-uptime').textContent;}
function showModal(id){document.getElementById(id).classList.remove('hidden');}
function hideModal(id){document.getElementById(id).classList.add('hidden');}
function showNewRoomModal(){closeSidebar();showModal('new-room-modal');}

function goToRoomSetup(){const n=document.getElementById('username-input').value.trim();if(!n){showToast('🎭 Choose an alias first','warn');return;}state.username=n;showScreen('room-setup');}
function goBack(){showScreen('landing');}
function joinRoom(){const n=document.getElementById('username-input').value.trim();const c=document.getElementById('join-code-input').value.trim().toUpperCase();if(!n){showToast('🎭 Choose an alias first','warn');return;}if(!c||c.length<4){showToast('🔑 Enter a valid room code','warn');return;}state.username=n;state.roomCode=c;launchChat('Joined room');}
function selectTimer(btn,secs){document.querySelectorAll('.timer-btn').forEach(b=>b.classList.remove('active'));btn.classList.add('active');state.timerSecs=secs;}
function createRoom(){const ch='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';state.roomCode=Array.from({length:6},()=>ch[Math.floor(Math.random()*ch.length)]).join('');launchChat('Room created');}
function generateRoomName(){const a=['Shadow','Ghost','Void','Phantom','Dark','Cipher','Zero','Echo','Neon','Flux'];const b=['Lounge','Nexus','Den','Vault','Sanctum','Matrix','Core','Grid','Realm','Node'];return a[Math.floor(Math.random()*a.length)]+' '+b[Math.floor(Math.random()*b.length)];}

function launchChat(msg){
  const rn=generateRoomName();
  state.rooms=[{id:1,name:rn,code:state.roomCode,emoji:getRoomEmoji(rn),messages:[],unread:0}];
  state.activeRoom=0;
  document.getElementById('sidebar-username').textContent=state.username;
  document.getElementById('sidebar-avatar').textContent=state.username[0].toUpperCase();
  document.getElementById('sidebar-avatar').style.background=getGrad(state.username);
  document.getElementById('room-code-display').textContent=state.roomCode;
  
  // TELL SERVER TO JOIN ROOM
  socket.emit('join_room', state.roomCode);

  renderRoomList();renderMembers();updateTimerDisplay();
  showScreen('chat');
  addSystemMsg(`🔐 ${msg} — Room ${state.roomCode} is live`);
  addSystemMsg(`⏱ Messages vanish in ${formatTimer(state.timerSecs)}`);
  if(state.uptimeInterval)clearInterval(state.uptimeInterval);
  state.uptimeInterval=setInterval(updateUptime,60000);updateUptime();
}

function sendMessage(){
  const inp=document.getElementById('msg-input');const text=inp.value.trim();if(!text)return;
  const msg={id:++state.msgCount,text,sender:state.username,own:true,time:new Date(),timer:state.timerSecs};
  
  // Render on own screen
  state.rooms[state.activeRoom].messages.push(msg); 
  renderMessage(msg);
  
  // SEND TO SERVER
  socket.emit('send_message', {
    roomCode: state.roomCode,
    text: text,
    sender: state.username,
    timer: state.timerSecs
  });
  
  inp.value='';inp.style.height='auto';scrollToBottom();
  document.getElementById('stat-msgs').textContent=state.msgCount;
  if(state.timerSecs>0&&state.timerSecs!==-1)scheduleVanish(msg.id,state.timerSecs);
}

function renderMessage(msg){
  const area=document.getElementById('messages');const row=document.createElement('div');
  row.className='msg-row'+(msg.own?' own':'');row.id='msg-'+msg.id;
  const grad=getGrad(msg.sender);const timeStr=msg.time.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  let timerHtml='';
  if(msg.timer>0)timerHtml=`<span class="msg-timer">💨 ${formatTimer(msg.timer)}</span>`;
  else if(msg.timer===-1)timerHtml=`<span class="msg-timer">👁 on read</span>`;
  row.innerHTML=`
    <div class="msg-avatar" style="background:${grad}">${msg.sender[0].toUpperCase()}</div>
    <div class="msg-content">
      ${!msg.own?`<div class="msg-name">${escHtml(msg.sender)}</div>`:''}
      <div class="bubble ${msg.own?'own':'them'}" data-id="${msg.id}">${escHtml(msg.text).replace(/\n/g,'<br>')}</div>
      <div class="msg-reactions" id="reactions-${msg.id}"></div>
      <div class="msg-footer">${timerHtml}<span class="msg-time">${timeStr}</span>${msg.own?'<span class="read-status">✓✓</span>':''}</div>
    </div>`;
  let lastTap=0;
  row.querySelector('.bubble').addEventListener('click',e=>{
    const now=Date.now();if(now-lastTap<400){showReactions(msg.id);e.preventDefault();}lastTap=now;
  });
  area.appendChild(row);
}

function addSystemMsg(text){const area=document.getElementById('messages');const el=document.createElement('div');el.className='sys-msg';el.innerHTML=`<span>${text}</span>`;area.appendChild(el);scrollToBottom();}

function scheduleVanish(id,secs){setTimeout(()=>{const row=document.getElementById('msg-'+id);if(!row)return;const b=row.querySelector('.bubble');if(b){b.classList.add('vanishing');setTimeout(()=>{row.remove();state.vanishedCount++;document.getElementById('stat-vanished').textContent=state.vanishedCount;},900);}},secs*1000);}
function scrollToBottom(){const a=document.getElementById('messages');requestAnimationFrame(()=>{a.scrollTop=a.scrollHeight;});}

const RXEMOJIS=['❤️','😂','🔥','💀','👀','🤯','✨','💜'];
function showReactions(id){
  const ex=document.getElementById('reaction-popup');if(ex)ex.remove();
  const row=document.getElementById('msg-'+id);if(!row)return;
  const popup=document.createElement('div');popup.id='reaction-popup';
  popup.style.cssText='position:fixed;z-index:200;background:var(--surface2);border:1px solid var(--border);border-radius:16px;padding:0.4rem;display:flex;gap:0.1rem;box-shadow:0 8px 30px rgba(0,0,0,0.5);animation:toast-in 0.25s ease;';
  RXEMOJIS.forEach(emoji=>{const btn=document.createElement('button');btn.className='emoji-btn';btn.textContent=emoji;btn.onclick=()=>{addReaction(id,emoji);popup.remove();};popup.appendChild(btn);});
  const rect=row.getBoundingClientRect();
  popup.style.top=Math.max(8,rect.top-66)+'px';
  popup.style.left=Math.min(window.innerWidth-290,Math.max(8,rect.left))+'px';
  document.body.appendChild(popup);
  setTimeout(()=>document.addEventListener('click',()=>popup.remove(),{once:true}),50);
}
function addReaction(msgId,emoji){const el=document.getElementById('reactions-'+msgId);if(!el)return;const ex=el.querySelector(`[data-emoji="${emoji}"]`);if(ex){const s=ex.querySelector('span');s.textContent=parseInt(s.textContent)+1;return;}const r=document.createElement('div');r.className='reaction mine';r.dataset.emoji=emoji;r.innerHTML=`${emoji} <span>1</span>`;r.onclick=()=>addReaction(msgId,emoji);el.appendChild(r);}

function renderRoomList(){const list=document.getElementById('room-list');list.innerHTML='';state.rooms.forEach((room,i)=>{const item=document.createElement('div');item.className='room-item'+(i===state.activeRoom?' active':'');item.onclick=()=>{switchRoom(i);closeSidebar();};item.innerHTML=`<div class="room-avatar" style="background:linear-gradient(135deg,rgba(62,207,255,0.1),rgba(124,58,237,0.1));">${room.emoji}</div><div class="room-info"><div class="room-name">${escHtml(room.name)}</div><div class="room-preview">#${room.code}</div></div><div class="room-meta"><div class="room-time">now</div>${room.unread?`<div class="room-unread">${room.unread}</div>`:''}</div>`;list.appendChild(item);});}

function switchRoom(i){
  state.activeRoom=i;
  renderRoomList();
  const room=state.rooms[i];
  document.getElementById('header-room-name').textContent=room.name;
  document.getElementById('header-room-icon').textContent=room.emoji;
  document.getElementById('room-code-display').textContent=room.code;
  state.roomCode=room.code;
  
  socket.emit('join_room', state.roomCode);
  
  const msgArea = document.getElementById('messages');
  msgArea.innerHTML = '';
  room.messages.forEach(msg => renderMessage(msg));
  scrollToBottom();
}

function renderMembers(){
  const list=document.getElementById('members-list');
  const online=parseInt(document.getElementById('stat-online').textContent) || 1;
  let html = `<div class="member-item"><div class="avatar" style="background:${getGrad(state.username)};width:26px;height:26px;font-size:0.7rem;border-radius:8px;">${state.username[0].toUpperCase()}</div><div class="member-name">${escHtml(state.username)} <span style="font-size:0.6rem;color:var(--text-muted)">(you)</span></div><div class="member-status">● online</div></div>`;
  
  for(let i=1; i<online; i++) {
     html += `<div class="member-item"><div class="avatar" style="background:var(--surface3);width:26px;height:26px;font-size:0.7rem;border-radius:8px;">?</div><div class="member-name">Ghost ${i}</div><div class="member-status">● online</div></div>`;
  }
  list.innerHTML = html;
}

function updateTimerDisplay(){const t=formatTimer(state.timerSecs);document.getElementById('global-timer-val').textContent=t;const hint=document.getElementById('msg-vanish-hint');if(state.timerSecs===0)hint.textContent='💨 persists';else if(state.timerSecs===-1)hint.textContent='👁 on read';else hint.textContent=`💨 ${t}`;}
function updateUptime(){const v=Math.floor((Date.now()-state.sessionStart)/60000)+'m';document.getElementById('stat-uptime').textContent=v;}

function nukeChat(){showModal('nuke-modal');}

function confirmNuke(){
  document.getElementById('messages').innerHTML='';
  state.rooms[state.activeRoom].messages = [];
  hideModal('nuke-modal');
  addSystemMsg('💥 All messages obliterated');
  showToast('💥 Chat nuked','danger');
}

function leaveRoom(){if(state.uptimeInterval){clearInterval(state.uptimeInterval);state.uptimeInterval=null;}showToast('🚪 Leaving...','warn');setTimeout(()=>{showScreen('landing');document.getElementById('username-input').value='';document.getElementById('join-code-input').value='';},700);}
function copyCode(){navigator.clipboard.writeText(state.roomCode).then(()=>showToast('📋 Code copied!','success')).catch(()=>showToast(`📋 ${state.roomCode}`,'success'));}

function toggleEmoji(){state.emojiOpen=!state.emojiOpen;document.getElementById('emoji-picker').classList.toggle('show',state.emojiOpen);}
function insertEmoji(emoji){const inp=document.getElementById('msg-input');inp.value+=emoji;inp.focus();state.emojiOpen=false;document.getElementById('emoji-picker').classList.remove('show');}

function addNewRoom(){const name=document.getElementById('new-room-name').value.trim()||generateRoomName();const ch='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const code=Array.from({length:6},()=>ch[Math.floor(Math.random()*ch.length)]).join('');state.rooms.push({id:state.rooms.length+1,name,code,emoji:getRoomEmoji(name),messages:[],unread:0});renderRoomList();hideModal('new-room-modal');document.getElementById('new-room-name').value='';showToast(`🔮 "${name}" created`,'success');}

function showToast(text,type='success'){const c=document.getElementById('toasts');const t=document.createElement('div');t.className=`toast ${type}`;t.textContent=text;c.appendChild(t);setTimeout(()=>{t.style.cssText+='opacity:0;transform:translateY(8px);transition:all 0.3s;';setTimeout(()=>t.remove(),300);},3000);}
function handleKey(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage();}}
function autoResize(el){el.style.height='auto';el.style.height=Math.min(el.scrollHeight,96)+'px';}

document.addEventListener('click',e=>{if(!e.target.closest('.toolbar-btn')&&!e.target.closest('.emoji-picker-wrap')){state.emojiOpen=false;document.getElementById('emoji-picker')?.classList.remove('show');}});

if('visualViewport' in window){
  window.visualViewport.addEventListener('resize',()=>{
    const chatMain=document.querySelector('.chat-main');
    if(chatMain&&document.getElementById('chat').classList.contains('hidden')===false){
      chatMain.style.height=window.visualViewport.height+'px';
      if(window.innerHeight-window.visualViewport.height>100)scrollToBottom();
    }
  });
  window.visualViewport.addEventListener('scroll',()=>{ if(document.getElementById('msg-input')===document.activeElement)scrollToBottom(); });
}

updateTimerDisplay();

// --- SOCKET LISTENERS ---

// Catch incoming messages from other people
socket.on('receive_message', (data) => {
  const msg = {
    id: ++state.msgCount,
    text: data.text,
    sender: data.sender,
    own: false, // Make sure it renders on the left side
    time: new Date(),
    timer: data.timer
  };
  
  // Add it to your active room
  state.rooms[state.activeRoom].messages.push(msg);
  renderMessage(msg);
  scrollToBottom();
  
  document.getElementById('stat-msgs').textContent = state.msgCount;
  if (msg.timer > 0 && msg.timer !== -1) scheduleVanish(msg.id, msg.timer);
});

// Update the live user count when someone joins or leaves
socket.on('room_update', (data) => {
  document.getElementById('stat-online').textContent = data.online;
  document.getElementById('header-members').textContent = data.online + ' online';
  renderMembers();
});