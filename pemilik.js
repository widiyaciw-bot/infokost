if (!currentUser || currentUser.role !== 'pemilik') {
    window.location.href = 'index.html';
}

async function navigate(viewId) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    const target = document.getElementById(`view-${viewId}`);
    if (target) target.classList.add('active');
    window.scrollTo(0, 0);

    await loadAllDataFromSupabase();
    if (viewId === 'kelola-kost') renderKelolaKost();
    if (viewId === 'kelola-pengajuan') renderKelolaPengajuan();
    if (viewId === 'chat') renderChatPage();
    if (viewId === 'profil') renderProfil();
}

function renderKelolaKost() {
    const container = document.getElementById('pemilik-kost-list');
    if (!container) return;

    const myKosts = kostList.filter(k => k.pemilikEmail === currentUser.email || k.pemilik_email === currentUser.email);

    if (myKosts.length === 0) {
        container.innerHTML = `<p style="color:var(--text-muted);">Belum ada data kost. Klik <strong>+ Tambah Kost</strong> untuk menambahkan.</p>`;
        return;
    }

    container.innerHTML = myKosts.map(k => {
        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(k.lokasi || '')}`;
        return `
            <div class="kost-card">
                <div class="card-img-wrap">
                    <span class="status-badge">${k.kamar} Tersedia</span>
                    <img src="${k.foto || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80'}" alt="${k.nama}">
                </div>
                <div class="card-body">
                    <div>
                        <h3 class="card-title">${k.nama}</h3>
                        <p class="card-loc">
                            <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" title="Buka lokasi di Google Maps" 
                               style="color: inherit; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;"
                               onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">
                                &#128205; ${k.lokasi} <span style="font-size: 0.78rem; color: var(--primary, #ff477e); font-weight: 600;">(Maps &#8599;)</span>
                            </a>
                        </p>
                        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:12px;">
                            Total: ${k.kamar} Kamar &bull; ${formatRupiah(k.harga)}
                        </p>
                    </div>
                    <div class="form-actions" style="margin-top:0;">
                        <button class="btn btn-outline btn-sm full-width" onclick="openModalEditKost(${k.id})">Edit</button>
                        <button class="btn btn-danger btn-sm full-width" onclick="deleteKost(${k.id})">Hapus</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function openModalTambahKost() {
    document.getElementById('modal-kost-title').textContent = "Tambah Data Kost";
    document.getElementById('form-kelola-kost').reset();
    document.getElementById('kost-id').value = "";
    tempUploadedBase64.kost = null;
    document.getElementById('kost-preview-img').style.display = 'none';
    document.getElementById('kost-upload-placeholder').style.display = 'flex';
    document.getElementById('modal-kost').classList.add('active');
}

function openModalEditKost(id) {
    const kost = kostList.find(k => k.id === id);
    if (!kost) return;

    document.getElementById('modal-kost-title').textContent = "Edit Data Kost";
    document.getElementById('kost-id').value = kost.id;
    document.getElementById('kost-nama').value = kost.nama;
    document.getElementById('kost-alamat').value = kost.lokasi;
    document.getElementById('kost-harga').value = kost.harga;
    document.getElementById('kost-kamar').value = kost.kamar;

    let fasTeks = '';
    if (Array.isArray(kost.fasilitas)) {
        fasTeks = kost.fasilitas.join(', ');
    } else if (typeof kost.fasilitas === 'string') {
        try {
            const parsed = JSON.parse(kost.fasilitas);
            fasTeks = Array.isArray(parsed) ? parsed.join(', ') : kost.fasilitas;
        } catch (e) {
            fasTeks = kost.fasilitas;
        }
    }
    document.getElementById('kost-fasilitas').value = fasTeks;

    tempUploadedBase64.kost = kost.foto;
    const previewImg = document.getElementById('kost-preview-img');
    previewImg.src = kost.foto;
    previewImg.style.display = 'block';
    document.getElementById('kost-upload-placeholder').style.display = 'none';
    document.getElementById('modal-kost').classList.add('active');
}

function closeModalKost() {
    document.getElementById('modal-kost').classList.remove('active');
}

async function saveKostData(e) {
    e.preventDefault();
    const id = document.getElementById('kost-id').value;
    const fasilitasTeks = document.getElementById('kost-fasilitas').value
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .join(', ');
    const defaultImg = "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80";

    const kostIdNum = id ? Number(id) : Date.now();
    const dbPayload = {
        id: kostIdNum,
        nama: document.getElementById('kost-nama').value.trim(),
        lokasi: document.getElementById('kost-alamat').value.trim(),
        harga: Number(document.getElementById('kost-harga').value),
        kamar: Number(document.getElementById('kost-kamar').value),
        fasilitas: fasilitasTeks,
        foto: tempUploadedBase64.kost || defaultImg,
        pemilik_email: currentUser.email
    };

    const { error } = await db.from('kost').upsert([dbPayload]);
    if (error) {
        alert('Gagal menyimpan data kost: ' + error.message);
        return;
    }

    const localObj = { ...dbPayload, pemilikEmail: currentUser.email };
    if (id) {
        const idx = kostList.findIndex(k => k.id === kostIdNum);
        if (idx !== -1) kostList[idx] = localObj;
        showToast('Data kost diperbarui!');
    } else {
        kostList.unshift(localObj);
        showToast('Kost baru ditambahkan!');
    }

    tempUploadedBase64.kost = null;
    closeModalKost();
    renderKelolaKost();
}

async function deleteKost(id) {
    if (!confirm('Yakin ingin menghapus data kost ini?')) return;
    await db.from('kost').delete().eq('id', id);
    kostList = kostList.filter(k => k.id !== id);
    renderKelolaKost();
    showToast('Data kost dihapus.');
}

function renderKelolaPengajuan() {
    const tbody = document.getElementById('pemilik-pengajuan-tbody');
    if (!tbody) return;

    const myKostIds = kostList
        .filter(k => k.pemilikEmail === currentUser.email || k.pemilik_email === currentUser.email)
        .map(k => k.id);
    const myPengajuan = pengajuanList.filter(p => myKostIds.includes(p.kostId || p.kost_id));

    tbody.innerHTML = myPengajuan.length
        ? myPengajuan.map(p => {
            const statusLower = (p.status || '').toLowerCase();
            const isPending = statusLower.includes('menunggu');
            return `
                <tr>
                    <td><strong>${p.pemohonNama || p.pemohon_nama}</strong></td>
                    <td>${p.kostNama || p.kost_nama}</td>
                    <td>${p.tanggal}</td>
                    <td>${p.durasi}<br><small style="color:var(--text-muted)">${p.telepon}</small></td>
                    <td><span class="badge-status status-${statusLower.split(' ')[0]}">${p.status}</span></td>
                    <td>
                        ${isPending ? `
                            <button class="btn btn-success btn-sm" onclick="updateStatusPengajuan(${p.id}, 'Diterima')">Terima</button>
                            <button class="btn btn-danger btn-sm" onclick="updateStatusPengajuan(${p.id}, 'Ditolak')">Tolak</button>
                        ` : '<small style="color:var(--text-muted)">Selesai</small>'}
                    </td>
                </tr>
            `;
        }).join('')
        : `<tr><td colspan="6">Belum ada pengajuan sewa masuk.</td></tr>`;
}

async function updateStatusPengajuan(id, newStatus) {
    const { error } = await db.from('pengajuan').update({ status: newStatus }).eq('id', id);
    if (error) {
        alert('Gagal memperbarui status: ' + error.message);
        return;
    }

    const idx = pengajuanList.findIndex(p => p.id === id);
    if (idx !== -1) {
        pengajuanList[idx].status = newStatus;
        renderKelolaPengajuan();
        showToast(`Pengajuan telah ${newStatus.toLowerCase()}.`);
    }
}

function renderProfil() {
    document.getElementById('disp-nama').textContent = currentUser.nama;
    document.getElementById('disp-email').textContent = currentUser.email;
    document.getElementById('disp-telepon').textContent = currentUser.telepon || '-';
    document.getElementById('disp-alamat').textContent = currentUser.alamat || '-';

    document.getElementById('edit-nama').value = currentUser.nama;
    document.getElementById('edit-email').value = currentUser.email;
    document.getElementById('edit-telepon').value = currentUser.telepon || '';
    document.getElementById('edit-alamat').value = currentUser.alamat || '';
    document.getElementById('edit-password').value = currentUser.password;
}

document.addEventListener('DOMContentLoaded', async () => {
    await loadAllDataFromSupabase();
    renderKelolaKost();
});
