const STATUSES = ["Menunggu Verifikasi", "Diproses", "Menunggu Informasi", "Selesai"];
let adminLoggedIn = false;
let expandedTicket = null;
let adminComplaints = [];

function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function dateText(value){return new Date(value).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"})}
function showToast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
function showPage(name){
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  document.getElementById("page-"+name).classList.add("active");
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
  if(name==="admin") updateAdminVisibility();
  window.scrollTo({top:0,behavior:"smooth"});
}
function makeTicket(){
  const d=new Date(),date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("");
  const bytes=new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const token=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("").toUpperCase();
  return "PCD-"+date+"-"+token;
}
document.getElementById("complaintForm").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,data=Object.fromEntries(new FormData(e.currentTarget).entries());
  const ticket=makeTicket();
  const {error}=await window.supabaseClient.from("complaints").insert({
    ticket,
    name:data.name,
    contact:data.contact,
    type:data.type,
    subject:data.subject,
    message:data.message
  });
  if(error){showToast("Laporan gagal disimpan. Periksa koneksi database atau coba lagi.");console.error("Supabase complaint insert failed:",error);return}
  form.reset();
  const box=document.getElementById("submittedBox");
  box.innerHTML=`<h3>Pengaduan berhasil dicatat!</h3><p>Berikut nomor tiket Anda. Simpan nomor ini untuk memantau perkembangan laporan.</p><div class="ticket-code">${escapeHTML(ticket)}</div><p class="muted">Nomor tiket juga dapat digunakan pada menu Lacak Pengaduan.</p><button class="btn secondary small" onclick="copyTicket('${ticket}')">Salin nomor tiket</button> <button class="btn primary small" onclick="document.getElementById('ticketInput').value='${ticket}';showPage('track');trackTicket('${ticket}')">Lacak sekarang</button>`;
  box.classList.remove("hidden");showToast("Pengaduan berhasil disimpan.");box.scrollIntoView({behavior:"smooth",block:"center"});
});
function copyTicket(ticket){if(navigator.clipboard){navigator.clipboard.writeText(ticket).then(()=>showToast("Nomor tiket disalin."),()=>showToast("Salin nomor tiket secara manual."))}else showToast("Nomor tiket: "+ticket)}
document.getElementById("trackForm").addEventListener("submit",e=>{e.preventDefault();trackTicket(document.getElementById("ticketInput").value.trim())});
async function trackTicket(ticket){
  const target=document.getElementById("trackResult");
  const {data,error}=await window.supabaseClient.rpc("track_complaint",{p_ticket:ticket.toUpperCase()});
  if(error){target.innerHTML='<div class="panel empty-state">Pelacakan gagal dimuat. Coba lagi beberapa saat.</div>';showToast("Tidak dapat menghubungi database.");console.error("Supabase tracking failed:",error);return}
  const item=Array.isArray(data)?data[0]:data;
  if(!item){target.innerHTML='<div class="panel empty-state">Nomor tiket tidak ditemukan. Periksa kembali penulisan nomor tiket.</div>';return}
  const done=item.status==="Selesai",process=item.status==="Diproses"||item.status==="Menunggu Informasi";
  target.innerHTML=`<div class="panel result-card"><div class="result-head"><div><span class="eyebrow">DETAIL LAPORAN</span><h2>${escapeHTML(item.subject)}</h2><div class="muted">Tiket: <b>${escapeHTML(item.ticket)}</b> • Dikirim ${dateText(item.created_at)}</div></div><span class="status-pill ${done?"done":process?"process":""}">${escapeHTML(item.status)}</span></div><div style="padding-top:15px"><div class="muted">Jenis: ${escapeHTML(item.type)}</div><p class="muted">Demi menjaga kerahasiaan, rincian laporan tidak ditampilkan pada halaman pelacakan publik.</p></div><h3 style="font:700 14px Manrope;margin-top:25px">Riwayat Status</h3><div class="timeline">${(item.history||[]).slice().reverse().map(h=>`<div class="timeline-item"><b>${escapeHTML(h.status)}</b><p>${escapeHTML(h.note||"Status diperbarui.")}</p><small class="muted">${dateText(h.at)}</small></div>`).join("")}</div></div>`;
}
document.getElementById("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,d=Object.fromEntries(new FormData(e.currentTarget).entries());
  const {data,error}=await window.supabaseClient.auth.signInWithPassword({email:d.email,password:d.password});
  if(error){showToast("Email atau password admin tidak sesuai.");console.error("Supabase admin sign-in failed:",error);return}
  if(data.user.app_metadata?.role!=="admin"){
    await window.supabaseClient.auth.signOut();
    showToast("Akun ini belum memiliki akses admin.");
    return;
  }
  adminLoggedIn=true;form.reset();updateAdminVisibility();showToast("Berhasil masuk sebagai admin.");
});
async function updateAdminVisibility(){
  const {data,error}=await window.supabaseClient.auth.getSession();
  if(error){showToast("Status login gagal diperiksa.");console.error("Supabase session check failed:",error);return}
  adminLoggedIn=Boolean(data.session&&data.session.user.app_metadata?.role==="admin");
  document.getElementById("adminLogin").classList.toggle("hidden",adminLoggedIn);
  document.getElementById("adminPanel").classList.toggle("hidden",!adminLoggedIn);
  if(adminLoggedIn)renderAdmin();
}
async function logoutAdmin(){
  const {error}=await window.supabaseClient.auth.signOut();
  if(error){showToast("Gagal keluar dari akun.");console.error("Supabase sign-out failed:",error);return}
  adminLoggedIn=false;expandedTicket=null;updateAdminVisibility();showToast("Anda telah keluar.");
}
async function renderAdmin(){
  if(!adminLoggedIn)return;
  const list=document.getElementById("complaintList");
  const [{data:complaints,error:complaintsError},{data:history,error:historyError}]=await Promise.all([
    window.supabaseClient.from("complaints").select("*").order("created_at",{ascending:false}),
    window.supabaseClient.from("complaint_history").select("*").order("created_at",{ascending:true})
  ]);
  if(complaintsError||historyError){
    list.innerHTML='<div class="empty-state">Data dashboard gagal dimuat. Periksa akses admin dan koneksi.</div>';
    showToast("Gagal memuat data database.");
    console.error("Supabase admin data load failed:",complaintsError||historyError);
    return;
  }
  const items=complaints.map(x=>({...x,history:history.filter(h=>h.ticket===x.ticket)}));
  adminComplaints=items;
  const q=(document.getElementById("adminSearch").value||"").toLowerCase(),filter=document.getElementById("statusFilter").value;
  document.getElementById("statTotal").textContent=items.length;
  document.getElementById("statWaiting").textContent=items.filter(x=>x.status==="Menunggu Verifikasi").length;
  document.getElementById("statProcess").textContent=items.filter(x=>x.status==="Diproses"||x.status==="Menunggu Informasi").length;
  document.getElementById("statDone").textContent=items.filter(x=>x.status==="Selesai").length;
  const filtered=items.filter(x=>(!filter||x.status===filter)&&[x.ticket,x.name,x.subject].join(" ").toLowerCase().includes(q));
  if(!filtered.length){list.innerHTML='<div class="empty-state">Belum ada laporan yang cocok. Pengaduan yang dikirim melalui halaman masyarakat akan muncul di sini.</div>';return}
  list.innerHTML=filtered.map(x=>`<article class="complaint-item"><div><span class="muted">${escapeHTML(x.ticket)} • ${dateText(x.created_at)}</span><h3>${escapeHTML(x.subject)}</h3><p>${escapeHTML(x.name)} • ${escapeHTML(x.type)}</p><span class="status-pill ${x.status==="Selesai"?"done":x.status==="Diproses"||x.status==="Menunggu Informasi"?"process":""}">${escapeHTML(x.status)}</span></div><div class="complaint-actions"><select aria-label="Ubah status ${escapeHTML(x.ticket)}" id="status-${x.ticket}">${STATUSES.map(s=>`<option ${x.status===s?"selected":""}>${s}</option>`).join("")}</select><button class="btn secondary" onclick="toggleDetails('${x.ticket}')">${expandedTicket===x.ticket?"Tutup":"Detail"}</button><button class="btn primary" onclick="updateStatus('${x.ticket}')">Simpan</button></div>${expandedTicket===x.ticket?`<div class="detail-admin"><div><b>Isi laporan</b><p>${escapeHTML(x.message)}</p><p class="muted">Kontak pelapor: ${escapeHTML(x.contact)}</p></div><label>Catatan tindak lanjut untuk riwayat yang dapat dilihat pelapor<textarea id="note-${x.ticket}" rows="2" placeholder="Contoh: Laporan sedang diperiksa oleh petugas."></textarea></label><button class="btn primary small" onclick="addPublicNote('${x.ticket}')">Tambah catatan riwayat</button><p class="muted">Catatan yang ditambahkan akan terlihat pada pelacakan publik.</p></div>`:""}</article>`).join("");
}
function toggleDetails(ticket){expandedTicket=expandedTicket===ticket?null:ticket;renderAdmin()}
async function updateStatus(ticket){
  const item=adminComplaints.find(x=>x.ticket===ticket);if(!item)return;
  const status=document.getElementById("status-"+ticket).value;
  if(status===item.status){showToast("Status tidak berubah.");return}
  const {error}=await window.supabaseClient.from("complaints").update({status}).eq("ticket",ticket);
  if(error){showToast("Status gagal diperbarui.");console.error("Supabase status update failed:",error);return}
  await renderAdmin();showToast("Status laporan berhasil diperbarui.");
}
async function addPublicNote(ticket){
  const note=document.getElementById("note-"+ticket).value.trim();if(!note){showToast("Isi catatan terlebih dahulu.");return}
  const item=adminComplaints.find(x=>x.ticket===ticket);if(!item)return;
  const {error}=await window.supabaseClient.from("complaint_history").insert({ticket,status:item.status,note});
  if(error){showToast("Catatan gagal disimpan.");console.error("Supabase history insert failed:",error);return}
  await renderAdmin();showToast("Catatan ditambahkan ke riwayat tiket.");
}
async function exportCSV(){
  const {data:items,error}=await window.supabaseClient.from("complaints").select("*").order("created_at",{ascending:false});
  if(error){showToast("Data gagal diekspor.");console.error("Supabase CSV export failed:",error);return}
  if(!items.length){showToast("Belum ada data untuk diekspor.");return}
  const cols=["ticket","name","contact","type","subject","message","status","created_at"];
  const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
  const csv=[cols.join(","),...items.map(x=>cols.map(c=>quote(x[c])).join(","))].join("\r\n");
  const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="data-pengaduan-si-pace-duman.csv";a.click();URL.revokeObjectURL(url);showToast("File CSV berhasil disiapkan.");
}
