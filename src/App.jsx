import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  Smartphone,
  Store,
  ChevronRight,
  ArrowLeft,
  Building2,
  CreditCard,
  Image as ImageIcon,
  Camera,
  QrCode,
  Trash2,
  Pencil,
  FileText,
  CheckCircle2,
  Download,
  PlusSquare,
  BarChart2,
  ShieldCheck,
  Loader2,
  Link2
} from 'lucide-react';
import {
  requestPersistentStorage,
  getStorageInfo,
  compressImage,
  saveAcquisition,
  getAllAcquisitions,
  deleteAcquisition,
  clearExportedRecords
} from './db/storage';
import { extractTextFromImage } from './utils/ocr';
import { exportExcelOnly, exportExcelWithProofs } from './utils/exporter';

export default function App() {
  const [view, setView] = useState('home');
  const [records, setRecords] = useState([]);
  const [storageStatus, setStorageStatus] = useState({ persisted: false, usageMB: '0' });
  const [salesName, setSalesName] = useState(() => localStorage.getItem('lrekap_sales_name') || 'Sales KC Falatehan');

  const [editingId, setEditingId] = useState(null);
  const [photo1, setPhoto1] = useState(null);
  const [photo2, setPhoto2] = useState(null);
  const [ocrValue, setOcrValue] = useState('');
  const [linkedAccount, setLinkedAccount] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [isExporting, setIsExporting] = useState(false);

  // Refs terpisah untuk Kamera (capture="environment") dan Galeri/Storage HP
  const cameraInput1Ref = useRef(null);
  const galleryInput1Ref = useRef(null);
  const cameraInput2Ref = useRef(null);
  const galleryInput2Ref = useRef(null);

  useEffect(() => {
    async function bootstrap() {
      await requestPersistentStorage();
      await refreshData();
    }
    bootstrap();
  }, []);

  useEffect(() => {
    const hasPending = records.length > 0;
    const handleBeforeUnload = (e) => {
      if (hasPending) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [records]);

  async function refreshData() {
    const all = await getAllAcquisitions();
    setRecords(all);
    const info = await getStorageInfo();
    setStorageStatus(info);
  }

  function resetForm() {
    setEditingId(null);
    setPhoto1(null);
    setPhoto2(null);
    setOcrValue('');
    setLinkedAccount('');
    setIsScanning(false);
    setScanProgress(0);
  }

  function openNewForm(type, prefillLinkedAccount = '') {
    resetForm();
    if (prefillLinkedAccount) {
      setLinkedAccount(prefillLinkedAccount);
    }
    setView(type === 'livin' ? 'form-livin' : 'form-merchant');
  }

  function openEditDraft(item) {
    setEditingId(item.id);
    setPhoto1(item.photo1 || null);
    setPhoto2(item.photo2 || null);
    setOcrValue(item.type === 'livin' ? item.accountNumber : item.outletId);
    setLinkedAccount(item.linkedAccountNumber || '');
    setView(item.type === 'livin' ? 'form-livin' : 'form-merchant');
  }

  async function handlePhotoUpload(e, slot, mode) {
    const file = e.target.files?.[0];
    if (!file) return;

    const compressed = await compressImage(file);
    if (slot === 1) {
      setPhoto1(compressed);
      setIsScanning(true);
      setScanProgress(0);
      const detected = await extractTextFromImage(compressed, mode, setScanProgress);
      if (detected) {
        setOcrValue(detected);
      }
      setIsScanning(false);
    } else {
      setPhoto2(compressed);
    }
    e.target.value = '';
  }

  async function handleSave(type, status, continueToMerchant = false) {
    if (status === 'ready' && !ocrValue.trim()) {
      alert(type === 'livin' ? 'Nomor rekening wajib diisi sebelum konfirmasi.' : 'ID outlet wajib diisi sebelum konfirmasi.');
      return;
    }

    const record = {
      id: editingId || `${type}_${Date.now()}`,
      type,
      status,
      photo1,
      photo2,
      accountNumber: type === 'livin' ? ocrValue.trim() : '',
      outletId: type === 'merchant' ? ocrValue.trim().toUpperCase() : '',
      linkedAccountNumber: type === 'merchant' ? linkedAccount : '',
    };

    await saveAcquisition(record);
    await refreshData();

    if (continueToMerchant && type === 'livin') {
      openNewForm('merchant', ocrValue.trim());
    } else {
      resetForm();
      setView('rekap');
    }
  }

  async function handleDelete(id) {
    if (confirm('Hapus data ini dari penyimpanan HP?')) {
      await deleteAcquisition(id);
      await refreshData();
    }
  }

  async function handleExport(withProofs) {
    setIsExporting(true);
    try {
      const success = withProofs
        ? await exportExcelWithProofs(records, salesName)
        : exportExcelOnly(records, salesName);

      if (success && confirm('File berhasil diunduh! Bersihkan daftar "Siap Input" yang sudah diekspor dari memori HP?')) {
        await clearExportedRecords();
        await refreshData();
      }
    } finally {
      setIsExporting(false);
    }
  }

  const drafts = records.filter((r) => r.status === 'draft');
  const readys = records.filter((r) => r.status === 'ready');
  const livinReadyCount = readys.filter((r) => r.type === 'livin').length;
  const merchantDraftCount = drafts.filter((r) => r.type === 'merchant').length;
  const merchantReadyCount = readys.filter((r) => r.type === 'merchant').length;

  return (
    <div className="min-h-screen max-w-md mx-auto bg-white shadow-xl flex flex-col justify-between relative">
      {view === 'home' && (
        <div className="p-6 flex-1">
          <div className="flex items-start justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                L' Rekap
              </h1>
              <p className="text-sm text-slate-500">KC Falatehan</p>
            </div>
            <button
              onClick={() => setView('profile')}
              className="p-2 rounded-full hover:bg-slate-100 text-slate-700 relative"
              title="Pengaturan & Status Memori"
            >
              <User className="w-6 h-6" />
              {storageStatus.persisted && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white" />
              )}
            </button>
          </div>

          <h2 className="text-2xl font-bold text-slate-900 mb-5">Akuisisi baru</h2>

          <div className="space-y-4">
            <button
              onClick={() => openNewForm('livin')}
              className="w-full text-left p-4 rounded-2xl border border-slate-200 bg-white hover:border-blue-600 hover:shadow-md transition flex items-center justify-between group"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-bold text-lg text-slate-900">Livin</div>
                  <div className="text-sm text-slate-500">Akuisisi pengguna Livin'</div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600" />
            </button>

            <button
              onClick={() => openNewForm('merchant')}
              className="w-full text-left p-4 rounded-2xl border border-slate-200 bg-white hover:border-blue-600 hover:shadow-md transition flex items-center justify-between group"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Store className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-bold text-lg text-slate-900">Livin Merchant</div>
                  <div className="text-sm text-slate-500">
                    Pendaftaran merchant untuk pembayaran digital
                  </div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600" />
            </button>
          </div>

          <div className="mt-8 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="text-xs text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-800">Penyimpanan Permanen Aktif.</span>{' '}
              Draf & foto tersimpan aman di memori HP meskipun aplikasi ditutup.
            </div>
          </div>
        </div>
      )}

      {view === 'form-livin' && (
        <div className="p-5 flex-1 pb-24 overflow-y-auto">
          <div className="flex items-center gap-3 mb-5">
            <button onClick={() => setView('home')} className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-100">
              <ArrowLeft className="w-6 h-6 text-slate-800" />
            </button>
            <h1 className="text-xl font-bold text-slate-900">Bukti Livin'</h1>
          </div>

          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-4">
            <Building2 className="w-4 h-4 text-blue-800" />
            <span>L' Rekap • KC Falatehan</span>
          </div>

          {/* SLOT 1: NOMOR REKENING */}
          <div className="mb-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-2">
              <CreditCard className="w-4 h-4 text-slate-600" />
              <span>Nomor rekening</span>
            </label>
            <input
              ref={cameraInput1Ref}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handlePhotoUpload(e, 1, 'rekening')}
              className="hidden"
            />
            <input
              ref={galleryInput1Ref}
              type="file"
              accept="image/*"
              onChange={(e) => handlePhotoUpload(e, 1, 'rekening')}
              className="hidden"
            />
            {photo1 ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img src={photo1} alt="Bukti Rekening" className="w-full h-44 object-cover" />
                <button
                  type="button"
                  onClick={() => setPhoto1(null)}
                  className="absolute bottom-2.5 right-2.5 p-2 bg-white/95 rounded-lg shadow border border-slate-200 text-slate-700 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="w-full p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-700">Layar Detail Rekening</div>
                  <div className="text-xs text-slate-400">Otomatis membaca nomor rekening</div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => cameraInput1Ref.current?.click()}
                    className="py-2.5 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInput1Ref.current?.click()}
                    className="py-2.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <ImageIcon className="w-4 h-4 text-blue-700" />
                    <span>Dari Galeri</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* SLOT 2: DOKUMENTASI NASABAH */}
          <div className="mb-5">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-2">
              <ImageIcon className="w-4 h-4 text-slate-600" />
              <span>Dokumentasi</span>
            </label>
            <input
              ref={cameraInput2Ref}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handlePhotoUpload(e, 2, 'rekening')}
              className="hidden"
            />
            <input
              ref={galleryInput2Ref}
              type="file"
              accept="image/*"
              onChange={(e) => handlePhotoUpload(e, 2, 'rekening')}
              className="hidden"
            />
            {photo2 ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img src={photo2} alt="Dokumentasi" className="w-full h-44 object-cover" />
                <button
                  type="button"
                  onClick={() => setPhoto2(null)}
                  className="absolute bottom-2.5 right-2.5 p-2 bg-white/95 rounded-lg shadow border border-slate-200 text-slate-700 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="w-full p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center gap-3">
                <div className="text-sm font-semibold text-slate-700">Foto Dokumentasi Nasabah</div>
                <div className="grid grid-cols-2 gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => cameraInput2Ref.current?.click()}
                    className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInput2Ref.current?.click()}
                    className="py-2.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <ImageIcon className="w-4 h-4 text-slate-600" />
                    <span>Dari Galeri</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-semibold text-slate-800">
                Hasil baca nomor rekening
              </label>
              {isScanning && (
                <span className="text-xs text-blue-600 flex items-center gap-1 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Membaca {scanProgress}%
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={ocrValue}
                onChange={(e) => setOcrValue(e.target.value)}
                placeholder="Contoh: 0001234567"
                className="w-full px-4 py-3 pr-10 rounded-xl border border-slate-300 font-mono text-base font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
              />
              <Pencil className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => handleSave('livin', 'ready', false)}
              className="w-full py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-base shadow-sm transition"
            >
              Konfirmasi
            </button>
            <button
              onClick={() => handleSave('livin', 'ready', true)}
              className="w-full py-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold text-sm flex items-center justify-center gap-2 transition"
            >
              <Link2 className="w-4 h-4" />
              Konfirmasi & Lanjut Livin' Merchant
            </button>
            <button
              onClick={() => handleSave('livin', 'draft', false)}
              className="w-full py-2.5 text-blue-700 font-semibold text-sm hover:bg-blue-50 rounded-xl transition"
            >
              Simpan draf
            </button>
          </div>
        </div>
      )}

      {view === 'form-merchant' && (
        <div className="p-5 flex-1 pb-24 overflow-y-auto">
          <div className="flex items-center gap-3 mb-4">
            <button onClick={() => setView('home')} className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-100">
              <ArrowLeft className="w-6 h-6 text-slate-800" />
            </button>
            <h1 className="text-xl font-bold text-slate-900">Bukti Livin Merchant</h1>
          </div>

          {linkedAccount && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between text-xs">
              <span className="text-blue-800 font-medium flex items-center gap-1.5">
                <Link2 className="w-4 h-4" /> Bundling Rek: <b>{linkedAccount}</b>
              </span>
              <button onClick={() => setLinkedAccount('')} className="text-blue-600 underline">
                Lepas
              </button>
            </div>
          )}

          {/* SLOT 1: ID OUTLET */}
          <div className="mb-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-2">
              <Store className="w-4 h-4 text-slate-600" />
              <span>ID outlet</span>
            </label>
            <input
              ref={cameraInput1Ref}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handlePhotoUpload(e, 1, 'outlet')}
              className="hidden"
            />
            <input
              ref={galleryInput1Ref}
              type="file"
              accept="image/*"
              onChange={(e) => handlePhotoUpload(e, 1, 'outlet')}
              className="hidden"
            />
            {photo1 ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img src={photo1} alt="ID Outlet" className="w-full h-40 object-cover" />
                <button
                  type="button"
                  onClick={() => setPhoto1(null)}
                  className="absolute bottom-2.5 right-2.5 p-2 bg-white/95 rounded-lg shadow border border-slate-200 text-slate-700 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="w-full p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-700">Foto Plang / ID Outlet</div>
                  <div className="text-xs text-slate-400">Otomatis membaca kode ID outlet</div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => cameraInput1Ref.current?.click()}
                    className="py-2.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInput1Ref.current?.click()}
                    className="py-2.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <ImageIcon className="w-4 h-4 text-amber-600" />
                    <span>Dari Galeri</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* SLOT 2: QRIS */}
          <div className="mb-5">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-2">
              <QrCode className="w-4 h-4 text-slate-600" />
              <span>QRIS</span>
            </label>
            <input
              ref={cameraInput2Ref}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handlePhotoUpload(e, 2, 'outlet')}
              className="hidden"
            />
            <input
              ref={galleryInput2Ref}
              type="file"
              accept="image/*"
              onChange={(e) => handlePhotoUpload(e, 2, 'outlet')}
              className="hidden"
            />
            {photo2 ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img src={photo2} alt="QRIS" className="w-full h-44 object-cover" />
                <button
                  type="button"
                  onClick={() => setPhoto2(null)}
                  className="absolute bottom-2.5 right-2.5 p-2 bg-white/95 rounded-lg shadow border border-slate-200 text-slate-700 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="w-full p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-center gap-3">
                <div className="text-sm font-semibold text-slate-700">Foto Barcode / Standee QRIS</div>
                <div className="grid grid-cols-2 gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={() => cameraInput2Ref.current?.click()}
                    className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInput2Ref.current?.click()}
                    className="py-2.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <ImageIcon className="w-4 h-4 text-slate-600" />
                    <span>Dari Galeri</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-semibold text-slate-800">
                Hasil baca ID outlet
              </label>
              {isScanning && (
                <span className="text-xs text-blue-600 flex items-center gap-1 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Membaca {scanProgress}%
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                value={ocrValue}
                onChange={(e) => setOcrValue(e.target.value)}
                placeholder="Contoh: OUT-SIM-204"
                className="w-full px-4 py-3 pr-10 rounded-xl border border-slate-300 font-mono text-base font-semibold uppercase text-slate-900 focus:outline-none focus:border-blue-600"
              />
              <Pencil className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => handleSave('merchant', 'ready', false)}
              className="w-full py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-base shadow-sm transition"
            >
              Konfirmasi
            </button>
            <button
              onClick={() => handleSave('merchant', 'draft', false)}
              className="w-full py-2.5 text-blue-700 font-semibold text-sm hover:bg-blue-50 rounded-xl transition"
            >
              Simpan draf
            </button>
          </div>
        </div>
      )}

      {view === 'rekap' && (
        <div className="p-6 flex-1 pb-24 overflow-y-auto">
          <h1 className="text-2xl font-bold text-slate-900 mb-5">Rekap harian</h1>

          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <FileText className="w-4 h-4 text-amber-600" />
              <span>{drafts.length} Draf</span>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
              <span>{readys.length} Siap Input</span>
            </div>
          </div>

          <div className="space-y-3 mb-6">
            <div className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">Livin</div>
                  <div className="text-xs text-slate-500">
                    {livinReadyCount} Siap Input
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">Livin Merchant</div>
                  <div className="text-xs text-slate-500">
                    {merchantDraftCount} Draf • {merchantReadyCount} Siap Input
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 mb-6">
            <h3 className="font-bold text-slate-900 mb-3">Ekspor data</h3>
            <div className="space-y-2.5">
              <button
                disabled={readys.length === 0 || isExporting}
                onClick={() => handleExport(false)}
                className="w-full py-3 px-4 rounded-xl bg-white border border-slate-300 hover:border-blue-600 disabled:opacity-50 font-semibold text-sm text-slate-800 flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4 text-slate-600" />
                Unduh Excel
              </button>
              <button
                disabled={readys.length === 0 || isExporting}
                onClick={() => handleExport(true)}
                className="w-full py-3 px-4 rounded-xl bg-white border border-slate-300 hover:border-blue-600 disabled:opacity-50 font-semibold text-sm text-slate-800 flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4 text-blue-700" />
                {isExporting ? 'Menyiapkan ZIP...' : 'Excel + bukti'}
              </button>
            </div>
          </div>

          {records.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-700 mb-3">Rincian Data di HP</h3>
              <div className="space-y-2.5">
                {records.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between bg-white"
                  >
                    <div
                      onClick={() => openEditDraft(item)}
                      className="cursor-pointer flex-1"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-slate-900">
                          {item.type === 'livin' ? item.accountNumber || '(Tanpa No Rek)' : item.outletId || '(Tanpa ID)'}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                            item.status === 'ready'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.status === 'ready' ? 'Siap Input' : 'Draf'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.type === 'livin' ? "Livin'" : "Livin' Merchant"}
                        {item.linkedAccountNumber ? ` • Link: ${item.linkedAccountNumber}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-2 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {view === 'profile' && (
        <div className="p-6 flex-1">
          <div className="flex items-center gap-3 mb-6">
            <button onClick={() => setView('home')} className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-100">
              <ArrowLeft className="w-6 h-6 text-slate-800" />
            </button>
            <h1 className="text-xl font-bold text-slate-900">Pengaturan Sales</h1>
          </div>

          <div className="mb-5">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Nama Sales (Untuk Kolom Excel)
            </label>
            <input
              type="text"
              value={salesName}
              onChange={(e) => {
                setSalesName(e.target.value);
                localStorage.setItem('lrekap_sales_name', e.target.value);
              }}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-medium"
            />
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
            <div className="font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Status Penyimpanan Lokal
            </div>
            <p className="text-slate-600 text-xs leading-relaxed">
              Mode Kunci Permanen:{' '}
              <b className={storageStatus.persisted ? 'text-emerald-700' : 'text-amber-700'}>
                {storageStatus.persisted ? 'TERKUNCI (Aman dari Auto-Clear)' : 'Standar'}
              </b>
            </p>
            <p className="text-slate-600 text-xs">
              Kapasitas Terpakai: <b>{storageStatus.usageMB} MB</b> ({records.length} data tersimpan)
            </p>
          </div>
        </div>
      )}

      {(view === 'home' || view === 'rekap') && (
        <div className="sticky bottom-0 bg-white border-t border-slate-200 grid grid-cols-2 py-2.5">
          <button
            onClick={() => setView('home')}
            className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
              view === 'home' ? 'text-blue-700' : 'text-slate-400'
            }`}
          >
            <PlusSquare className="w-5 h-5" />
            <span>Akuisisi</span>
            {view === 'home' && <span className="w-10 h-1 bg-blue-700 rounded-full mt-0.5" />}
          </button>

          <button
            onClick={() => setView('rekap')}
            className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold relative ${
              view === 'rekap' ? 'text-blue-700' : 'text-slate-400'
            }`}
          >
            <BarChart2 className="w-5 h-5" />
            <span>Rekap</span>
            {records.length > 0 && (
              <span className="absolute top-0 right-1/3 bg-blue-700 text-white text-[10px] px-1.5 rounded-full">
                {records.length}
              </span>
            )}
            {view === 'rekap' && <span className="w-10 h-1 bg-blue-700 rounded-full mt-0.5" />}
          </button>
        </div>
      )}
    </div>
  );
}