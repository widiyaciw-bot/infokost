// ==================== KONFIGURASI SUPABASE ====================
const SUPABASE_URL = 'https://oegrxxywyzaegohagped.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_k3MQY8MlyM5Mv0CrDqXhtg_Y5zw7WzW';
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ==================== STATE GLOBAL ====================
let kostList = [];
let operList = [];
let usersList = [];
let pengajuanList = [];
let chatThreads = [];
let currentUser = JSON.parse(localStorage.getItem('ks_current_user')) || null;

let activeThreadId = null;
let editingMessageIndex = null;
let openMessageMenuIndex = null;
let tempUploadedBase64 = { kost: null, oper: null, avatar: null };
let tempProfilFotoBase64 = null;

let previousViewHistory = ['beranda'];
let filterPostinganSayaKategori = 'all';

let notifikasiList = [];
let knownNotifKeys = new Set();
let notifInitializedForEmail = null;

let selectedKostDetail = null;
let selectedOperDetail = null;
let selectedSubmissionType = 'sewa'; // 'sewa' | 'oper'

let operMapInstance = null;
let operMapMarker = null;
let iklanMapInstance = null;
let iklanMapMarker = null;

// ==================== HELPER GENDER ====================
function normalisasiGender(val) {
    const g = String(val || '').trim().toLowerCase();
    if (!g || g === 'all') return 'Campur';
    if (g === 'laki-laki' || g === 'cowok' || g === 'putra' || g === 'lk') return 'Laki-laki';
    if (g === 'perempuan' || g === 'cewek' || g === 'putri' || g === 'pr') return 'Perempuan';
    if (g === 'campur') return 'Campur';
    return String(val).trim();
}

function getGenderItem(item) {
    return normalisasiGender(
        item?.gender || item?.tipePenghuni || item?.tipe_penghuni || item?.penghuni || 'Campur'
    );
}

// ==================== HELPER FOTO PROFIL ====================
function getFotoProfilUser(userObj) {
    if (!userObj) return '';
    const raw =
        userObj.foto_profil ||
        userObj.fotoProfil ||
        userObj.avatar ||
        userObj.foto ||
        '';
    const clean = String(raw || '').trim();
    if (!clean || clean === 'null' || clean === 'undefined') return '';
    return clean;
}

function renderAvatarHtml(nama, fotoUrl, sizePx = 44, fontSizeRem = 1, extraStyle = '') {
    const cleanNama = String(nama || 'U').trim();
    const inisial = cleanNama.charAt(0).toUpperCase() || 'U';
    const cleanFoto = String(fotoUrl || '').trim();

    if (cleanFoto && cleanFoto !== 'null' && cleanFoto !== 'undefined') {
        return `<img src="${cleanFoto}" alt="${cleanNama}" referrerpolicy="no-referrer" style="width:${sizePx}px; height:${sizePx}px; border-radius:50%; object-fit:cover; flex-shrink:0; display:block; ${extraStyle}" onerror="this.onerror=null; this.outerHTML='<div class=\\'wa-avatar\\' style=\\'width:${sizePx}px; height:${sizePx}px; font-size:${fontSizeRem}rem; ${extraStyle}\\'>${inisial}</div>';">`;
    }
    return `<div class="wa-avatar" style="width:${sizePx}px; height:${sizePx}px; font-size:${fontSizeRem}rem; ${extraStyle}">${inisial}</div>`;
}

function previewProfilAvatar(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;

    const terapkanPreview = function (base64Data) {
        tempProfilFotoBase64 = base64Data;
        tempUploadedBase64.avatar = base64Data;

        const previewImg = document.getElementById('edit-foto-preview');
        const placeholderEl = document.getElementById('edit-foto-placeholder');

        if (previewImg) {
            previewImg.src = base64Data;
            previewImg.style.display = 'block';
        }
        if (placeholderEl) {
            placeholderEl.style.display = 'none';
        }
    };

    if (typeof compressImageToBase64 === 'function') {
        compressImageToBase64(file, terapkanPreview);
    } else {
        const reader = new FileReader();
        reader.onload = function (e) {
            terapkanPreview(e.target.result);
        };
        reader.readAsDataURL(file);
    }
}

function terapkanFotoProfilKeTampilan() {
    if (!currentUser) return;
    const fotoSaya = getFotoProfilUser(currentUser);
    const inisial = (currentUser.nama || 'U').trim().charAt(0).toUpperCase() || 'U';

    const sidebarAvatar = document.getElementById('sidebar-avatar-initial');
    if (sidebarAvatar) {
        if (fotoSaya) {
            sidebarAvatar.innerHTML = `<img src="${fotoSaya}" alt="${currentUser.nama}" style="width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;">`;
        } else {
            sidebarAvatar.textContent = inisial;
        }
    }

    const previewImg = document.getElementById('edit-foto-preview');
    const placeholderEl = document.getElementById('edit-foto-placeholder');
    if (previewImg && placeholderEl && !tempProfilFotoBase64) {
        if (fotoSaya) {
            previewImg.src = fotoSaya;
            previewImg.style.display = 'block';
            placeholderEl.style.display = 'none';
        } else {
            previewImg.src = '';
            previewImg.style.display = 'none';
            placeholderEl.textContent = inisial;
            placeholderEl.style.display = 'flex';
        }
    }
}

function siapkanFormEditProfil() {
    if (!currentUser) return;
    const foto = getFotoProfilUser(currentUser);
    const inisial = (currentUser.nama || 'U').trim().charAt(0).toUpperCase() || 'U';

    tempProfilFotoBase64 = null;
    tempUploadedBase64.avatar = foto || null;

    const previewEl = document.getElementById('edit-foto-preview');
    const placeholderEl = document.getElementById('edit-foto-placeholder');
    const inputFile = document.getElementById('edit-foto-file');

    if (inputFile) inputFile.value = '';
    if (placeholderEl) placeholderEl.textContent = inisial;

    if (previewEl && placeholderEl) {
        if (foto) {
            previewEl.src = foto;
            previewEl.style.display = 'block';
            placeholderEl.style.display = 'none';
        } else {
            previewEl.src = '';
            previewEl.style.display = 'none';
            placeholderEl.textContent = inisial;
            placeholderEl.style.display = 'flex';
        }
    }
}

async function saveProfil(e) {
    if (e) e.preventDefault();
    if (!currentUser) {
        showToast('Silakan masuk terlebih dahulu.');
        return;
    }

    const namaBaru = document.getElementById('edit-nama')?.value.trim() || currentUser.nama;
    const teleponBaru = document.getElementById('edit-telepon')?.value.trim() || '';
    const alamatBaru = document.getElementById('edit-alamat')?.value.trim() || '';
    const passwordBaru = document.getElementById('edit-password')?.value || currentUser.password;

    const fotoLama = getFotoProfilUser(currentUser);
    const fotoTemp = tempProfilFotoBase64 || tempUploadedBase64.avatar || '';
    const fotoFinal = fotoTemp || fotoLama || '';
    const emailClean = String(currentUser.email || '').trim().toLowerCase();

    currentUser = {
        ...currentUser,
        email: emailClean,
        nama: namaBaru,
        telepon: teleponBaru,
        alamat: alamatBaru,
        password: passwordBaru,
        fotoProfil: fotoFinal,
        foto_profil: fotoFinal
    };

    try {
        localStorage.setItem('ks_current_user', JSON.stringify(currentUser));
    } catch (err) {
        console.warn('Gagal menyimpan sesi ke localStorage:', err);
    }

    if (Array.isArray(usersList)) {
        const idx = usersList.findIndex(
            u => String(u.email || '').trim().toLowerCase() === emailClean
        );
        const updatedUserEntry = {
            ...(idx !== -1 ? usersList[idx] : currentUser),
            email: emailClean,
            nama: namaBaru,
            telepon: teleponBaru,
            alamat: alamatBaru,
            password: passwordBaru,
            fotoProfil: fotoFinal,
            foto_profil: fotoFinal
        };
        if (idx !== -1) usersList[idx] = updatedUserEntry;
        else usersList.push(updatedUserEntry);
    }

    if (typeof db !== 'undefined' && db && emailClean) {
        const payloadUtama = {
            nama: namaBaru,
            telepon: teleponBaru,
            alamat: alamatBaru,
            password: passwordBaru,
            foto_profil: fotoFinal
        };

        const { data: updatedRows, error } = await db
            .from('users')
            .update(payloadUtama)
            .ilike('email', emailClean)
            .select();

        if (error) {
            console.warn('Update foto_profil ke Supabase gagal:', error.message);
            showToast('Profil tersimpan lokal, namun gagal sinkron foto ke database: ' + error.message);
            await db
                .from('users')
                .update({
                    nama: namaBaru,
                    telepon: teleponBaru,
                    alamat: alamatBaru,
                    password: passwordBaru
                })
                .ilike('email', emailClean);
        } else if (!updatedRows || updatedRows.length === 0) {
            await db.from('users').upsert([{
                email: emailClean,
                nama: namaBaru,
                telepon: teleponBaru,
                alamat: alamatBaru,
                password: passwordBaru,
                role: currentUser.role || 'pengguna',
                saved_kost_ids: currentUser.savedKostIds || currentUser.saved_kost_ids || [],
                foto_profil: fotoFinal
            }]);
        }
    }

    tempProfilFotoBase64 = null;
    tempUploadedBase64.avatar = null;

    const inputFile = document.getElementById('edit-foto-file');
    if (inputFile) inputFile.value = '';

    await loadAllDataFromSupabase();
    updateNavAuth();
    renderProfil();
    terapkanFotoProfilKeTampilan();
    switchProfilTab('info');
    showToast('Perubahan profil disimpan!');
}

// ==================== PELACAKAN WAKTU AKTIF / TERAKHIR ONLINE ====================
function simpanLastSeenLokal(email, timestampMs = Date.now()) {
    if (!email) return;
    try {
        const map = JSON.parse(localStorage.getItem('ks_last_seen_map') || '{}');
        map[String(email).trim().toLowerCase()] = Number(timestampMs);
        localStorage.setItem('ks_last_seen_map', JSON.stringify(map));
    } catch (e) {}
}

function ambilLastSeenLokal(email) {
    if (!email) return null;
    try {
        const map = JSON.parse(localStorage.getItem('ks_last_seen_map') || '{}');
        const val = map[String(email).trim().toLowerCase()];
        return val ? Number(val) : null;
    } catch (e) {
        return null;
    }
}

function parseWaktuKeMs(nilai) {
    if (!nilai && nilai !== 0) return null;
    if (typeof nilai === 'number' && !isNaN(nilai)) {
        return nilai < 1e12 ? nilai * 1000 : nilai;
    }
    const str = String(nilai).trim();
    if (!str) return null;
    if (/^\d+$/.test(str)) {
        const num = Number(str);
        return num < 1e12 ? num * 1000 : num;
    }
    const parsed = Date.parse(str);
    return isNaN(parsed) ? null : parsed;
}

async function perbaruiStatusAktifSaya(forceDb = false) {
    if (!currentUser || !currentUser.email) return;
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    currentUser.lastSeen = nowMs;
    currentUser.last_seen = nowIso;
    simpanLastSeenLokal(currentUser.email, nowMs);

    const idx = usersList.findIndex(
        u => String(u.email || '').toLowerCase() === String(currentUser.email || '').toLowerCase()
    );
    if (idx !== -1) {
        usersList[idx].lastSeen = nowMs;
        usersList[idx].last_seen = nowIso;
    }

    const lastSyncKey = `ks_last_seen_sync_${String(currentUser.email).toLowerCase()}`;
    const lastSync = Number(sessionStorage.getItem(lastSyncKey) || 0);
    if (!forceDb && nowMs - lastSync < 60000) return;

    sessionStorage.setItem(lastSyncKey, String(nowMs));
    try {
        await db.from('users').update({ last_seen: nowIso }).eq('email', currentUser.email);
    } catch (e) {}
}

function formatStatusTerakhirOnline(emailLawan, threadObj = null) {
    const emailLow = String(emailLawan || '').trim().toLowerCase();
    const userObj = (usersList || []).find(
        u => String(u.email || '').trim().toLowerCase() === emailLow
    );

    let lastMs = null;
    if (userObj) {
        lastMs = parseWaktuKeMs(userObj.last_seen || userObj.lastSeen || userObj.updated_at);
    }
    if (!lastMs && emailLow) {
        lastMs = ambilLastSeenLokal(emailLow);
    }

    if (!lastMs && threadObj && Array.isArray(threadObj.messages)) {
        const msgsDariLawan = threadObj.messages.filter(m => {
            const sEmail = String(m.senderEmail || m.sender_email || '').trim().toLowerCase();
            return emailLow
                ? sEmail === emailLow
                : sEmail !== String(currentUser?.email || '').trim().toLowerCase();
        });
        if (msgsDariLawan.length > 0) {
            const lastMsg = msgsDariLawan[msgsDariLawan.length - 1];
            lastMs = parseWaktuKeMs(lastMsg.timestamp || lastMsg.created_at);
            if (!lastMs && lastMsg.time) {
                return { isOnline: false, text: `Terakhir dilihat pukul ${lastMsg.time}` };
            }
        }
    }

    if (!lastMs) {
        return { isOnline: false, text: 'Terakhir dilihat beberapa waktu lalu' };
    }

    const diffMs = Math.max(0, Date.now() - lastMs);
    const menit = Math.floor(diffMs / 60000);
    const jam = Math.floor(diffMs / 3600000);
    const hari = Math.floor(diffMs / 86400000);

    if (menit < 2) return { isOnline: true, text: 'Online' };
    if (menit < 60) return { isOnline: false, text: `Terakhir dilihat ${menit} menit yang lalu` };
    if (jam < 24) return { isOnline: false, text: `Terakhir dilihat ${jam} jam yang lalu` };
    if (hari < 30) return { isOnline: false, text: `Terakhir dilihat ${hari} hari yang lalu` };
    const bulan = Math.floor(hari / 30);
    return { isOnline: false, text: `Terakhir dilihat ${bulan} bulan yang lalu` };
}

// ==================== OTOMATIS MUAT DATA & INTERVAL ====================
document.addEventListener('DOMContentLoaded', async function () {
    renderAuthButtons();
    await loadAllDataFromSupabase();
    if (currentUser) {
        await perbaruiStatusAktifSaya(true);
    }
    renderBeranda();
    renderSewaKost();
    renderOperKost();
    renderProfil();
    terapkanFotoProfilKeTampilan();
    renderAuthButtons();
    updateNavAuth();
});

setInterval(() => {
    if (currentUser) {
        perbaruiStatusAktifSaya(false);
        const chatView = document.getElementById('view-chat');
        if (
            chatView &&
            chatView.classList.contains('active') &&
            typeof renderChatPage === 'function' &&
            editingMessageIndex === null &&
            openMessageMenuIndex === null
        ) {
            renderChatPage();
        }
    }
}, 60000);

setInterval(sinkronisasiDataNotifikasi, 7000);

// ==================== TOMBOL MASUK & DAFTAR OTOMATIS DI BERANDA ====================
function renderAuthButtons() {
    const authArea = document.getElementById('nav-auth-area');
    if (!authArea) return;

    if (!currentUser) {
        authArea.innerHTML = `
            <span class="role-pill">Pengunjung</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="navigate('register')">Daftar</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="navigate('login')">Masuk</button>
        `;
    } else {
        authArea.innerHTML = `
            <span class="role-pill">Akun Saya</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="navigate('profil')">Profil</button>
        `;
    }
}

// ==================== SINKRONISASI DATA SUPABASE ====================
async function loadAllDataFromSupabase() {
    try {
        const [resUsers, resKost, resOper, resPengajuan, resChats] = await Promise.all([
            db.from('users').select('*'),
            db.from('kost').select('*').order('id', { ascending: false }),
            db.from('oper_kost').select('*').order('id', { ascending: false }),
            db.from('pengajuan').select('*').order('id', { ascending: false }),
            db.from('chats').select('*')
        ]);

        if (resUsers.data) {
            usersList = resUsers.data.map(u => {
                const parsedSeen = parseWaktuKeMs(u.last_seen || u.updated_at) || ambilLastSeenLokal(u.email);
                const fotoDb = getFotoProfilUser(u);
                return {
                    ...u,
                    email: String(u.email || '').trim().toLowerCase(),
                    savedKostIds: u.saved_kost_ids || [],
                    fotoProfil: fotoDb,
                    foto_profil: fotoDb,
                    lastSeen: parsedSeen
                };
            });
        }
        if (resKost.data) {
            kostList = resKost.data.map(k => ({ ...k, pemilikEmail: k.pemilik_email }));
        }
        if (resOper.data) {
            operList = resOper.data.map(o => ({ ...o, pengoperEmail: o.pengoper_email }));
        }
        if (resPengajuan.data) {
            pengajuanList = resPengajuan.data.map(p => ({
                ...p,
                kostId: p.kost_id,
                kostNama: p.kost_nama,
                pemohonNama: p.pemohon_nama,
                pemohonEmail: p.pemohon_email
            }));
        }
        if (resChats.data) {
            chatThreads = resChats.data.map(c => ({
                ...c,
                kostId: c.kost_id,
                kostNama: c.kost_nama,
                penggunaEmail: c.pengguna_email,
                penggunaNama: c.pengguna_nama,
                pemilikEmail: c.pemilik_email,
                pemilikNama: c.pemilik_nama
            }));
        }

        if (currentUser) {
            const freshUser = usersList.find(
                u => String(u.email || '').trim().toLowerCase() === String(currentUser.email || '').trim().toLowerCase()
            );
            if (freshUser) {
                const fotoTerbaru = getFotoProfilUser(freshUser) || getFotoProfilUser(currentUser) || '';
                currentUser = {
                    ...currentUser,
                    ...freshUser,
                    fotoProfil: fotoTerbaru,
                    foto_profil: fotoTerbaru
                };
                localStorage.setItem('ks_current_user', JSON.stringify(currentUser));
            }
        }
    } catch (err) {
        console.error('Error memuat data:', err);
    }
}

async function saveAllData() {
    try {
        localStorage.setItem('ks_current_user', JSON.stringify(currentUser));
    } catch (e) {}

    try {
        if (usersList.length) {
            const payload = usersList.map(u => {
                const row = {
                    email: u.email,
                    nama: u.nama,
                    password: u.password,
                    role: u.role,
                    telepon: u.telepon || '',
                    alamat: u.alamat || '',
                    saved_kost_ids: u.savedKostIds || []
                };
                const foto = getFotoProfilUser(u);
                if (foto) row.foto_profil = foto;
                return row;
            });

            const { error } = await db.from('users').upsert(payload);
            if (error && String(error.message || '').includes('foto_profil')) {
                await db.from('users').upsert(
                    usersList.map(u => ({
                        email: u.email,
                        nama: u.nama,
                        password: u.password,
                        role: u.role,
                        telepon: u.telepon || '',
                        alamat: u.alamat || '',
                        saved_kost_ids: u.savedKostIds || []
                    }))
                );
            }
        }
    } catch (err) {
        console.error('Error menyimpan data:', err);
    }
}

function formatRupiah(angka) {
    return 'Rp' + Number(angka).toLocaleString('id-ID') + '/bulan';
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3500);
}

function toggleMobileMenu() {
    const navMenu = document.getElementById('nav-menu');
    if (navMenu) navMenu.classList.toggle('mobile-open');
}

function compressImageToBase64(file, callback) {
    const reader = new FileReader();
    reader.onload = function (event) {
        const img = new Image();
        img.onload = function () {
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 400;
            let width = img.width;
            let height = img.height;
            if (width > MAX_WIDTH) {
                height = Math.round((height * MAX_WIDTH) / width);
                width = MAX_WIDTH;
            }
            canvas.width = width;
            canvas.height = height;
            canvas.getContext('2d').drawImage(img, 0, 0, width, height);
            callback(canvas.toDataURL('image/jpeg', 0.65));
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
}

function previewUploadedImage(inputEl, previewImgId, placeholderId) {
    const file = inputEl.files[0];
    if (!file) return;
    compressImageToBase64(file, (base64String) => {
        const previewImg = document.getElementById(previewImgId);
        const placeholder = document.getElementById(placeholderId);
        previewImg.src = base64String;
        previewImg.style.display = 'block';
        placeholder.style.display = 'none';

        if (inputEl.id === 'kost-foto-file' || inputEl.id === 'iklan-foto-file') tempUploadedBase64.kost = base64String;
        if (inputEl.id === 'oper-foto-file') tempUploadedBase64.oper = base64String;
    });
}

// ==================== AUTH ====================
async function handleRegister(e) {
    e.preventDefault();
    const btnSubmit = e.target.querySelector('button[type="submit"]');
    if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Mendaftarkan...';
    }

    try {
        const nama = document.getElementById('reg-nama').value.trim();
        const telepon = document.getElementById('reg-telepon').value.trim();
        const emailInput = document.getElementById('reg-email').value.trim().toLowerCase();
        const password = document.getElementById('reg-password').value;

        const { data: existingUser, error: checkErr } = await db
            .from('users')
            .select('email')
            .eq('email', emailInput)
            .maybeSingle();

        if (checkErr) throw checkErr;

        if (existingUser) {
            showToast('Email sudah terdaftar! Silakan langsung masuk.');
            if (btnSubmit) {
                btnSubmit.disabled = false;
                btnSubmit.textContent = 'Daftar Sekarang';
            }
            return;
        }

        const nowMs = Date.now();
        const newUser = {
            email: emailInput,
            nama,
            password,
            role: 'pengguna',
            telepon,
            alamat: 'Kota Bengkulu',
            saved_kost_ids: [],
            foto_profil: '',
            last_seen: new Date(nowMs).toISOString()
        };

        const { error: insertErr } = await db.from('users').insert([newUser]);
        if (insertErr) throw insertErr;

        simpanLastSeenLokal(emailInput, nowMs);
        currentUser = { ...newUser, savedKostIds: [], fotoProfil: '', lastSeen: nowMs };
        localStorage.setItem('ks_current_user', JSON.stringify(currentUser));
        alert('Pendaftaran berhasil! Selamat datang di KostSpace.');
        window.location.href = 'index.html';
    } catch (err) {
        console.error('Detail error daftar:', err);
        alert('Gagal mendaftar: ' + (err.message || JSON.stringify(err)));
        if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'Daftar Sekarang';
        }
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pass = document.getElementById('login-password').value;

    await loadAllDataFromSupabase();
    const found = usersList.find(u => u.email.toLowerCase() === email && u.password === pass);

    if (!found) {
        showToast('Email atau password salah!');
        return;
    }

    currentUser = found;
    localStorage.setItem('ks_current_user', JSON.stringify(currentUser));
    await perbaruiStatusAktifSaya(true);
    window.location.href = 'index.html';
}

async function logout() {
    currentUser = null;
    localStorage.removeItem('ks_current_user');
    window.location.href = 'index.html';
}

async function deleteAccount() {
    if (!currentUser) return;
    if (!confirm(`Yakin ingin menghapus akun "${currentUser.nama}" secara permanen?`)) return;

    const emailToDelete = currentUser.email;
    usersList = usersList.filter(u => u.email !== emailToDelete);
    await db.from('users').delete().eq('email', emailToDelete);
    await db.from('chats').delete().or(`pengguna_email.eq.${emailToDelete},pemilik_email.eq.${emailToDelete}`);

    currentUser = null;
    localStorage.removeItem('ks_current_user');
    alert('Akun Anda berhasil dihapus.');
    window.location.href = 'index.html';
}

// ==================== CHAT, MENU TITIK TIGA (⋮), EDIT & HAPUS PESAN ====================
function switchProfilTab(tabName, btnEl) {
    document.querySelectorAll('.profil-tab').forEach(t => t.classList.remove('active'));
    const targetTab = document.getElementById(`profil-tab-${tabName}`);
    if (targetTab) targetTab.classList.add('active');

    if (btnEl) {
        document.querySelectorAll('.sidebar-item').forEach(b => b.classList.remove('active'));
        btnEl.classList.add('active');
    }
    if (tabName === 'edit') {
        siapkanFormEditProfil();
    }
}

function isiPesanCepat(teks) {
    const input = document.getElementById('chat-input');
    if (!input) return;
    input.value = teks;
    input.focus();
}

function isPesanSudahDibaca(msg, threadObj, myEmail, msgIndex = -1) {
    if (!msg || typeof msg !== 'object') return false;
    if (msg.read === true || msg.is_read === true || msg.seen === true || msg.dibaca === true) {
        return true;
    }

    const msgs = Array.isArray(threadObj?.messages) ? threadObj.messages : [];
    const normMyEmail = String(myEmail || '').trim().toLowerCase();

    if (msgIndex >= 0 && msgs.length > msgIndex + 1) {
        const adaBalasanLawanSetelahnya = msgs.slice(msgIndex + 1).some(nextMsg => {
            const nextSender = String(nextMsg?.senderEmail || nextMsg?.sender_email || '').trim().toLowerCase();
            return nextSender && nextSender !== normMyEmail;
        });
        if (adaBalasanLawanSetelahnya) {
            return true;
        }
    }

    const lawanEmail = getEmailLawanDariThread(threadObj, normMyEmail);
    const lawanUser = (usersList || []).find(
        u => String(u.email || '').trim().toLowerCase() === String(lawanEmail || '').trim().toLowerCase()
    );
    const lawanLastSeen = parseWaktuKeMs(lawanUser?.last_seen || lawanUser?.lastSeen) || ambilLastSeenLokal(lawanEmail);
    const msgTime = parseWaktuKeMs(msg.timestamp || msg.created_at);
    if (lawanLastSeen && msgTime && lawanLastSeen >= msgTime) {
        return true;
    }

    return false;
}

function getEmailLawanDariThread(threadObj, myEmail) {
    if (!threadObj) return '';
    const normMy = String(myEmail || '').trim().toLowerCase();
    const isOwnerSide = String(threadObj.pemilikEmail || threadObj.pemilik_email || '').trim().toLowerCase() === normMy;
    return isOwnerSide
        ? (threadObj.penggunaEmail || threadObj.pengguna_email || '')
        : (threadObj.pemilikEmail || threadObj.pemilik_email || '');
}

async function tandaiPesanMasukTerbacaDiThread(threadObj, myEmail) {
    if (!threadObj || !Array.isArray(threadObj.messages) || threadObj.messages.length === 0) return;
    const normMy = String(myEmail || '').trim().toLowerCase();
    let adaPerubahan = false;

    threadObj.messages.forEach(m => {
        if (!m || typeof m !== 'object') return;
        const sender = String(m.senderEmail || m.sender_email || '').trim().toLowerCase();
        const isMe = sender === normMy;
        if (!isMe && m.read !== true && m.is_read !== true) {
            m.read = true;
            m.is_read = true;
            adaPerubahan = true;
        }
    });

    if (adaPerubahan && threadObj.id && typeof db !== 'undefined' && db) {
        try {
            await db.from('chats').update({ messages: threadObj.messages }).eq('id', threadObj.id);
        } catch (e) {}
    }
}

function renderCentangHtml(isRead) {
    if (isRead) {
        return `<span class="wa-check-icon read" title="Dibaca">✓✓</span>`;
    }
    return `<span class="wa-check-icon sent-only" title="Terkirim">✓</span>`;
}

function toggleMenuPesan(msgIndex, event) {
    if (event) event.stopPropagation();
    const idx = Number(msgIndex);
    openMessageMenuIndex = (openMessageMenuIndex === idx) ? null : idx;
    renderChatPage();
}

document.addEventListener('click', function (e) {
    if (openMessageMenuIndex !== null && !e.target.closest('.wa-msg-menu-wrap')) {
        openMessageMenuIndex = null;
        renderChatPage();
    }
});

function mulaiEditPesan(msgIndex, event) {
    if (event) event.stopPropagation();
    openMessageMenuIndex = null;
    if (!currentUser || !activeThreadId) return;
    const thread = chatThreads.find(t => t.id === activeThreadId);
    if (!thread || !Array.isArray(thread.messages)) return;

    const msg = thread.messages[msgIndex];
    if (!msg || msg.deleted) return;

    const myEmail = String(currentUser.email || '').trim().toLowerCase();
    const senderEmail = String(msg.senderEmail || msg.sender_email || '').trim().toLowerCase();
    if (senderEmail !== myEmail) {
        showToast('Anda hanya bisa mengedit pesan milik Anda sendiri.');
        return;
    }

    editingMessageIndex = Number(msgIndex);
    renderChatPage();

    const editInput = document.getElementById(`edit-msg-input-${editingMessageIndex}`);
    if (editInput) {
        editInput.focus();
        const len = editInput.value.length;
        editInput.setSelectionRange(len, len);
    }
}

function batalEditPesan() {
    editingMessageIndex = null;
    openMessageMenuIndex = null;
    renderChatPage();
}

async function simpanEditPesan(msgIndex) {
    if (!currentUser || !activeThreadId) return;
    const thread = chatThreads.find(t => t.id === activeThreadId);
    if (!thread || !Array.isArray(thread.messages)) return;

    const idx = Number(msgIndex);
    const msg = thread.messages[idx];
    if (!msg || msg.deleted) return;

    const myEmail = String(currentUser.email || '').trim().toLowerCase();
    const senderEmail = String(msg.senderEmail || msg.sender_email || '').trim().toLowerCase();
    if (senderEmail !== myEmail) return;

    const inputEl = document.getElementById(`edit-msg-input-${idx}`);
    const teksBaru = (inputEl ? inputEl.value : '').trim();
    if (!teksBaru) {
        showToast('Pesan tidak boleh kosong.');
        return;
    }

    msg.text = teksBaru;
    msg.edited = true;
    msg.editedAt = Date.now();
    editingMessageIndex = null;
    openMessageMenuIndex = null;

    renderChatPage();

    const { error } = await db
        .from('chats')
        .update({ messages: thread.messages })
        .eq('id', thread.id);

    if (error) {
        showToast('Gagal menyimpan perubahan pesan: ' + error.message);
    } else {
        showToast('Pesan diperbarui.');
    }
}

async function hapusPesanChat(msgIndex, event) {
    if (event) event.stopPropagation();
    openMessageMenuIndex = null;
    if (!currentUser || !activeThreadId) return;
    const thread = chatThreads.find(t => t.id === activeThreadId);
    if (!thread || !Array.isArray(thread.messages)) return;

    const idx = Number(msgIndex);
    const msg = thread.messages[idx];
    if (!msg) return;

    const myEmail = String(currentUser.email || '').trim().toLowerCase();
    const senderEmail = String(msg.senderEmail || msg.sender_email || '').trim().toLowerCase();
    if (senderEmail !== myEmail) {
        showToast('Anda hanya bisa menghapus pesan milik Anda sendiri.');
        return;
    }

    if (!confirm('Hapus pesan ini?')) return;

    msg.text = 'Pesan ini telah dihapus';
    msg.deleted = true;
    msg.edited = false;
    if (editingMessageIndex === idx) editingMessageIndex = null;

    renderChatPage();

    const { error } = await db
        .from('chats')
        .update({ messages: thread.messages })
        .eq('id', thread.id);

    if (error) {
        showToast('Gagal menghapus pesan: ' + error.message);
    } else {
        showToast('Pesan dihapus.');
    }
}

async function hapusPercakapanThread(threadId, e) {
    if (e) e.stopPropagation();
    if (!currentUser) return;

    const thread = chatThreads.find(t => t.id === threadId);
    if (!thread) return;

    if (!confirm(`Hapus seluruh percakapan dengan ${thread.pemilikNama || thread.penggunaNama || 'kontak ini'}?`)) return;

    chatThreads = chatThreads.filter(t => t.id !== threadId);
    if (activeThreadId === threadId) {
        activeThreadId = null;
        editingMessageIndex = null;
        openMessageMenuIndex = null;
    }

    renderChatPage();

    const { error } = await db.from('chats').delete().eq('id', threadId);
    if (error) {
        showToast('Gagal menghapus percakapan: ' + error.message);
    } else {
        showToast('Percakapan dihapus.');
    }
}

function renderChatPage() {
    if (!currentUser) return;
    const myEmail = currentUser.email.trim().toLowerCase();
    const myThreads = chatThreads.filter(t => {
        const pEmail = String(t.pemilikEmail || t.pemilik_email || '').toLowerCase();
        const uEmail = String(t.penggunaEmail || t.pengguna_email || '').toLowerCase();
        return pEmail === myEmail || uEmail === myEmail;
    });

    const threadListEl = document.getElementById('chat-thread-list');
    const headerEl = document.getElementById('chat-header');
    const msgContainer = document.getElementById('chat-messages');
    const formEl = document.getElementById('chat-form');
    const quickBarEl = document.getElementById('wa-quick-bar');

    if (!threadListEl) return;

    if (myThreads.length === 0) {
        threadListEl.innerHTML = `<div style="padding:24px 16px; color:#667781; font-size:0.86rem; text-align:center;">Belum ada percakapan.<br>Klik <b>Hubungi Pemilik</b> pada halaman detail kost untuk mulai chat.</div>`;
        headerEl.innerHTML = `<span style="color:#667781; font-size:0.9rem;">Pilih percakapan di sebelah kiri</span>`;
        msgContainer.innerHTML = `<div class="wa-date-chip">Belum ada obrolan terpilih</div>`;
        formEl.style.display = 'none';
        if (quickBarEl) quickBarEl.style.display = 'none';
        return;
    }

    if (!activeThreadId || !myThreads.some(t => t.id === activeThreadId)) {
        activeThreadId = myThreads[0].id;
    }

    const getInfoLawan = (t) => {
        const isOwnerSide = String(t.pemilikEmail || t.pemilik_email || '').toLowerCase() === myEmail;
        const emailLawan = String(
            isOwnerSide ? (t.penggunaEmail || t.pengguna_email || '') : (t.pemilikEmail || t.pemilik_email || '')
        ).trim().toLowerCase();
        const namaFallback = isOwnerSide
            ? (t.penggunaNama || t.pengguna_nama || 'Calon Penghuni')
            : (t.pemilikNama || t.pemilik_nama || 'Pemilik Kost');

        const userObj = cariUserByEmailAtauNama(emailLawan, namaFallback);
        const nama = (userObj && userObj.nama) || namaFallback;
        const foto = getFotoProfilUser(userObj);
        return { nama, email: emailLawan, foto };
    };

    const activeThread = chatThreads.find(t => t.id === activeThreadId);
    if (activeThread) {
        tandaiPesanMasukTerbacaDiThread(activeThread, myEmail);
    }

    threadListEl.innerHTML = myThreads.map(t => {
        const lawanInfo = getInfoLawan(t);
        const msgs = Array.isArray(t.messages) ? t.messages : [];
        const lastIdx = msgs.length - 1;
        const lastObj = lastIdx >= 0 ? msgs[lastIdx] : null;
        const lastMsg = lastObj ? lastObj.text : 'Mulai obrolan...';
        const lastTime = lastObj ? (lastObj.time || '') : '';
        const isLastFromMe = lastObj && String(lastObj.senderEmail || lastObj.sender_email || '').toLowerCase() === myEmail;
        const lastRead = isLastFromMe ? isPesanSudahDibaca(lastObj, t, myEmail, lastIdx) : false;

        return `
            <div class="wa-thread-item ${t.id === activeThreadId ? 'active' : ''}" onclick="selectChatThread('${t.id}')" style="position:relative;">
                ${renderAvatarHtml(lawanInfo.nama, lawanInfo.foto, 44, 1)}
                <div class="wa-thread-info">
                    <div class="wa-thread-row1">
                        <span class="wa-thread-name">${lawanInfo.nama}</span>
                        <span class="wa-thread-time">${lastTime}</span>
                    </div>
                    <div class="wa-thread-topic">${t.kostNama || t.kost_nama || 'KostSpace'}</div>
                    <div class="wa-thread-last">${isLastFromMe ? renderCentangHtml(lastRead) + ' ' : ''}${lastMsg}</div>
                </div>
                <button type="button" title="Hapus percakapan"
                        onclick="hapusPercakapanThread('${t.id}', event)"
                        style="background:none; border:none; color:#8696A0; cursor:pointer; font-size:0.85rem; padding:4px 6px; border-radius:6px; align-self:center;">
                    &#128465;
                </button>
            </div>
        `;
    }).join('');

    const thread = activeThread;
    if (!thread) return;

    const lawanInfo = getInfoLawan(thread);
    const statusAktif = formatStatusTerakhirOnline(lawanInfo.email, thread);

    headerEl.innerHTML = `
        ${renderAvatarHtml(lawanInfo.nama, lawanInfo.foto, 40, 0.95)}
        <div class="wa-header-info">
            <strong>${lawanInfo.nama}</strong>
            <span class="wa-header-sub">
                ${statusAktif.isOnline ? '<span class="wa-online-dot"></span>' : ''} ${statusAktif.text} &bull; Topik: <b>${thread.kostNama || thread.kost_nama}</b>
            </span>
        </div>
    `;

    formEl.style.display = 'flex';
    if (quickBarEl) quickBarEl.style.display = 'flex';

    const messages = Array.isArray(thread.messages) ? thread.messages : [];
    msgContainer.innerHTML = messages.length === 0
        ? `<div class="wa-date-chip">Mulai percakapan mengenai ${thread.kostNama || thread.kost_nama}</div>`
        : `<div class="wa-date-chip">Hari Ini</div>` + messages.map((m, idx) => {
            const senderEmail = String(m.senderEmail || m.sender_email || '').toLowerCase();
            const isMe = senderEmail === myEmail;
            const isDeleted = Boolean(m.deleted);
            const isEdited = Boolean(m.edited) && !isDeleted;
            const isEditingThis = isMe && !isDeleted && editingMessageIndex === idx;
            const isMenuOpen = isMe && !isDeleted && !isEditingThis && openMessageMenuIndex === idx;
            const msgRead = isMe ? isPesanSudahDibaca(m, thread, myEmail, idx) : false;

            const senderUserObj = !isMe
                ? cariUserByEmailAtauNama(m.senderEmail || m.sender_email || lawanInfo.email, m.senderName || lawanInfo.nama)
                : null;
            const senderFoto = getFotoProfilUser(senderUserObj) || lawanInfo.foto;
            const senderNamaTampil = (senderUserObj && senderUserObj.nama) || m.senderName || lawanInfo.nama;

            const tombolTitikTigaHtml = (isMe && !isDeleted && !isEditingThis) ? `
                <div class="wa-msg-menu-wrap" style="position:relative; display:inline-flex; align-items:center; margin-left:6px; vertical-align:top;">
                    <button type="button" title="Opsi pesan"
                            onclick="toggleMenuPesan(${idx}, event)"
                            style="background:none; border:none; color:#64748B; cursor:pointer; font-size:0.95rem; line-height:1; padding:0 2px; border-radius:4px;">
                        &#8942;
                    </button>
                    ${isMenuOpen ? `
                        <div style="position:absolute; top:100%; right:0; z-index:40; background:#FFFFFF; border:1px solid #E2E8F0; border-radius:8px; box-shadow:0 6px 18px rgba(15,23,42,0.14); min-width:105px; padding:4px 0; display:flex; flex-direction:column;">
                            <button type="button" onclick="mulaiEditPesan(${idx}, event)"
                                    style="background:none; border:none; text-align:left; padding:7px 12px; font-size:0.8rem; color:#0F172A; cursor:pointer; font-weight:500;"
                                    onmouseover="this.style.background='#F1F5F9'" onmouseout="this.style.background='none'">
                                &#9998; Edit
                            </button>
                            <button type="button" onclick="hapusPesanChat(${idx}, event)"
                                    style="background:none; border:none; text-align:left; padding:7px 12px; font-size:0.8rem; color:#DC2626; cursor:pointer; font-weight:500;"
                                    onmouseover="this.style.background='#FEF2F2'" onmouseout="this.style.background='none'">
                                &#128465; Hapus
                            </button>
                        </div>
                    ` : ''}
                </div>
            ` : '';

            const isiBubbleHtml = isEditingThis ? `
                <div style="display:flex; flex-direction:column; gap:6px; min-width:200px;">
                    <input id="edit-msg-input-${idx}" type="text" value="${String(m.text || '').replace(/"/g, '&quot;')}"
                           onkeydown="if(event.key==='Enter'){event.preventDefault(); simpanEditPesan(${idx});} else if(event.key==='Escape'){batalEditPesan();}"
                           style="padding:6px 8px; border-radius:6px; border:1px solid #CBD5E1; font-size:0.88rem; width:100%;">
                    <div style="display:flex; gap:6px; justify-content:flex-end;">
                        <button type="button" onclick="batalEditPesan()"
                                style="padding:3px 8px; border-radius:5px; border:1px solid #CBD5E1; background:#F8FAFC; color:#334155; font-size:0.75rem; cursor:pointer;">
                            Batal
                        </button>
                        <button type="button" onclick="simpanEditPesan(${idx})"
                                style="padding:3px 8px; border-radius:5px; border:none; background:#0A1D3E; color:#FFFFFF; font-size:0.75rem; font-weight:600; cursor:pointer;">
                            Simpan
                        </button>
                    </div>
                </div>
            ` : `
                <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:6px;">
                    <span style="flex:1; ${isDeleted ? 'font-style:italic; color:#64748B;' : ''}">${m.text}</span>
                    ${tombolTitikTigaHtml}
                </div>
            `;

            return `
                <div class="wa-bubble-row ${isMe ? 'sent' : 'received'}">
                    ${!isMe ? renderAvatarHtml(senderNamaTampil, senderFoto, 28, 0.72, 'margin-right:6px; align-self:flex-end;') : ''}
                    <div class="wa-bubble" style="position:relative;">
                        ${!isMe ? `<span class="wa-sender-label">${senderNamaTampil}</span>` : ''}
                        ${isiBubbleHtml}
                        <span class="wa-msg-footer">
                            ${isEdited ? `<span style="font-size:0.68rem; color:#64748B; margin-right:4px;">diedit</span>` : ''}
                            <span>${m.time || ''}</span>
                            ${isMe ? renderCentangHtml(msgRead) : ''}
                        </span>
                    </div>
                </div>
            `;
        }).join('');

    if (editingMessageIndex === null && openMessageMenuIndex === null) {
        msgContainer.scrollTop = msgContainer.scrollHeight;
    }
}

function selectChatThread(threadId) {
    activeThreadId = threadId;
    editingMessageIndex = null;
    openMessageMenuIndex = null;
    renderChatPage();
}

async function sendChatMessage(e) {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text || !activeThreadId) return;

    const thread = chatThreads.find(t => t.id === activeThreadId);
    if (!thread) return;

    if (!thread.messages) thread.messages = [];
    const nowMs = Date.now();
    const now = new Date(nowMs);
    const timeStr = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');

    await perbaruiStatusAktifSaya(true);

    thread.messages.push({
        senderEmail: currentUser.email,
        senderName: currentUser.nama,
        text,
        time: timeStr,
        timestamp: nowMs,
        read: false,
        is_read: false,
        edited: false,
        deleted: false
    });
    input.value = '';
    editingMessageIndex = null;
    openMessageMenuIndex = null;
    renderChatPage();

    await db.from('chats').update({ messages: thread.messages }).eq('id', thread.id);
}

// ==================== NAVIGASI UTAMA ====================
function navigate(viewName) {
    const activeSec = document.querySelector('.view-section.active');
    if (activeSec && activeSec.id) {
        const prevName = activeSec.id.replace('view-', '');
        if (prevName && prevName !== viewName && prevName !== 'login' && prevName !== 'register') {
            previousViewHistory.push(prevName);
            if (previousViewHistory.length > 15) previousViewHistory.shift();
        }
    }

    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) {
        target.classList.add('active');
        window.scrollTo(0, 0);
    }

    if (viewName === 'beranda') renderBeranda();
    if (viewName === 'cari-kost') renderSewaKost();
    if (viewName === 'oper-kost') renderOperKost();
    if (viewName === 'profil') renderProfil();
    if (viewName === 'posting-oper') initOperMap();
    if (viewName === 'pasang-iklan') initIklanMap();
    if (viewName === 'chat') {
        loadAllDataFromSupabase().then(() => {
            renderChatPage();
            tandaiNotifChatDibaca();
        });
    }
}

function historyBack() {
    const prev = previousViewHistory.pop();
    if (prev && document.getElementById(`view-${prev}`)) {
        document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
        document.getElementById(`view-${prev}`).classList.add('active');
        window.scrollTo(0, 0);
    } else {
        navigate('cari-kost');
    }
}

function updateNavAuth() {
    const navMenu = document.getElementById('nav-menu');
    const navAuth = document.getElementById('nav-auth-area');
    if (!navMenu || !navAuth) return;

    const existingOperBtn = navMenu.querySelector('.btn-nav-oper');
    const existingIklanBtn = navMenu.querySelector('.btn-nav-iklan');

    navMenu.innerHTML = `
        <a href="#" onclick="navigate('beranda'); return false;">Beranda</a>
        <a href="#" onclick="navigate('cari-kost'); return false;">Sewa Kost</a>
        <a href="#" onclick="navigate('oper-kost'); return false;">Oper Kost</a>
    `;

    if (existingOperBtn) navMenu.appendChild(existingOperBtn);
    if (existingIklanBtn) navMenu.appendChild(existingIklanBtn);

    if (currentUser) {
        const fotoUser = getFotoProfilUser(currentUser);
        navAuth.innerHTML = `
            <span style="display:inline-flex; align-items:center; gap:8px; font-size:0.88rem; font-weight:600; color:var(--text-main);">
                ${renderAvatarHtml(currentUser.nama, fotoUser, 28, 0.75)}
                <span>Halo, ${currentUser.nama}</span>
            </span>
            <button type="button" class="btn btn-outline btn-sm" onclick="navigate('profil')">Profil</button>
        `;
    } else {
        navAuth.innerHTML = `
            <button type="button" class="btn btn-outline btn-sm" onclick="navigate('register')">Daftar</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="navigate('login')">Masuk</button>
        `;
    }

    refreshNotifikasiRealtime(true);
}

// ==================== SISTEM NOTIFIKASI REAL-TIME ====================
function getReadNotifStorageKey() {
    if (!currentUser || !currentUser.email) return null;
    return `ks_read_notifs_${currentUser.email.toLowerCase()}`;
}

function getReadNotifSet() {
    const key = getReadNotifStorageKey();
    if (!key) return new Set();
    try {
        const arr = JSON.parse(localStorage.getItem(key) || '[]');
        return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) {
        return new Set();
    }
}

function saveReadNotifSet(setObj) {
    const key = getReadNotifStorageKey();
    if (!key) return;
    try {
        localStorage.setItem(key, JSON.stringify(Array.from(setObj).slice(-200)));
    } catch (e) {}
}

function playNotifSound() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.28);
    } catch (e) {}
}

function tampilkanPopupNotif(notif) {
    const stack = document.getElementById('ks-live-notif-stack');
    if (!stack) return;

    const card = document.createElement('div');
    card.className = 'ks-live-notif-card';
    card.innerHTML = `
        <strong>${notif.title}</strong>
        <span>${notif.desc}</span>
    `;
    card.onclick = () => {
        card.remove();
        klikItemNotifikasi(notif.id);
    };

    stack.appendChild(card);
    playNotifSound();

    setTimeout(() => {
        if (card.parentNode) card.remove();
    }, 6000);
}

function kumpulkanNotifikasiUntukUser() {
    if (!currentUser || !currentUser.email) return [];

    const myEmail = currentUser.email.trim().toLowerCase();
    const myNama = (currentUser.nama || '').trim().toLowerCase();
    const hasil = [];

    const milikSaya = (itemEmail, itemNama) => {
        const ie = String(itemEmail || '').trim().toLowerCase();
        const inama = String(itemNama || '').trim().toLowerCase();
        if (myEmail && ie && ie === myEmail) return true;
        if (myNama && inama && inama === myNama) return true;
        return false;
    };

    const myKostIds = new Set(
        (kostList || [])
            .filter(k => milikSaya(k.pemilikEmail || k.pemilik_email, k.pemilik))
            .map(k => Number(k.id))
    );
    const myOperIds = new Set(
        (operList || [])
            .filter(o => milikSaya(o.pengoperEmail || o.pengoper_email, o.pengoper))
            .map(o => Number(o.id))
    );

    (chatThreads || []).forEach(t => {
        const pEmail = String(t.penggunaEmail || t.pengguna_email || '').toLowerCase();
        const oEmail = String(t.pemilikEmail || t.pemilik_email || '').toLowerCase();
        if (pEmail !== myEmail && oEmail !== myEmail) return;

        const msgs = Array.isArray(t.messages) ? t.messages : [];
        if (msgs.length === 0) return;

        const lastMsg = msgs[msgs.length - 1];
        const senderEmail = String(lastMsg.senderEmail || lastMsg.sender_email || '').toLowerCase();
        const senderName = lastMsg.sender || lastMsg.senderName || 'Pengguna';

        if (senderEmail === myEmail || senderName.toLowerCase() === myNama) return;

        const kostNama = t.kostNama || t.kost_nama || 'KostSpace';
        const notifId = `chat_${t.id}_${msgs.length}`;
        hasil.push({
            id: notifId,
            type: 'chat',
            icon: '💬',
            title: `Pesan baru dari ${senderName}`,
            desc: `${kostNama}: "${lastMsg.text || lastMsg.message || ''}"`,
            time: lastMsg.time || 'Baru saja',
            sortKey: Number(lastMsg.timestamp || msgs.length),
            action: () => {
                activeThreadId = t.id;
                navigate('chat');
                renderChatPage();
            }
        });
    });

    (pengajuanList || []).forEach(p => {
        const kid = Number(p.kostId || p.kost_id);
        const pemohonEmail = String(p.pemohonEmail || p.pemohon_email || '').toLowerCase();
        const pemohonNama = p.pemohonNama || p.pemohon_nama || 'Calon Penghuni';
        const kostNama = p.kostNama || p.kost_nama || 'Kost';
        const isOper = myOperIds.has(kid) || String(p.jenis || '').toLowerCase() === 'oper' || kostNama.toLowerCase().includes('[oper]');
        const isPemilikKost = myKostIds.has(kid) || myOperIds.has(kid);

        if (isPemilikKost && pemohonEmail !== myEmail) {
            const notifId = `pengajuan_masuk_${p.id}_${p.status || 'baru'}`;
            hasil.push({
                id: notifId,
                type: isOper ? 'oper' : 'sewa',
                icon: isOper ? '🔄' : '🏠',
                title: isOper ? 'Pengajuan Oper Kost Masuk' : 'Pengajuan Sewa Kost Masuk',
                desc: `${pemohonNama} mengajukan ${isOper ? 'oper' : 'sewa'} untuk ${kostNama} (${p.durasi || '-'})`,
                time: p.tanggal || 'Baru saja',
                sortKey: Number(p.id || 0),
                action: () => {
                    navigate('profil');
                    switchProfilTab('masuk');
                }
            });
        }

        if (pemohonEmail === myEmail && p.status && p.status !== 'Menunggu Konfirmasi') {
            const notifId = `status_pengajuan_${p.id}_${p.status}`;
            hasil.push({
                id: notifId,
                type: 'sewa',
                icon: p.status.toLowerCase().includes('setuju') ? '✅' : 'ℹ️',
                title: `Status Pengajuan: ${p.status}`,
                desc: `Pengajuan Anda untuk ${kostNama} telah diperbarui menjadi "${p.status}".`,
                time: p.tanggal || 'Baru saja',
                sortKey: Number(p.id || 0) + 1,
                action: () => {
                    navigate('profil');
                    switchProfilTab('riwayat');
                }
            });
        }
    });

    return hasil.sort((a, b) => b.sortKey - a.sortKey);
}

function refreshNotifikasiRealtime(silent = false) {
    const readSet = getReadNotifSet();
    const listBaru = kumpulkanNotifikasiUntukUser();
    const currentEmail = currentUser ? currentUser.email.toLowerCase() : null;

    if (currentEmail !== notifInitializedForEmail) {
        notifInitializedForEmail = currentEmail;
        knownNotifKeys = new Set(listBaru.map(n => n.id));
    } else if (!silent && currentEmail) {
        listBaru.forEach(n => {
            if (!knownNotifKeys.has(n.id) && !readSet.has(n.id)) {
                tampilkanPopupNotif(n);
            }
            knownNotifKeys.add(n.id);
        });
    }

    notifikasiList = listBaru.map(n => ({
        ...n,
        unread: !readSet.has(n.id)
    }));

    renderNotifikasiUI();
}

function renderNotifikasiUI() {
    const badgeEl = document.getElementById('nav-notif-badge');
    const fabBadgeEl = document.getElementById('fab-chat-badge');
    const listEl = document.getElementById('ks-notif-list');
    const tabMasukCount = document.getElementById('tab-masuk-count');

    const unreadNotifs = notifikasiList.filter(n => n.unread);
    const unreadChats = unreadNotifs.filter(n => n.type === 'chat');
    const unreadIncomingReq = unreadNotifs.filter(n => n.type === 'sewa' || n.type === 'oper');

    if (badgeEl) {
        if (currentUser && unreadNotifs.length > 0) {
            badgeEl.textContent = unreadNotifs.length > 99 ? '99+' : unreadNotifs.length;
            badgeEl.style.display = 'inline-flex';
        } else {
            badgeEl.style.display = 'none';
        }
    }

    if (fabBadgeEl) {
        if (currentUser && unreadChats.length > 0) {
            fabBadgeEl.textContent = unreadChats.length;
            fabBadgeEl.style.display = 'inline-flex';
        } else {
            fabBadgeEl.style.display = 'none';
        }
    }

    if (tabMasukCount) {
        tabMasukCount.textContent = unreadIncomingReq.length > 0 ? `(${unreadIncomingReq.length})` : '';
    }

    if (!listEl) return;

    if (!currentUser) {
        listEl.innerHTML = `<div class="ks-notif-empty">Masuk ke akun untuk melihat notifikasi chat &amp; pengajuan.</div>`;
        return;
    }

    if (notifikasiList.length === 0) {
        listEl.innerHTML = `<div class="ks-notif-empty">Belum ada notifikasi baru.</div>`;
        return;
    }

    listEl.innerHTML = notifikasiList.map(n => {
        const iconClass = n.type === 'chat'
            ? 'ks-notif-icon-chat'
            : (n.type === 'oper' ? 'ks-notif-icon-oper' : 'ks-notif-icon-sewa');
        return `
            <div class="ks-notif-item ${n.unread ? 'unread' : ''}" onclick="klikItemNotifikasi('${escapeQuote(n.id)}')">
                <div class="ks-notif-icon-box ${iconClass}">${n.icon}</div>
                <div class="ks-notif-body">
                    <div class="ks-notif-title">${n.title}</div>
                    <div class="ks-notif-desc">${n.desc}</div>
                    <div class="ks-notif-time">${n.time}</div>
                </div>
            </div>
        `;
    }).join('');
}

function toggleNotifDropdown(e) {
    if (e) e.stopPropagation();
    const dd = document.getElementById('ks-notif-dropdown');
    if (!dd) return;
    dd.classList.toggle('open');
    if (dd.classList.contains('open')) {
        refreshNotifikasiRealtime(true);
    }
}

function klikItemNotifikasi(notifId) {
    const readSet = getReadNotifSet();
    readSet.add(notifId);
    saveReadNotifSet(readSet);

    const target = notifikasiList.find(n => n.id === notifId);
    const dd = document.getElementById('ks-notif-dropdown');
    if (dd) dd.classList.remove('open');

    refreshNotifikasiRealtime(true);
    if (target && typeof target.action === 'function') {
        target.action();
    }
}

function tandaiSemuaNotifDibaca() {
    const readSet = getReadNotifSet();
    notifikasiList.forEach(n => readSet.add(n.id));
    saveReadNotifSet(readSet);
    refreshNotifikasiRealtime(true);
}

function tandaiNotifChatDibaca() {
    const readSet = getReadNotifSet();
    notifikasiList.filter(n => n.type === 'chat').forEach(n => readSet.add(n.id));
    saveReadNotifSet(readSet);
    refreshNotifikasiRealtime(true);
}

document.addEventListener('click', function (e) {
    const wrapper = document.getElementById('notif-bell-wrapper');
    const dd = document.getElementById('ks-notif-dropdown');
    if (wrapper && dd && !wrapper.contains(e.target)) {
        dd.classList.remove('open');
    }
});

async function sinkronisasiDataNotifikasi() {
    if (!currentUser || typeof db === 'undefined') return;
    try {
        const [{ data: usersData }, { data: chatsData }, { data: pengajuanData }] = await Promise.all([
            db.from('users').select('*'),
            db.from('chats').select('*'),
            db.from('pengajuan').select('*').order('id', { ascending: false })
        ]);

        if (Array.isArray(usersData)) {
            usersList = usersData.map(u => {
                const parsedSeen = parseWaktuKeMs(u.last_seen || u.updated_at) || ambilLastSeenLokal(u.email);
                const fotoDb = getFotoProfilUser(u);
                return {
                    ...u,
                    email: String(u.email || '').trim().toLowerCase(),
                    savedKostIds: u.saved_kost_ids || [],
                    fotoProfil: fotoDb,
                    foto_profil: fotoDb,
                    lastSeen: parsedSeen
                };
            });
        }

        if (Array.isArray(chatsData)) {
            chatThreads = chatsData.map(c => ({
                ...c,
                kostId: c.kost_id ?? c.kostId,
                kostNama: c.kost_nama ?? c.kostNama,
                penggunaEmail: c.pengguna_email ?? c.penggunaEmail,
                penggunaNama: c.pengguna_nama ?? c.penggunaNama,
                pemilikEmail: c.pemilik_email ?? c.pemilikEmail,
                pemilikNama: c.pemilik_nama ?? c.pemilikNama
            }));
            const chatView = document.getElementById('view-chat');
            if (
                chatView &&
                chatView.classList.contains('active') &&
                typeof renderChatPage === 'function' &&
                editingMessageIndex === null &&
                openMessageMenuIndex === null
            ) {
                renderChatPage();
            }
        }

        if (Array.isArray(pengajuanData)) {
            pengajuanList = pengajuanData.map(p => ({
                ...p,
                kostId: p.kost_id ?? p.kostId,
                kostNama: p.kost_nama ?? p.kostNama,
                pemohonNama: p.pemohon_nama ?? p.pemohonNama,
                pemohonEmail: p.pemohon_email ?? p.pemohonEmail
            }));

            const detailView = document.getElementById('view-detail-kost');
            if (detailView && detailView.classList.contains('active')) {
                if (selectedSubmissionType === 'oper' && selectedOperDetail) {
                    showDetailOperKost(selectedOperDetail.id, true);
                } else if (selectedSubmissionType === 'sewa' && selectedKostDetail) {
                    showDetailKost(selectedKostDetail.id, true);
                }
            }
        }

        refreshNotifikasiRealtime(false);
    } catch (err) {}
}

function bukaFloatingChat() {
    if (!currentUser) {
        showToast('Silakan masuk terlebih dahulu untuk membuka pesan.');
        navigate('login');
        return;
    }
    navigate('chat');
}

function buildMapsLink(lokasi, isDetailPage = false) {
    const alamatTeks = lokasi || 'Lokasi belum diisi';
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alamatTeks)}`;

    if (isDetailPage) {
        return `
            <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" title="Buka lokasi di Google Maps" 
               style="color: var(--primary, #ff477e); text-decoration: underline; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">
                &#128205; ${alamatTeks} <span style="font-size: 0.85em;">(Buka Google Maps &#8599;)</span>
            </a>
        `;
    }

    return `
        <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" title="Klik untuk melihat di Google Maps" 
           style="color: inherit; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;"
           onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">
            &#128205; ${alamatTeks} <span style="font-size: 0.78rem; color: var(--primary, #ff477e); font-weight: 600;">(Maps &#8599;)</span>
        </a>
    `;
}

// ==================== PETA INTERAKTIF PILIH LOKASI ====================
function initOperMap() {
    const mapContainer = document.getElementById('map-oper');
    if (!mapContainer || typeof L === 'undefined') return;

    const defaultLat = -3.7928;
    const defaultLng = 102.2608;

    setTimeout(() => {
        if (!operMapInstance) {
            operMapInstance = L.map('map-oper').setView([defaultLat, defaultLng], 14);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; OpenStreetMap'
            }).addTo(operMapInstance);

            operMapMarker = L.marker([defaultLat, defaultLng], { draggable: true }).addTo(operMapInstance);

            operMapInstance.on('click', async function (e) {
                const { lat, lng } = e.latlng;
                operMapMarker.setLatLng([lat, lng]);
                await isiAlamatDariKoordinat(lat, lng, 'oper-lokasi');
            });

            operMapMarker.on('dragend', async function () {
                const pos = operMapMarker.getLatLng();
                await isiAlamatDariKoordinat(pos.lat, pos.lng, 'oper-lokasi');
            });
        } else {
            operMapInstance.invalidateSize();
        }
    }, 250);
}

function initIklanMap() {
    const mapContainer = document.getElementById('map-iklan');
    if (!mapContainer || typeof L === 'undefined') return;

    const defaultLat = -3.7928;
    const defaultLng = 102.2608;

    setTimeout(() => {
        if (!iklanMapInstance) {
            iklanMapInstance = L.map('map-iklan').setView([defaultLat, defaultLng], 14);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; OpenStreetMap'
            }).addTo(iklanMapInstance);

            iklanMapMarker = L.marker([defaultLat, defaultLng], { draggable: true }).addTo(iklanMapInstance);

            iklanMapInstance.on('click', async function (e) {
                const { lat, lng } = e.latlng;
                iklanMapMarker.setLatLng([lat, lng]);
                await isiAlamatDariKoordinat(lat, lng, 'iklan-lokasi');
            });

            iklanMapMarker.on('dragend', async function () {
                const pos = iklanMapMarker.getLatLng();
                await isiAlamatDariKoordinat(pos.lat, pos.lng, 'iklan-lokasi');
            });
        } else {
            iklanMapInstance.invalidateSize();
        }
    }, 250);
}

async function isiAlamatDariKoordinat(lat, lng, inputId) {
    const inputEl = document.getElementById(inputId);
    if (!inputEl) return;
    inputEl.value = `Memuat alamat (${lat.toFixed(5)}, ${lng.toFixed(5)})...`;

    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const data = await res.json();
        if (data && data.display_name) {
            const bagian = data.display_name.split(',').slice(0, 3).join(',').trim();
            inputEl.value = bagian;
        } else {
            inputEl.value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        }
    } catch (err) {
        inputEl.value = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }
}

function gunakanLokasiSaya(tipe) {
    if (!navigator.geolocation) {
        showToast('Browser tidak mendukung GPS.');
        return;
    }
    showToast('Mendeteksi lokasi Anda...');
    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            if (tipe === 'oper' && operMapInstance && operMapMarker) {
                operMapInstance.setView([lat, lng], 16);
                operMapMarker.setLatLng([lat, lng]);
                await isiAlamatDariKoordinat(lat, lng, 'oper-lokasi');
            } else if (tipe === 'iklan' && iklanMapInstance && iklanMapMarker) {
                iklanMapInstance.setView([lat, lng], 16);
                iklanMapMarker.setLatLng([lat, lng]);
                await isiAlamatDariKoordinat(lat, lng, 'iklan-lokasi');
            }
            showToast('Lokasi berhasil ditetapkan!');
        },
        () => {
            showToast('Izin lokasi ditolak. Silakan klik titik langsung di peta.');
        }
    );
}

function bukaGoogleMapsDariInput(inputId) {
    const val = document.getElementById(inputId)?.value.trim();
    const query = val || 'Kota Bengkulu';
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`, '_blank');
}

// ==================== HELPER AKUN PEMILIK / PENGOPER ====================
function cariUserByEmailAtauNama(email, nama) {
    const eLow = String(email || '').trim().toLowerCase();
    const nLow = String(nama || '').trim().toLowerCase();
    if (!Array.isArray(usersList)) return null;

    if (eLow) {
        const byEmail = usersList.find(u => String(u.email || '').trim().toLowerCase() === eLow);
        if (byEmail) return byEmail;
    }
    if (nLow) {
        const byNama = usersList.find(u => String(u.nama || '').trim().toLowerCase() === nLow);
        if (byNama) return byNama;
    }
    return null;
}

function escapeQuote(str) {
    return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function renderTombolAkunPemilik(nama, email) {
    const userObj = cariUserByEmailAtauNama(email, nama);
    const namaTampil = (userObj && userObj.nama) || nama || email || 'Pengguna KostSpace';
    const emailTampil = (userObj && userObj.email) || email || '';
    const fotoUrl = getFotoProfilUser(userObj);
    const inisial = namaTampil.charAt(0).toUpperCase();

    return `
        <button type="button" class="clickable-owner-link"
                onclick="bukaProfilAkun('${escapeQuote(emailTampil)}', '${escapeQuote(namaTampil)}')"
                title="Klik untuk melihat profil & semua postingan akun ini">
            ${fotoUrl
                ? `<img src="${fotoUrl}" alt="${inisial}" class="clickable-owner-avatar" style="object-fit:cover;">`
                : `<span class="clickable-owner-avatar">${inisial}</span>`
            }
            <span>${namaTampil}</span>
            <span style="font-size:0.76rem; opacity:0.8;">&rarr; Lihat Akun</span>
        </button>
    `;
}

function bukaProfilAkun(email, nama) {
    const eLow = String(email || '').trim().toLowerCase();
    const nLow = String(nama || '').trim().toLowerCase();

    if (currentUser) {
        const isMeByEmail = eLow && String(currentUser.email || '').trim().toLowerCase() === eLow;
        const isMeByNama = nLow && String(currentUser.nama || '').trim().toLowerCase() === nLow;
        if (isMeByEmail || isMeByNama) {
            navigate('profil');
            switchProfilTab('postingan');
            return;
        }
    }

    const userTarget = cariUserByEmailAtauNama(email, nama);
    const namaFinal = (userTarget && userTarget.nama) || nama || email || 'Pengguna KostSpace';
    const emailFinal = (userTarget && userTarget.email) || email || '';
    const teleponFinal = (userTarget && userTarget.telepon) || '';
    const alamatFinal = (userTarget && userTarget.alamat) || 'Anggota Terverifikasi KostSpace';
    const fotoFinal = getFotoProfilUser(userTarget);

    const avatarEl = document.getElementById('pub-avatar');
    const namaEl = document.getElementById('pub-nama');
    const metaEl = document.getElementById('pub-meta');
    const titleEl = document.getElementById('pub-list-title');
    const actionsEl = document.getElementById('pub-actions');
    const gridEl = document.getElementById('pub-postingan-grid');

    if (avatarEl) {
        if (fotoFinal) {
            avatarEl.innerHTML = `<img src="${fotoFinal}" alt="${namaFinal}" style="width:100%; height:100%; object-fit:cover; display:block;">`;
        } else {
            avatarEl.textContent = namaFinal.charAt(0).toUpperCase();
        }
    }
    if (namaEl) namaEl.textContent = namaFinal;
    if (metaEl) metaEl.textContent = `${alamatFinal}${teleponFinal ? ' • WA: ' + teleponFinal : ''}`;
    if (titleEl) titleEl.textContent = `Semua Postingan oleh ${namaFinal}`;

    if (actionsEl) {
        if (teleponFinal) {
            let waClean = String(teleponFinal).replace(/[^0-9]/g, '');
            if (waClean.startsWith('0')) waClean = '62' + waClean.slice(1);
            else if (!waClean.startsWith('62')) waClean = '62' + waClean;
            actionsEl.innerHTML = `<a href="https://wa.me/${waClean}" target="_blank" class="btn btn-primary btn-sm">Hubungi via WhatsApp</a>`;
        } else {
            actionsEl.innerHTML = '';
        }
    }

    const cocokMilik = (itemEmail, itemNama) => {
        const ie = String(itemEmail || '').trim().toLowerCase();
        const inama = String(itemNama || '').trim().toLowerCase();
        if (emailFinal && ie && ie === emailFinal.toLowerCase()) return true;
        if (namaFinal && inama && inama === namaFinal.toLowerCase()) return true;
        return false;
    };

    const iklanMilik = kostList
        .filter(k => cocokMilik(k.pemilikEmail || k.pemilik_email, k.pemilik))
        .map(k => ({ ...k, _jenis: 'iklan' }));

    const operMilik = operList
        .filter(o => cocokMilik(o.pengoperEmail || o.pengoper_email, o.pengoper))
        .map(o => ({ ...o, _jenis: 'oper' }));

    const gabungan = [...iklanMilik, ...operMilik];

    if (gridEl) {
        if (gabungan.length === 0) {
            gridEl.innerHTML = `<div class="info-card" style="grid-column:1/-1; text-align:center;">Belum ada postingan lainnya dari akun <strong>${namaFinal}</strong>.</div>`;
        } else {
            gridEl.innerHTML = gabungan.map(item => {
                const isOper = item._jenis === 'oper';
                const foto = item.foto || (isOper
                    ? 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80'
                    : 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80');
                const detailFn = isOper ? `bukaDetailOperKost(${item.id})` : `bukaDetailSewaKost(${item.id})`;
                return `
                    <div class="card">
                        <div class="card-img-wrapper">
                            <img src="${foto}" alt="${item.nama}" class="card-img">
                            <span class="badge" style="${isOper ? 'background:var(--accent);' : ''}">${isOper ? 'OPER SISA SEWA' : 'SEWA KOST'}</span>
                        </div>
                        <div class="card-body">
                            <h3 class="card-title">${item.nama}</h3>
                            <p class="card-location">${buildMapsLink(item.lokasi, false)}</p>
                            <div class="card-footer" style="margin-top:10px;">
                                <span class="price">${formatRupiah(item.harga)}</span>
                            </div>
                            <button type="button" class="btn btn-primary full-width" style="margin-top:12px;" onclick="${detailFn}">Lihat Detail</button>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    navigate('profil-publik');
}

// ==================== FUNGSI KHUSUS BERANDA ====================
function renderBeranda() {
    const container = document.getElementById('beranda-kost-list');
    if (!container) return;

    const sorotanKost = Array.isArray(kostList) ? kostList.slice(0, 3) : [];
    if (sorotanKost.length === 0) {
        container.innerHTML = `<p style="color:var(--text-muted); grid-column:1/-1;">Belum ada data kost tersedia saat ini.</p>`;
        return;
    }

    container.innerHTML = sorotanKost.map(k => createSewaKostCardHTML(k)).join('');
}

// ==================== FUNGSI KHUSUS SEWA KOST ====================
function createSewaKostCardHTML(k) {
    const savedIds = currentUser && currentUser.savedKostIds ? currentUser.savedKostIds : [];
    const isSaved = savedIds.includes(k.id);
    const fotoDefault = 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80';
    const foto = k.foto || fotoDefault;
    const genderLabel = getGenderItem(k);

    return `
        <div class="card">
            <div class="card-img-wrapper">
                <img src="${foto}" alt="${k.nama}" class="card-img">
                <span class="badge">SEWA KOST</span>
                <span class="badge" style="left:auto; right:10px; background:#0A1D3E;">${genderLabel}</span>
            </div>
            <div class="card-body">
                <h3 class="card-title">${k.nama}</h3>
                <p class="card-location">${buildMapsLink(k.lokasi, false)}</p>
                <div class="card-footer">
                    <div>
                        <span class="price">${formatRupiah(k.harga)}</span>
                    </div>
                    <span style="font-size:0.82rem; color:var(--text-muted);">&#128716; ${k.kamar || '1'} Kamar &bull; ${genderLabel}</span>
                </div>
                <div style="display: flex; gap: 8px; margin-top: 12px;">
                    <button type="button" class="btn btn-primary" style="flex: 2;" onclick="bukaDetailSewaKost(${k.id})">Lihat &amp; Sewa</button>
                    <button type="button" class="btn ${isSaved ? 'btn-primary' : 'btn-outline'}" style="flex: 1; font-size: 0.85rem;" onclick="toggleSaveKost(${k.id})">
                        ${isSaved ? '❤️ Disimpan' : '🤍 Simpan'}
                    </button>
                </div>
            </div>
        </div>
    `;
}

function renderSewaKost() {
    const container = document.getElementById('katalog-kost-list');
    if (!container) return;

    if (!Array.isArray(kostList) || kostList.length === 0) {
        container.innerHTML = `<p style="color:var(--text-muted); grid-column:1/-1;">Belum ada kost yang tersedia untuk disewa.</p>`;
        return;
    }

    container.innerHTML = kostList.map(k => createSewaKostCardHTML(k)).join('');
}

function renderKatalogKost() {
    renderSewaKost();
}

function filterSewaKost() {
    const keyword = (document.getElementById('search-kost-input')?.value || '').toLowerCase();
    const filterGender = document.getElementById('filter-gender')?.value || 'all';
    const filterHarga = document.getElementById('filter-harga')?.value || 'all';
    const filterFasilitas = document.getElementById('filter-fasilitas')?.value || 'all';

    const filtered = (kostList || []).filter(k => {
        const matchKeyword =
            String(k.nama || '').toLowerCase().includes(keyword) ||
            String(k.lokasi || '').toLowerCase().includes(keyword);

        let matchGender = true;
        if (filterGender !== 'all') {
            matchGender = getGenderItem(k).toLowerCase() === filterGender.toLowerCase();
        }

        let matchHarga = true;
        const harga = Number(k.harga || 0);
        if (filterHarga === 'low') matchHarga = harga < 1000000;
        else if (filterHarga === 'mid') matchHarga = harga >= 1000000 && harga <= 1500000;
        else if (filterHarga === 'high') matchHarga = harga > 1500000;

        let matchFasilitas = true;
        if (filterFasilitas !== 'all') {
            const fasStr = Array.isArray(k.fasilitas) ? k.fasilitas.join(', ') : String(k.fasilitas || '');
            matchFasilitas = fasStr.toLowerCase().includes(filterFasilitas.toLowerCase());
        }

        return matchKeyword && matchGender && matchHarga && matchFasilitas;
    });

    const container = document.getElementById('katalog-kost-list');
    if (!container) return;

    if (filtered.length === 0) {
        container.innerHTML = `<p style="color:var(--text-muted); grid-column:1/-1;">Tidak ada kost sewa yang cocok dengan filter pencarian.</p>`;
        return;
    }

    container.innerHTML = filtered.map(k => createSewaKostCardHTML(k)).join('');
}

function filterKost() {
    filterSewaKost();
}

function bukaDetailSewaKost(kostId, skipNavigate = false) {
    selectedSubmissionType = 'sewa';
    return showDetailKost(kostId, skipNavigate);
}

// ==================== HELPER STATUS PENGAJUAN AKTIF USER ====================
function cariPengajuanAktifUser(targetId) {
    if (!currentUser || !currentUser.email || !Array.isArray(pengajuanList)) return null;
    const myEmail = currentUser.email.trim().toLowerCase();
    const numTarget = Number(targetId);

    return pengajuanList.find(p => {
        const pEmail = String(p.pemohonEmail || p.pemohon_email || '').trim().toLowerCase();
        const kid = Number(p.kostId || p.kost_id);
        const st = String(p.status || '').toLowerCase();
        const masihAktif = !st.includes('tolak') && !st.includes('batal');
        return pEmail === myEmail && kid === numTarget && masihAktif;
    }) || null;
}

async function batalkanPengajuanUser(pengajuanId, refreshDetail = false) {
    const numId = Number(pengajuanId);
    const target = pengajuanList.find(p => Number(p.id) === numId);
    if (!target) return;

    if (!confirm(`Yakin ingin membatalkan pengajuan untuk "${target.kostNama || target.kost_nama}"?`)) return;

    const { error } = await db.from('pengajuan').delete().eq('id', numId);
    if (error) {
        showToast('Gagal membatalkan pengajuan: ' + error.message);
        return;
    }

    pengajuanList = pengajuanList.filter(p => Number(p.id) !== numId);
    refreshNotifikasiRealtime(true);
    showToast('Pengajuan berhasil dibatalkan.');

    if (refreshDetail) {
        if (selectedSubmissionType === 'oper' && selectedOperDetail) {
            showDetailOperKost(selectedOperDetail.id, true);
        } else if (selectedSubmissionType === 'sewa' && selectedKostDetail) {
            showDetailKost(selectedKostDetail.id, true);
        }
    }

    renderProfil();
}

// ==================== DETAIL KOST & SEWA / OPER ====================
function showDetailKost(kostId, skipNavigate = false) {
    const kost = kostList.find(k => Number(k.id) === Number(kostId));
    if (!kost) {
        showToast('Data kost tidak ditemukan.');
        return;
    }
    selectedKostDetail = kost;
    selectedSubmissionType = 'sewa';

    const container = document.getElementById('detail-kost-container');
    const foto = kost.foto || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80';
    const pemilikEmail = kost.pemilikEmail || kost.pemilik_email || '';
    const userPemilik = cariUserByEmailAtauNama(pemilikEmail, kost.pemilik);
    const pemilikNama = (userPemilik && userPemilik.nama) || kost.pemilik || pemilikEmail || 'Pemilik Kost';
    const genderLabel = getGenderItem(kost);

    let fasilitasTeks = kost.fasilitas || 'Wi-Fi, AC, Kamar Mandi Dalam';
    try {
        if (Array.isArray(fasilitasTeks)) {
            fasilitasTeks = fasilitasTeks.join(', ');
        } else if (typeof fasilitasTeks === 'string' && fasilitasTeks.startsWith('[')) {
            const parsed = JSON.parse(fasilitasTeks);
            if (Array.isArray(parsed)) fasilitasTeks = parsed.join(', ');
        }
    } catch (e) {}

    const pengajuanAktif = cariPengajuanAktifUser(kost.id);
    const statusTeks = pengajuanAktif ? (pengajuanAktif.status || 'Menunggu Konfirmasi') : '';
    const isDisetujui = statusTeks.toLowerCase().includes('setuju');

    const tombolAksiSewaHtml = pengajuanAktif ? `
        <button type="button" class="btn" disabled
                style="flex:1.2; min-width:170px; background:${isDisetujui ? '#DCFCE7' : '#FEF3C7'}; color:${isDisetujui ? '#15803D' : '#B45309'}; border:1px solid ${isDisetujui ? '#86EFAC' : '#FCD34D'}; font-weight:700; cursor:default;">
            ${isDisetujui ? '&#9989; Pengajuan Disetujui' : '&#9203; Menunggu Konfirmasi'}
        </button>
        <button type="button" class="btn btn-danger" style="flex:1; min-width:150px;"
                onclick="batalkanPengajuanUser(${pengajuanAktif.id}, true)">
            Batalkan Sewa
        </button>
    ` : `
        <button type="button" class="btn btn-primary" style="flex:1; min-width:150px;" onclick="openAjukanSewa('sewa')">Ajukan Sewa</button>
    `;

    container.innerHTML = `
        <div class="detail-grid">
            <div>
                <img src="${foto}" alt="${kost.nama}" style="width:100%; border-radius:12px; object-fit:cover; max-height:400px;">
            </div>
            <div>
                <span class="pill-badge">SEWA KOST &bull; ${genderLabel}</span>
                <h1 style="margin-top:8px; font-size:1.8rem;">${kost.nama}</h1>
                <p style="margin-bottom:12px;">${buildMapsLink(kost.lokasi, true)}</p>
                <h3 style="color:var(--primary); font-size:1.5rem; margin-bottom:16px;">${formatRupiah(kost.harga)}</h3>
                
                <div style="background:var(--bg-secondary); padding:16px; border-radius:8px; margin-bottom:20px;">
                    <strong>Tipe Penghuni:</strong>
                    <p style="margin-top:4px; color:var(--text-muted);">${genderLabel}</p>
                    <strong style="display:block; margin-top:10px;">Fasilitas:</strong>
                    <p style="margin-top:4px; color:var(--text-muted); text-transform:capitalize;">${fasilitasTeks}</p>
                    <strong style="display:block; margin-top:10px;">Ketersediaan Kamar:</strong>
                    <p style="margin-top:4px; color:var(--text-muted);">${kost.kamar || '1'} Kamar</p>
                    ${kost.deskripsi ? `
                        <strong style="display:block; margin-top:10px;">Deskripsi &amp; Peraturan:</strong>
                        <p style="margin-top:4px; color:var(--text-muted); line-height:1.5;">${kost.deskripsi}</p>
                    ` : ''}
                    <strong style="display:block; margin-top:12px;">Pemilik / Pengelola Kost:</strong>
                    <div style="margin-top:4px;">${renderTombolAkunPemilik(pemilikNama, pemilikEmail)}</div>
                </div>

                ${pengajuanAktif ? `
                    <div style="background:#EFF6FF; border:1px solid #BFDBFE; color:#1E3A8A; padding:10px 14px; border-radius:9px; font-size:0.84rem; margin-bottom:14px;">
                        Anda sudah mengajukan sewa kost ini (Masuk: <strong>${pengajuanAktif.tanggal || '-'}</strong>, Durasi: <strong>${pengajuanAktif.durasi || '-'}</strong>).
                    </div>
                ` : ''}

                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    ${tombolAksiSewaHtml}
                    <button type="button" class="btn btn-outline" style="flex:1; min-width:150px; white-space:nowrap;" onclick="openChatWithPemilik('${escapeQuote(pemilikEmail || 'pemilik@kostspace.com')}', '${escapeQuote(kost.nama)}', ${kost.id})">&#128172; Hubungi Pemilik</button>
                </div>
            </div>
        </div>
    `;

    if (!skipNavigate) navigate('detail-kost');
}

function openAjukanSewa(tipe = 'sewa') {
    if (!currentUser) {
        showToast('Silakan masuk terlebih dahulu untuk mengajukan.');
        return navigate('login');
    }

    selectedSubmissionType = tipe;
    const targetObj = tipe === 'oper' ? selectedOperDetail : selectedKostDetail;
    if (!targetObj) return;

    const sudahAda = cariPengajuanAktifUser(targetObj.id);
    if (sudahAda) {
        showToast('Anda sudah memiliki pengajuan aktif untuk hunian ini.');
        return;
    }

    const badgeEl = document.getElementById('sewa-form-badge');
    const titleEl = document.getElementById('sewa-form-title');
    const submitBtnEl = document.getElementById('sewa-submit-btn');

    if (tipe === 'oper') {
        if (badgeEl) badgeEl.textContent = 'PENGAJUAN OPER KOST';
        if (titleEl) titleEl.textContent = 'Ajukan Oper Sisa Sewa Kost';
        if (submitBtnEl) submitBtnEl.textContent = 'Kirim Pengajuan Oper';
    } else {
        if (badgeEl) badgeEl.textContent = 'PENGAJUAN SEWA';
        if (titleEl) titleEl.textContent = 'Ajukan Sewa Kost';
        if (submitBtnEl) submitBtnEl.textContent = 'Kirim Pengajuan Sewa';
    }

    document.getElementById('sewa-kost-target').textContent = `Mengajukan ${tipe === 'oper' ? 'oper kost' : 'sewa'} untuk: ${targetObj.nama} (${formatRupiah(targetObj.harga)})`;
    document.getElementById('sewa-nama').value = currentUser.nama || '';
    const genderSelect = document.getElementById('sewa-gender');
    if (genderSelect) genderSelect.value = getGenderItem(targetObj);
    document.getElementById('sewa-telepon').value = currentUser.telepon || '';
    document.getElementById('sewa-tanggal').value = '';
    document.getElementById('sewa-pesan').value = '';
    navigate('ajukan-sewa');
}

async function submitPengajuanSewa(e) {
    e.preventDefault();
    if (!currentUser) return;

    const isOper = selectedSubmissionType === 'oper';
    const targetObj = isOper ? selectedOperDetail : selectedKostDetail;
    if (!targetObj) return;

    const labelNamaKost = isOper ? `[Oper] ${targetObj.nama}` : targetObj.nama;
    const genderPemohon = normalisasiGender(document.getElementById('sewa-gender')?.value || 'Campur');

    const basePayload = {
        id: Date.now(),
        kost_id: targetObj.id,
        kost_nama: labelNamaKost,
        pemohon_nama: document.getElementById('sewa-nama').value,
        pemohon_email: currentUser.email,
        telepon: document.getElementById('sewa-telepon').value,
        tanggal: document.getElementById('sewa-tanggal').value,
        durasi: document.getElementById('sewa-durasi').value,
        pesan: document.getElementById('sewa-pesan').value,
        status: 'Menunggu Konfirmasi'
    };

    let { error } = await db.from('pengajuan').insert([{ ...basePayload, gender: genderPemohon }]);

    if (error && String(error.message || '').includes('gender')) {
        const retry = await db.from('pengajuan').insert([basePayload]);
        error = retry.error;
    }

    if (error) {
        showToast('Gagal mengirim pengajuan: ' + error.message);
        return;
    }

    pengajuanList.unshift({
        ...basePayload,
        gender: genderPemohon,
        kostId: targetObj.id,
        kostNama: labelNamaKost,
        pemohonNama: basePayload.pemohon_nama,
        pemohonEmail: currentUser.email
    });

    refreshNotifikasiRealtime(true);
    showToast(isOper ? 'Pengajuan oper kost berhasil dikirim!' : 'Pengajuan sewa berhasil dikirim!');

    if (isOper) {
        showDetailOperKost(targetObj.id);
    } else {
        showDetailKost(targetObj.id);
    }
}

// ==================== FAVORIT & TERSIMPAN ====================
async function toggleSaveKost(kostId) {
    if (!currentUser) {
        showToast('Silakan masuk untuk menyimpan kost favorit.');
        return navigate('login');
    }

    if (!currentUser.savedKostIds) currentUser.savedKostIds = [];

    const idx = currentUser.savedKostIds.indexOf(kostId);
    if (idx > -1) {
        currentUser.savedKostIds.splice(idx, 1);
        showToast('Kost dihapus dari daftar tersimpan.');
    } else {
        currentUser.savedKostIds.push(kostId);
        showToast('Kost berhasil disimpan ke favorit!');
    }

    await saveAllData();
    renderSewaKost();
    renderBeranda();
    renderProfil();
}

// ==================== FUNGSI KHUSUS OPER KOST ====================
function createOperKostCardHTML(o) {
    const foto = o.foto || 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80';
    const pengoperEmail = o.pengoperEmail || o.pengoper_email || '';
    const pengoperNama = o.pengoper || 'Penghuni';
    const genderLabel = getGenderItem(o);

    return `
        <div class="card">
            <div class="card-img-wrapper">
                <img src="${foto}" alt="${o.nama}" class="card-img">
                <span class="badge" style="background:var(--accent);">OPER SISA SEWA</span>
                <span class="badge" style="left:auto; right:10px; background:#0A1D3E;">${genderLabel}</span>
            </div>
            <div class="card-body">
                <h3 class="card-title">${o.nama}</h3>
                <p class="card-location">${buildMapsLink(o.lokasi, false)}</p>
                <p style="font-size:0.88rem; color:var(--text-muted); margin:8px 0;">${o.deskripsi}</p>
                <div class="card-footer" style="margin-top:12px;">
                    <span class="price">${formatRupiah(o.harga)}</span>
                    <button type="button" onclick="bukaProfilAkun('${escapeQuote(pengoperEmail)}', '${escapeQuote(pengoperNama)}')"
                            style="background:none; border:none; padding:0; font-size:0.82rem; font-weight:700; color:var(--navy-primary); text-decoration:underline; cursor:pointer;">
                        Pengoper: ${pengoperNama}
                    </button>
                </div>
                <button type="button" class="btn btn-primary full-width" style="margin-top:12px;" onclick="bukaDetailOperKost(${o.id})">Lihat &amp; Ajukan Oper</button>
            </div>
        </div>
    `;
}

function renderOperKost() {
    const container = document.getElementById('oper-kost-list');
    if (!container) return;

    if (!Array.isArray(operList) || operList.length === 0) {
        container.innerHTML = `<p style="color:var(--text-muted); grid-column:1/-1;">Belum ada info oper kost saat ini.</p>`;
        return;
    }

    container.innerHTML = operList.map(o => createOperKostCardHTML(o)).join('');
}

function bukaDetailOperKost(operId, skipNavigate = false) {
    selectedSubmissionType = 'oper';
    return showDetailOperKost(operId, skipNavigate);
}

function showDetailOperKost(operId, skipNavigate = false) {
    const oper = operList.find(o => Number(o.id) === Number(operId));
    if (!oper) {
        showToast('Data oper kost tidak ditemukan.');
        return;
    }
    selectedOperDetail = oper;
    selectedSubmissionType = 'oper';

    const container = document.getElementById('detail-kost-container');
    const foto = oper.foto || 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80';
    const pengoperEmail = oper.pengoperEmail || oper.pengoper_email || '';
    const pengoperNama = oper.pengoper || 'Penghuni';
    const genderLabel = getGenderItem(oper);

    const pengajuanAktif = cariPengajuanAktifUser(oper.id);
    const statusTeks = pengajuanAktif ? (pengajuanAktif.status || 'Menunggu Konfirmasi') : '';
    const isDisetujui = statusTeks.toLowerCase().includes('setuju');

    const tombolAksiOperHtml = pengajuanAktif ? `
        <button type="button" class="btn" disabled
                style="flex:1.2; min-width:175px; background:${isDisetujui ? '#DCFCE7' : '#FEF3C7'}; color:${isDisetujui ? '#15803D' : '#B45309'}; border:1px solid ${isDisetujui ? '#86EFAC' : '#FCD34D'}; font-weight:700; cursor:default;">
            ${isDisetujui ? '&#9989; Oper Disetujui' : '&#9203; Menunggu Konfirmasi'}
        </button>
        <button type="button" class="btn btn-danger" style="flex:1; min-width:150px;"
                onclick="batalkanPengajuanUser(${pengajuanAktif.id}, true)">
            Batalkan Oper
        </button>
    ` : `
        <button type="button" class="btn btn-primary" style="flex:1; min-width:155px;" onclick="openAjukanSewa('oper')">Ajukan Oper Kost</button>
    `;

    container.innerHTML = `
        <div class="detail-grid">
            <div>
                <img src="${foto}" alt="${oper.nama}" style="width:100%; border-radius:12px; object-fit:cover; max-height:400px;">
            </div>
            <div>
                <span class="pill-badge" style="background:var(--accent);">OPER SISA SEWA KOST &bull; ${genderLabel}</span>
                <h1 style="margin-top:8px; font-size:1.8rem;">${oper.nama}</h1>
                <p style="margin-bottom:12px;">${buildMapsLink(oper.lokasi, true)}</p>
                <h3 style="color:var(--primary); font-size:1.5rem; margin-bottom:16px;">${formatRupiah(oper.harga)}</h3>
                
                <div style="background:var(--bg-secondary); padding:16px; border-radius:8px; margin-bottom:20px;">
                    <strong>Tipe Penghuni:</strong>
                    <p style="margin-top:4px; color:var(--text-muted);">${genderLabel}</p>
                    <strong style="display:block; margin-top:10px;">Deskripsi & Sisa Masa Sewa:</strong>
                    <p style="margin-top:6px; color:var(--text-muted); line-height:1.5;">${oper.deskripsi}</p>
                    <strong style="display:block; margin-top:12px;">Pengoper / Penghuni Sebelumnya:</strong>
                    <div style="margin-top:4px;">${renderTombolAkunPemilik(pengoperNama, pengoperEmail)}</div>
                </div>

                ${pengajuanAktif ? `
                    <div style="background:#EFF6FF; border:1px solid #BFDBFE; color:#1E3A8A; padding:10px 14px; border-radius:9px; font-size:0.84rem; margin-bottom:14px;">
                        Anda sudah mengajukan oper kost ini (Mulai: <strong>${pengajuanAktif.tanggal || '-'}</strong>, Durasi: <strong>${pengajuanAktif.durasi || '-'}</strong>).
                    </div>
                ` : ''}

                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    ${tombolAksiOperHtml}
                    <button type="button" class="btn btn-outline" style="flex:1; min-width:155px; white-space:nowrap;" onclick="openChatWithPemilik('${escapeQuote(pengoperEmail || 'pengoper@kostspace.com')}', '${escapeQuote(oper.nama)}', ${oper.id})">&#128172; Hubungi Pengoper</button>
                </div>
            </div>
        </div>
    `;

    if (!skipNavigate) navigate('detail-kost');
}

function handlePostingOperClick() {
    if (!currentUser) {
        showToast('Silakan masuk terlebih dahulu untuk memposting oper kost.');
        return navigate('login');
    }
    const formOper = document.getElementById('form-oper');
    if (formOper) formOper.reset();
    const prevImg = document.getElementById('oper-preview-img');
    if (prevImg) {
        prevImg.src = '';
        prevImg.style.display = 'none';
    }
    const ph = document.getElementById('oper-upload-placeholder');
    if (ph) ph.style.display = 'block';
    tempUploadedBase64.oper = null;
    navigate('posting-oper');
    initOperMap();
}

function handlePasangIklanClick() {
    if (!currentUser) {
        showToast('Silakan masuk terlebih dahulu untuk memasang iklan kost.');
        return navigate('login');
    }
    const formIklan = document.getElementById('form-iklan-kost');
    if (formIklan) formIklan.reset();
    const prevImg = document.getElementById('iklan-preview-img');
    if (prevImg) {
        prevImg.src = '';
        prevImg.style.display = 'none';
    }
    const ph = document.getElementById('iklan-upload-placeholder');
    if (ph) ph.style.display = 'block';
    tempUploadedBase64.kost = null;
    navigate('pasang-iklan');
    initIklanMap();
}

async function submitOperKost(e) {
    e.preventDefault();
    if (!currentUser) return;

    const genderDipilih = normalisasiGender(document.getElementById('oper-gender')?.value || 'Campur');

    const newOper = {
        id: Date.now(),
        nama: document.getElementById('oper-nama').value,
        lokasi: document.getElementById('oper-lokasi').value,
        harga: Number(document.getElementById('oper-harga').value),
        gender: genderDipilih,
        deskripsi: document.getElementById('oper-deskripsi').value,
        foto: tempUploadedBase64.oper || '',
        pengoper: currentUser.nama,
        pengoper_email: currentUser.email
    };

    operList.unshift({ ...newOper, pengoperEmail: currentUser.email });
    await db.from('oper_kost').insert([newOper]);

    showToast('Oper kost berhasil diposting!');
    navigate('oper-kost');
    renderOperKost();
    renderProfil();
}

// ==================== PASANG IKLAN KOST BARU ====================
async function submitPasangIklanKost(e) {
    e.preventDefault();
    if (!currentUser) {
        showToast('Silakan masuk terlebih dahulu untuk memasang iklan kost.');
        return navigate('login');
    }

    const previewImg = document.getElementById('iklan-preview-img');
    const fotoData = (previewImg && previewImg.src && previewImg.style.display !== 'none')
        ? previewImg.src
        : 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80';

    const genderDipilih = normalisasiGender(document.getElementById('iklan-gender')?.value || 'Campur');

    const newKostDb = {
        id: Date.now(),
        nama: document.getElementById('iklan-nama').value.trim(),
        lokasi: document.getElementById('iklan-lokasi').value.trim(),
        harga: Number(document.getElementById('iklan-harga').value),
        gender: genderDipilih,
        fasilitas: document.getElementById('iklan-fasilitas').value.trim(),
        kamar: Number(document.getElementById('iklan-kamar')?.value || 1),
        foto: fotoData,
        pemilik_email: currentUser.email
    };

    const { error } = await db.from('kost').insert([newKostDb]);
    if (error) {
        console.error('Error simpan iklan kost:', error);
        showToast('Gagal menyimpan iklan ke database: ' + error.message);
        return;
    }

    kostList.unshift({
        ...newKostDb,
        pemilikEmail: currentUser.email,
        pemilik: currentUser.nama
    });

    document.getElementById('form-iklan-kost').reset();
    if (previewImg) {
        previewImg.src = '';
        previewImg.style.display = 'none';
    }
    const ph = document.getElementById('iklan-upload-placeholder');
    if (ph) ph.style.display = 'block';

    showToast('Iklan kost berhasil diterbitkan!');
    navigate('profil');
    switchProfilTab('postingan');
}

// ==================== CHAT PEMILIK / PENGOPER ====================
async function openChatWithPemilik(targetEmail, kostNama, kostId) {
    if (!currentUser) {
        showToast('Silakan masuk untuk mengirim pesan.');
        return navigate('login');
    }

    const myEmail = String(currentUser.email || '').trim().toLowerCase();
    const lawanEmail = String(targetEmail || 'pemilik@kostspace.com').trim().toLowerCase();
    const topikClean = String(kostNama || 'KostSpace').trim().toLowerCase();

    let existingThread = chatThreads.find(t => {
        const pEmail = String(t.penggunaEmail || t.pengguna_email || '').trim().toLowerCase();
        const oEmail = String(t.pemilikEmail || t.pemilik_email || '').trim().toLowerCase();
        const tTopik = String(t.kostNama || t.kost_nama || 'KostSpace').trim().toLowerCase();
        const cocokPasangan =
            (pEmail === myEmail && oEmail === lawanEmail) ||
            (pEmail === lawanEmail && oEmail === myEmail);
        return cocokPasangan && tTopik === topikClean;
    });

    if (!existingThread) {
        const pairKey = [myEmail, lawanEmail].sort().join('__').replace(/[^a-z0-9_]/g, '_');
        const threadId = `${kostId}_${pairKey}`;
        existingThread = {
            id: threadId,
            kost_id: kostId,
            kost_nama: kostNama,
            pengguna_email: myEmail,
            pengguna_nama: currentUser.nama,
            pemilik_email: lawanEmail,
            pemilik_nama: 'Pemilik/Pengoper Kost',
            messages: []
        };
        chatThreads.push(existingThread);
        await db.from('chats').insert([existingThread]);
    }

    activeThreadId = existingThread.id;
    editingMessageIndex = null;
    openMessageMenuIndex = null;
    refreshNotifikasiRealtime(true);
    navigate('chat');
    renderChatPage();
}

// ==================== PROFIL RENDER, POSTINGAN SAYA & PENGAJUAN MASUK ====================
function setFilterPostinganSaya(kategori, btnEl) {
    filterPostinganSayaKategori = kategori;
    document.querySelectorAll('#filter-postingan-saya button').forEach(btn => {
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-outline');
    });
    if (btnEl) {
        btnEl.classList.remove('btn-outline');
        btnEl.classList.add('btn-primary');
    }
    renderPostinganSaya();
}

function renderPostinganSaya() {
    const container = document.getElementById('user-postingan-list');
    if (!container) return;

    if (!currentUser) {
        container.innerHTML = `<div class="info-card" style="grid-column:1/-1; text-align:center;">Silakan masuk untuk melihat postingan Anda.</div>`;
        return;
    }

    const myEmail = String(currentUser.email || '').trim().toLowerCase();
    const myNama = String(currentUser.nama || '').trim().toLowerCase();

    const cocokMilikSaya = (itemEmail, itemNama) => {
        const ie = String(itemEmail || '').trim().toLowerCase();
        const inama = String(itemNama || '').trim().toLowerCase();
        if (myEmail && ie && ie === myEmail) return true;
        if (myNama && inama && inama === myNama) return true;
        return false;
    };

    const iklanSaya = kostList
        .filter(k => cocokMilikSaya(k.pemilikEmail || k.pemilik_email, k.pemilik))
        .map(k => ({ ...k, _jenis: 'iklan' }));

    const operSaya = operList
        .filter(o => cocokMilikSaya(o.pengoperEmail || o.pengoper_email, o.pengoper))
        .map(o => ({ ...o, _jenis: 'oper' }));

    let gabungan = [...iklanSaya, ...operSaya];
    if (filterPostinganSayaKategori !== 'all') {
        gabungan = gabungan.filter(x => x._jenis === filterPostinganSayaKategori);
    }

    if (gabungan.length === 0) {
        container.innerHTML = `
            <div class="info-card" style="grid-column:1/-1; text-align:center; padding:32px 20px;">
                <p style="font-weight:700; color:var(--ink-navy); margin-bottom:6px;">Belum ada postingan kost atau oper kost</p>
                <p style="font-size:0.84rem; color:var(--ink-slate); margin-bottom:16px;">
                    Iklan kost atau oper kost yang Anda posting akan muncul dan bisa dikelola di sini.
                </p>
                <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline btn-sm" onclick="handlePostingOperClick()">+ Posting Oper Kost</button>
                    <button type="button" class="btn btn-primary btn-sm" onclick="handlePasangIklanClick()">+ Pasang Iklan Kost</button>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = gabungan.map(item => {
        const isOper = item._jenis === 'oper';
        const foto = item.foto || (isOper
            ? 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80'
            : 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80');
        const detailFn = isOper ? `bukaDetailOperKost(${item.id})` : `bukaDetailSewaKost(${item.id})`;

        return `
            <div class="card">
                <div class="card-img-wrapper">
                    <img src="${foto}" alt="${item.nama}" class="card-img">
                    <span class="badge" style="${isOper ? 'background:var(--accent);' : ''}">${isOper ? 'OPER KOST' : 'SEWA KOST'}</span>
                </div>
                <div class="card-body">
                    <h3 class="card-title">${item.nama}</h3>
                    <p class="card-location">${buildMapsLink(item.lokasi, false)}</p>
                    <div class="card-footer" style="margin-top:10px;">
                        <span class="price">${formatRupiah(item.harga)}</span>
                    </div>
                    <div style="display:flex; gap:8px; margin-top:12px;">
                        <button type="button" class="btn btn-outline btn-sm" style="flex:1;" onclick="${detailFn}">Detail</button>
                        <button type="button" class="btn btn-danger btn-sm" style="flex:1;" onclick="hapusPostinganSaya('${item._jenis}', ${item.id})">Hapus</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function hapusPostinganSaya(jenis, id) {
    if (!confirm('Yakin ingin menghapus postingan ini secara permanen?')) return;
    const numId = Number(id);

    if (jenis === 'iklan') {
        const { error } = await db.from('kost').delete().eq('id', numId);
        if (error) {
            showToast('Gagal menghapus iklan: ' + error.message);
            return;
        }
        kostList = kostList.filter(k => Number(k.id) !== numId);
        renderSewaKost();
        renderBeranda();
    } else {
        const { error } = await db.from('oper_kost').delete().eq('id', numId);
        if (error) {
            showToast('Gagal menghapus oper kost: ' + error.message);
            return;
        }
        operList = operList.filter(o => Number(o.id) !== numId);
        renderOperKost();
    }

    renderPostinganSaya();
    showToast('Postingan berhasil dihapus.');
}

function renderPengajuanMasukPemilik() {
    const tbody = document.getElementById('owner-pengajuan-tbody');
    if (!tbody || !currentUser) return;

    const myEmail = String(currentUser.email || '').trim().toLowerCase();
    const myNama = String(currentUser.nama || '').trim().toLowerCase();

    const milikSaya = (itemEmail, itemNama) => {
        const ie = String(itemEmail || '').trim().toLowerCase();
        const inama = String(itemNama || '').trim().toLowerCase();
        if (myEmail && ie && ie === myEmail) return true;
        if (myNama && inama && inama === myNama) return true;
        return false;
    };

    const myKostIds = new Set(
        (kostList || [])
            .filter(k => milikSaya(k.pemilikEmail || k.pemilik_email, k.pemilik))
            .map(k => Number(k.id))
    );
    const myOperIds = new Set(
        (operList || [])
            .filter(o => milikSaya(o.pengoperEmail || o.pengoper_email, o.pengoper))
            .map(o => Number(o.id))
    );

    const masukList = (pengajuanList || []).filter(p => {
        const kid = Number(p.kostId || p.kost_id);
        return myKostIds.has(kid) || myOperIds.has(kid);
    });

    if (masukList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Belum ada pengajuan sewa atau oper kost yang masuk.</td></tr>`;
        return;
    }

    tbody.innerHTML = masukList.map(p => {
        const pemohon = p.pemohonNama || p.pemohon_nama || 'Calon Penghuni';
        const genderLabel = getGenderItem(p);
        const statusNow = p.status || 'Menunggu Konfirmasi';
        const isPending = statusNow === 'Menunggu Konfirmasi';
        return `
            <tr>
                <td><strong>${p.kostNama || p.kost_nama}</strong></td>
                <td>
                    <div><strong>${pemohon}</strong></div>
                    <div style="font-size:0.78rem; font-weight:700; color:#1D4ED8;">${genderLabel}</div>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${p.telepon || '-'}</div>
                </td>
                <td>
                    <div>${p.tanggal || '-'}</div>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${p.durasi || '-'}</div>
                </td>
                <td style="max-width:220px; font-size:0.84rem;">${p.pesan || '-'}</td>
                <td>
                    ${isPending ? `
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="btn btn-primary btn-sm" onclick="ubahStatusPengajuanMasuk(${p.id}, 'Disetujui')">Setujui</button>
                            <button type="button" class="btn btn-danger btn-sm" onclick="ubahStatusPengajuanMasuk(${p.id}, 'Ditolak')">Tolak</button>
                        </div>
                    ` : `<span class="badge" style="background:${statusNow === 'Disetujui' ? '#16A34A' : '#DC2626'}; font-size:0.75rem;">${statusNow}</span>`}
                </td>
            </tr>
        `;
    }).join('');
}

async function ubahStatusPengajuanMasuk(pengajuanId, statusBaru) {
    const numId = Number(pengajuanId);
    const target = pengajuanList.find(p => Number(p.id) === numId);
    if (!target) return;

    target.status = statusBaru;
    await db.from('pengajuan').update({ status: statusBaru }).eq('id', numId);

    renderPengajuanMasukPemilik();
    refreshNotifikasiRealtime(true);
    showToast(`Pengajuan berhasil diubah menjadi "${statusBaru}".`);
}

function renderProfil() {
    if (!currentUser) return;

    const dispNama = document.getElementById('disp-nama');
    const dispEmail = document.getElementById('disp-email');
    const dispTelepon = document.getElementById('disp-telepon');
    const dispAlamat = document.getElementById('disp-alamat');
    const sideNama = document.getElementById('sidebar-user-name');
    const sideAvatar = document.getElementById('sidebar-avatar-initial');
    const fotoUser = getFotoProfilUser(currentUser);
    const inisial = (currentUser.nama || 'U').charAt(0).toUpperCase();

    if (dispNama) dispNama.textContent = currentUser.nama || '-';
    if (dispEmail) dispEmail.textContent = currentUser.email || '-';
    if (dispTelepon) dispTelepon.textContent = currentUser.telepon || '-';
    if (dispAlamat) dispAlamat.textContent = currentUser.alamat || '-';
    if (sideNama) sideNama.textContent = currentUser.nama || 'Pengguna';
    if (sideAvatar) {
        if (fotoUser) {
            sideAvatar.innerHTML = `<img src="${fotoUser}" alt="${inisial}" style="width:100%; height:100%; object-fit:cover; display:block;">`;
        } else {
            sideAvatar.textContent = inisial;
        }
    }

    const editNama = document.getElementById('edit-nama');
    const editEmail = document.getElementById('edit-email');
    const editTelepon = document.getElementById('edit-telepon');
    const editAlamat = document.getElementById('edit-alamat');
    const editPass = document.getElementById('edit-password');
    const editFotoPreview = document.getElementById('edit-foto-preview');
    const editFotoPlaceholder = document.getElementById('edit-foto-placeholder');

    if (editNama) editNama.value = currentUser.nama || '';
    if (editEmail) editEmail.value = currentUser.email || '';
    if (editTelepon) editTelepon.value = currentUser.telepon || '';
    if (editAlamat) editAlamat.value = currentUser.alamat || '';
    if (editPass) editPass.value = currentUser.password || '';

    if (editFotoPreview && editFotoPlaceholder) {
        if (fotoUser) {
            editFotoPreview.src = fotoUser;
            editFotoPreview.style.display = 'block';
            editFotoPlaceholder.style.display = 'none';
        } else {
            editFotoPreview.src = '';
            editFotoPreview.style.display = 'none';
            editFotoPlaceholder.textContent = inisial;
            editFotoPlaceholder.style.display = 'flex';
        }
    }

    renderPostinganSaya();
    renderPengajuanMasukPemilik();

    const tbody = document.getElementById('user-pengajuan-tbody');
    if (tbody) {
        const myPengajuan = pengajuanList.filter(p => (p.pemohonEmail || p.pemohon_email || '').toLowerCase() === currentUser.email.toLowerCase());
        if (myPengajuan.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Belum ada riwayat pengajuan sewa atau oper.</td></tr>`;
        } else {
            tbody.innerHTML = myPengajuan.map(p => {
                const st = p.status || 'Menunggu Konfirmasi';
                const gLabel = getGenderItem(p);
                const bisaBatal = !st.toLowerCase().includes('tolak');
                return `
                    <tr>
                        <td><strong>${p.kostNama || p.kost_nama}</strong></td>
                        <td>${gLabel}</td>
                        <td>${p.tanggal}</td>
                        <td>${p.durasi}</td>
                        <td>
                            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                <span class="badge" style="background:${st === 'Disetujui' ? '#16A34A' : (st === 'Ditolak' ? '#DC2626' : 'var(--primary)')}; font-size:0.75rem;">${st}</span>
                                ${bisaBatal ? `<button type="button" class="btn btn-danger btn-sm" onclick="batalkanPengajuanUser(${p.id}, false)">Batalkan</button>` : ''}
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }
    }

    const savedContainer = document.getElementById('saved-kost-list');
    if (savedContainer) {
        const savedIds = currentUser.savedKostIds || [];
        const savedKost = kostList.filter(k => savedIds.includes(k.id));
        if (savedKost.length === 0) {
            savedContainer.innerHTML = `<p style="color:var(--text-muted); grid-column:1/-1;">Belum ada kost yang disimpan sebagai favorit.</p>`;
        } else {
            savedContainer.innerHTML = savedKost.map(k => createSewaKostCardHTML(k)).join('');
        }
    }
}
