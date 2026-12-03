'use strict';
const config = window.PELITA_CONFIG;
const bank = window.PELITA_QUESTIONS;
const codes = ['A','B','C','D'];
const ids = Array.from({length:30}, (_, i) => 'M-'+String(i+1).padStart(2,'0'));
const positions = bank.flatMap((section, s) => section.map((_, q) => [s,q]));
const app = document.querySelector('#app');
const endpoint = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(config.endpoint) ? config.endpoint : '';
const storageKey = 'pelita:' + config.version + ':' + (config.demo ? 'demo' : endpoint);
const completionKey = 'pelita:selesai:' + (config.demo ? 'demo' : endpoint);
const prompts = [
  'Pilih dua pernyataan yang paling menggambarkan dirimu.',
  'Pilih satu yang paling menggambarkan dirimu dan satu yang paling tidak menggambarkan dirimu.',
  'Apa yang paling mungkin kamu lakukan terlebih dahulu?'
];
const instructions = [
  [
    'Bagian ini berisi 15 nomor. Tiap nomor menampilkan empat pernyataan singkat tentang cara berpikir atau bekerja.',
    'Pilih tepat dua pernyataan yang paling menggambarkan kebiasaanmu. Urutan memilihnya bebas.',
    'Untuk mengganti pilihan, ketuk kembali pilihan yang sudah ditandai, lalu pilih penggantinya.'
  ],
  [
    'Bagian ini berisi 24 nomor. Setiap nomor memuat empat gambaran diri.',
    'Tandai satu pilihan sebagai P (paling menggambarkan dirimu) dan satu pilihan lain sebagai K (paling tidak menggambarkan dirimu).',
    'P dan K harus berada pada dua pernyataan yang berbeda. Kamu bisa mengubah pilihan sebelum menekan Lanjut.'
  ],
  [
    'Bagian ini berisi 16 situasi dari tugas kelompok, kegiatan kampus, dan pendampingan.',
    'Baca situasinya, bayangkan kamu ada di sana, lalu pilih satu dari empat tindakan yang paling mungkin kamu lakukan terlebih dahulu.',
    'Pilih tindakan yang paling mendekati kebiasaanmu. Setelah nomor terakhir, kamu bisa memeriksa ID dan nama sebelum mengirim seluruh jawaban.'
  ]
];
let storeAvailable = true;
let state = readState();
let finished = readCompletion() || !!state?.done;
if (finished) completeSession();
let pending = null;
let notice = '';
function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved.name === 'string' && saved.name.trim() && ids.includes(saved.id) && saved.answers?.length === 3 && saved.order?.length === bank[2].length && Number.isInteger(saved.step) && saved.step >= 0 && saved.step <= positions.length) return saved;
  } catch { storeAvailable = false; }
  return null;
}
function readCompletion() {
  try { return localStorage.getItem(completionKey) === '1'; }
  catch { storeAvailable = false; return false; }
}
function completeSession() {
  finished = true;
  try {
    localStorage.setItem(completionKey,'1');
    localStorage.removeItem(storageKey);
  } catch {
    storeAvailable = false;
    if (state) {
      state.done = true;
      save();
    }
  }
  state = null;
}
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); }
  catch { storeAvailable = false; }
}
function randomOrder() {
  const order = codes.slice();
  for (let i = order.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [order[i],order[j]] = [order[j],order[i]];
  }
  return order;
}
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function button(text, action, className='', disabled=false) {
  const el = node('button',text,className);
  el.type = 'button';
  el.disabled = disabled;
  el.addEventListener('click', action);
  return el;
}
function pressed(el, checked) {
  el.setAttribute('aria-pressed', String(checked));
  return el;
}
function panel() {
  const el = node('section',undefined,'panel');
  app.replaceChildren(el);
  if (config.demo) el.append(node('p','Mode uji coba. Gunakan data simulasi.','demo'));
  return el;
}
function jump(step) {
  state.step = step;
  notice = '';
  save();
  render();
  document.querySelector('h1')?.focus();
  window.scrollTo(0,0);
}
function heading(parent,text) {
  const h = node('h1',text);
  h.tabIndex = -1;
  parent.append(h);
}
function renderStart(parent, editing = null, returnStep = positions.length) {
  heading(parent,editing ? 'Koreksi identitas' : 'Asesmen Calon Mentor');
  const label = node('label','ID calon');
  label.htmlFor = 'candidate';
  const select = node('select');
  select.id = 'candidate';
  const placeholder = node('option','Pilih ID calon');
  placeholder.value = '';
  select.append(placeholder);
  for (const id of ids) select.append(new Option(id,id));
  const nameLabel = node('label','Nama lengkap');
  nameLabel.htmlFor = 'full-name';
  const nameInput = node('input');
  nameInput.id = 'full-name';
  nameInput.type = 'text';
  nameInput.autocomplete = 'name';
  nameInput.maxLength = 120;
  const nameNotice = node('p','','note');
  nameNotice.setAttribute('aria-live','polite');
  const validName = () => {
    const name = nameInput.value.trim();
    return name.length > 0 && name.length <= 120 && !/^[=+@'-]/.test(name);
  };
  const start = button(editing ? 'Simpan identitas' : 'Mulai', () => {
    if (!ids.includes(select.value) || !validName()) return;
    if (editing) {
      state = {...editing,id:select.value,name:nameInput.value.trim(),confirmed:false};
      return jump(returnStep);
    }
    state = {
      id:select.value, name:nameInput.value.trim(), step:0, done:false,
      answers:bank.map(section => section.map(() => null)),
      order:bank[2].map(randomOrder)
    };
    jump(0);
  },'primary',true);
  function updateStart() {
    start.disabled = !ids.includes(select.value) || !validName() || (!config.demo && !endpoint);
    nameNotice.textContent = nameInput.value.trim() && !validName() ? 'Isi nama lengkap sesuai data pendaftaran.' : '';
  }
  select.addEventListener('change',updateStart);
  nameInput.addEventListener('input',updateStart);
  parent.append(node('p','Pilih ID yang diberikan panitia dan isi nama lengkap.'),label,select,
    node('p','Pastikan ID yang dipilih sama dengan ID dari panitia.','note'),nameLabel,nameInput,nameNotice);
  const nav = node('div',undefined,'nav');
  nav.append(start);
  parent.append(nav);
  if (editing) {
    select.value=editing.id;
    nameInput.value=editing.name;
    updateStart();
    nav.append(button('Batal',render));
  }
  if (!config.demo && !endpoint) parent.append(node('p','Pengumpulan belum tersedia. Hubungi panitia.','err'));
}
function complete(s,a) {
  if (s === 0) return Array.isArray(a) && a.length === 2 && a.every(x=>codes.includes(x)) && a[0]!==a[1];
  if (s === 1) return !!a && codes.includes(a.p) && codes.includes(a.k) && a.p!==a.k;
  return codes.includes(a);
}
function renderInstructions(parent,s) {
  heading(parent,'Asesmen '+(s+1));
  parent.append(node('h2','Petunjuk pengerjaan'));
  const steps=node('ul',undefined,'instructions');
  for(const text of instructions[s]) steps.append(node('li',text));
  parent.append(steps);
  const nav=node('div',undefined,'nav');
  nav.append(button('Kembali',()=>{
    if (s>0) return jump(state.step-1);
    renderStart(panel(),state,0);
  }));
  nav.append(button('Mulai Asesmen '+(s+1),()=>{
    state.instructionsSeen ??= [];
    state.instructionsSeen[s]=true;
    jump(state.step);
  },'primary'));
  parent.append(nav);
}
function renderQuestion(parent,s,q) {
  const a = state.answers[s][q];
  const meta = node('div',undefined,'meta');
  meta.append(node('span',state.id),node('span',`${q+1} dari ${bank[s].length}`));
  parent.append(meta);
  heading(parent,'Asesmen '+(s+1));
  const progress = node('progress',undefined,'bar');
  progress.max = bank[s].length;
  progress.value = state.answers[s].filter(x=>complete(s,x)).length;
  progress.setAttribute('aria-label','Jumlah soal terjawab pada bagian ini');
  parent.append(progress);
  const row = bank[s][q];
  if (s === 2) parent.append(node('p',row[0],'ctx'),node('p',row[1]));
  parent.append(node('p',prompts[s]));
  const list = node('div',undefined,'list');
  const order = s === 2 ? state.order[q] : codes;
  function pick(value, focusId) {
    state.answers[s][q] = value;
    state.confirmed = false;
    save();
    render();
    document.getElementById(focusId)?.focus({preventScroll:true});
  }
  for (const [i,code] of order.entries()) {
    const text = row[codes.indexOf(code)+(s===2?2:0)];
    const id = 'opt-'+code;
    if (s === 1) {
      const pair = node('div',undefined,'pair');
      pair.append(node('strong',text));
      const actions = node('div',undefined,'pair-actions');
      for (const [type,label] of [['p','Paling menggambarkan'],['k','Paling tidak menggambarkan']]) {
        const other = type==='p'?'k':'p';
        const control = pressed(button(label,() => {
          const value = {...(a || {})};
          if (value[type]===code) delete value[type];
          else {
            value[type]=code;
            if (value[other]===code) delete value[other];
          }
          pick(value,id+type);
        },'pick'),a?.[type]===code);
        control.id = id+type;
        control.setAttribute('aria-label',label+': '+text);
        actions.append(control);
      }
      pair.append(actions);
      list.append(pair);
    } else {
      const current = Array.isArray(a) ? a : [];
      const selected = s===0 ? current.includes(code) : a===code;
      const option = pressed(button('', () => {
        if (s === 2) return pick(code,id);
        if (selected) return pick(current.filter(x=>x!==code),id);
        if (current.length<2) return pick([...current,code].sort(),id);
        const msg = document.getElementById('choice-status');
        if (msg) msg.textContent = 'Batalkan salah satu pilihan sebelum memilih yang lain.';
      },'choice'),selected);
      option.id = id;
      option.append(node('span',codes[i],'letter'),document.createTextNode(text));
      list.append(option);
    }
  }
  parent.append(list);
  const msg = node('p',s===0 ? `${Array.isArray(a)?a.length:0} dari 2 dipilih` : '', 'note');
  msg.id = 'choice-status';
  msg.setAttribute('aria-live','polite');
  parent.append(msg);
  if (!storeAvailable) parent.append(node('p','Progres hanya tersedia selama halaman ini tetap terbuka.','note'));
  const nav = node('div',undefined,'nav');
  nav.append(button(q===0?'Kembali ke petunjuk':'Kembali',()=>{
    if (q>0) return jump(state.step-1);
    state.instructionsSeen ??= [];
    state.instructionsSeen[s]=false;
    jump(state.step);
  }),button(state.step===positions.length-1?'Periksa jawaban':'Lanjut',()=>jump(state.step+1),'primary',!complete(s,a)));
  parent.append(nav);
}
function renderReview(parent) {
  heading(parent,'Periksa jawaban');
  parent.append(node('p',state.id+' · '+state.name),node('p','Pastikan ID yang dipilih sama dengan ID dari panitia sebelum mengirim.','note'));
  const summary = node('ul',undefined,'review');
  for (let s=0;s<bank.length;s++) {
    const count=state.answers[s].filter(a=>complete(s,a)).length;
    summary.append(node('li',`Asesmen ${s+1}: ${count} dari ${bank[s].length} terjawab`));
  }
  parent.append(summary);
  if (notice) {
    const message=node('p',notice,'err');
    message.setAttribute('role','alert');
    parent.append(message);
  }
  const allAnswered=positions.every(([s,q])=>complete(s,state.answers[s][q]));
  if (!pending) parent.append(button('Koreksi ID atau nama',()=>editIdentity(parent),'identity-edit'));
  const confirmLabel=node('label',undefined,'identity-confirm');
  const confirm=node('input');
  confirm.id='confirm-submission';
  confirm.type='checkbox';
  confirm.checked=!!state.confirmed;
  confirm.disabled=!!pending || !allAnswered;
  const hint=node('p','','note');
  hint.id='submit-hint';
  hint.setAttribute('aria-live','polite');
  const send=button(pending?'Menyimpan…':'Kirim jawaban',submit,'primary');
  send.setAttribute('aria-describedby','submit-hint');
  function updateSend() {
    send.disabled=!!pending || !allAnswered || !confirm.checked;
    hint.textContent=pending?'Sedang menyimpan jawaban.'
      : !allAnswered ? 'Lengkapi semua jawaban sebelum mengirim.'
      : !confirm.checked ? 'Centang kotak di atas agar tombol Kirim jawaban aktif.'
      : 'Tombol Kirim jawaban sudah aktif.';
  }
  confirm.addEventListener('change',()=>{
    state.confirmed=confirm.checked;
    save();
    updateSend();
  });
  confirmLabel.append(confirm,document.createTextNode('Saya sudah memeriksa ID, nama lengkap, dan jawaban saya.'));
  updateSend();
  const nav=node('div',undefined,'nav');
  nav.append(button('Kembali',()=>jump(state.step-1),'',!!pending),send);
  parent.append(confirmLabel,hint,nav);
}
function editIdentity(parent) {
  parent.replaceChildren();
  renderStart(parent,state);
}
function render() {
  const parent=panel();
  if (finished || readCompletion()) {
    heading(parent,'Terima kasih');
    parent.append(node('p',config.demo?'Simulasi selesai. Formulir ini sudah ditutup di browser ini.':'Jawaban Anda telah kami terima. Silakan menunggu informasi berikutnya dari panitia.'));
    return;
  }
  if (!state) return renderStart(parent);
  if (state.step===positions.length) return renderReview(parent);
  const [s,q]=positions[state.step];
  if (q===0 && !state.instructionsSeen?.[s]) return renderInstructions(parent,s);
  renderQuestion(parent,s,q);
}
function submit() {
  if (finished || readCompletion()) return render();
  if (pending || !state?.confirmed) return;
  const missing=positions.findIndex(([s,q])=>!complete(s,state.answers[s][q]));
  if (missing!==-1) return jump(missing);
  if (config.demo) {
    completeSession();
    render();
    return;
  }
  if (!endpoint || location.origin==='null') {
    notice='Pengiriman belum tersedia. Hubungi panitia.';
    return render();
  }
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  const nonce=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  const form=node('form');
  form.method='post';
  form.action=endpoint;
  form.target='pelita-transport';
  form.hidden=true;
  const field=node('input');
  field.name='response';
  field.value=JSON.stringify({id:state.id,name:state.name,version:config.version,answers:state.answers,nonce,origin:location.origin});
  form.append(field);
  document.body.append(form);
  pending={nonce,timer:setTimeout(()=>{
    pending=null;
    notice='Penerimaan belum terkonfirmasi. Coba kirim lagi tanpa mengubah jawaban.';
    render();
  },20000)};
  notice='';
  render();
  form.submit();
  form.remove();
}
window.addEventListener('message',({origin,data})=>{
  if (!pending || !data || data.kind!=='pelita-receipt' || data.nonce!==pending.nonce) return;
  if (!/^https:\/\/(?:script\.google\.com|[a-z0-9-]+(?:[.]|-)script[.]googleusercontent[.]com|script[.]googleusercontent[.]com)$/i.test(origin)) return;
  clearTimeout(pending.timer);
  pending=null;
  if(data.status==='saved') {
    completeSession();
  } else {
    notice=data.status==='conflict'
      ? 'ID ini sudah memiliki jawaban berbeda. Hubungi panitia sebelum mengirim ulang.'
      : 'Jawaban belum terkonfirmasi. Coba kirim ulang atau hubungi panitia.';
  }
  render();
});
window.addEventListener('storage',event=>{
  if (event.key!==completionKey || event.newValue!=='1') return;
  if (pending) clearTimeout(pending.timer);
  pending=null;
  completeSession();
  render();
});
render();
