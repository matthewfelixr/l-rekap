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
  Link2,
  Copy,
  Check,
  Plus,
  X,
  AlertTriangle
} from 'lucide-react';
import {
  requestPersistentStorage,
  getStorageInfo,
  compressImage,
  saveAcquisition,
  getAllAcquisitions,
  deleteAcquisition
} from './db/storage';
import { extractTextFromImage } from './utils/ocr';
import { exportLivinBulkExcel, exportMerchantData } from './utils/exporter';

const DEFAULT_PRODUCTS = [
  'Tabungan Simpanan Pelajar',
  'Tabungan Now',
  'Tabungan Payroll',
];

const DEFAULT_INITIATIVES = [
  'Digital Saving',
  'Others',
];

export default function App() {
  const [view, setView] = useState('home');
  const [records, setRecords] = useState([]);
  const [storageStatus, setStorageStatus] = useState({ persisted: false, usageMB: '0' });
  const [salesName, setSalesName] = useState(() => localStorage.getItem('lrekap_sales_name') || 'Sales KC Falatehan');

  // Daftar Produk Dinamis
  const [productList, setProductList] = useState(() => {
    try {
      const saved = localStorage.getItem('lrekap_products');
      return saved ? JSON.parse(saved) : DEFAULT_PRODUCTS;
    } catch {
      return DEFAULT_PRODUCTS;
    }
  });
  const [newProductInput, setNewProductInput] = useState('');
  const [showAddProduct, setShowAddProduct] = useState(false);

  // Daftar Inisiatif Dinamis
  const [initiativeList, setInitiativeList] = useState(() => {
    try {
      const saved = localStorage.getItem('lrekap_initiatives');
      return saved ? JSON.parse(saved) : DEFAULT_INITIATIVES;
    } catch {
      return DEFAULT_INITIATIVES;
    }
  });
  const [newInitiativeInput, setNewInitiativeInput] = useState('');
  const [showAddInitiative, setShowAddInitiative] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [createdAt, setCreatedAt] = useState(null);
  const [photo1, setPhoto1] = useState(null);
  const [photo2, setPhoto2] = useState(null);

  const [nik, setNik] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [productName, setProductName] = useState('Tabungan Now');
  const [initiative, setInitiative] = useState('Digital Saving');
  const [subInitiative, setSubInitiative] = useState('Akuisisi Baru');
  const [ocrValue, setOcrValue] = useState('');

  const [linkedAccount, setLinkedAccount] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [isExporting, setIsExporting] = useState(false);

  const [copyItem, setCopyItem] = useState(null);
  const [copiedField, setCopiedField] = useState('');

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

  function handleAddProduct() {
    const trimmed = newProductInput.trim();
    if (!trimmed) return;
    if (!productList.includes(trimmed)) {
      const updated = [...productList, trimmed];
      setProductList(updated);
      localStorage.setItem('lrekap_products', JSON.stringify(updated));
    }
    setProductName(trimmed);
    setNewProductInput('');
    setShowAddProduct(false);
  }

  function handleAddInitiative() {
    const trimmed = newInitiativeInput.trim();
    if (!trimmed) return;
    if (!initiativeList.includes(trimmed)) {
      const updated = [...initiativeList, trimmed];
      setInitiativeList(updated);
      localStorage.setItem('lrekap_initiatives', JSON.stringify(updated));
    }
    setInitiative(trimmed);
    setNewInitiativeInput('');
    setShowAddInitiative(false);
  }

  function resetForm() {
    setEditingId(null);
    setCreatedAt(null);
    setPhoto1(null);
    setPhoto2(null);
    setNik('');
    setCustomerName('');
    setPhone('');
    setProductName('Tabungan Now');
    setInitiative('Digital Saving');
    setSubInitiative('Akuisisi Baru');
    setOcrValue('');
    setLinkedAccount('');
    setIsScanning(false);
    setScanProgress(0);
    setShowAddProduct(false);
    setShowAddInitiative(false);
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
    setCreatedAt(item.createdAt || Date.now());
    setPhoto1(item.photo1 || null);
    setPhoto2(item.photo2 || null);
    setNik(item.nik || '');
    setCustomerName(item.customerName || '');
    setPhone(item.phone || '');
    setProductName(item.productName || 'Tabungan Now');
    setInitiative(item.initiative || 'Digital Saving');
    setSubInitiative(item.subInitiative || 'Akuisisi Baru');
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
      const result = await extractTextFromImage(compressed, mode, setScanProgress);
      if (mode === 'rekening' && result) {
        if (result.accountNumber) setOcrValue(result.accountNumber);
        if (result.detectedProduct && productList.includes(result.detectedProduct)) {
          setProductName(result.detectedProduct);
        }
      } else if (mode === 'outlet' && result) {
        setOcrValue(result);
      }
      setIsScanning(false);
    } else {
      setPhoto2(compressed);
    }
    e.target.value = '';
  }

  // Validasi Duplikasi Real-time HANYA berdasarkan Nomor Rekening
  const duplicateByAccount =
    ocrValue.trim().length >= 10
      ? records.find(
          (r) =>
            r.type === 'livin' &&
            r.id !== editingId &&
            r.accountNumber === ocrValue.trim()
        )
      : null;

  async function handleSave(type, status, continueToMerchant = false) {
    if (type === 'livin' && status === 'ready') {
      if (!nik.trim() || nik.trim().length !== 16) {
        alert('Nomor Identitas (NIK) wajib diisi tepat 16 digit sebelum konfirmasi.');
        return;
      }
      if (!customerName.trim()) {
        alert('Nama Nasabah wajib diisi sebelum konfirmasi.');
        return;
      }
      if (!phone.trim()) {
        alert('Nomor Telepon wajib diisi sebelum konfirmasi.');
        return;
      }
      if (!ocrValue.trim()) {
        alert('Key Validation (Nomor Rekening) wajib diisi sebelum konfirmasi.');
        return;
      }
    }

    if (type === 'livin' && duplicateByAccount) {
      const proceed = confirm(
        `PERINGATAN DUPLIKASI NOMOR REKENING!\nNomor Rekening (${ocrValue.trim()}) sudah tercatat atas nama ${duplicateByAccount.customerName || 'Draf'}.\n\nTetap simpan data ini?`
      );
      if (!proceed) return;
    }

    if (type === 'merchant' && status === 'ready' && !ocrValue.trim()) {
      alert('ID outlet wajib diisi sebelum konfirmasi.');
      return;
    }

    const record = {
      id: editingId || `${type}_${Date.now()}`,
      createdAt: createdAt || Date.now(),
      type,
      status,
      photo1,
      photo2,
      nik: type === 'livin' ? nik.trim() : '',
      customerName: type === 'livin' ? customerName.trim().toUpperCase() : '',
      phone: type === 'livin' ? phone.trim() : '',
      productName: type === 'livin' ? productName : '',
      initiative: type === 'livin' ? initiative : '',
      subInitiative: type === 'livin' ? subInitiative.trim() : '',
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

  async function handleExportLivin(batchSize, withProofs) {
    setIsExporting(true);
    try {
      const exportedIds = await exportLivinBulkExcel(livinReadys, batchSize, withProofs);
      if (
        exportedIds.length > 0 &&
        confirm(`Berhasil mengunduh ${exportedIds.length} data Excel Livin'! Hapus ${exportedIds.length} data yang sudah diekspor ini dari memori HP?`)
      ) {
        for (const id of exportedIds) {
          await deleteAcquisition(id);
        }
        await refreshData();
      }
    } finally {
      setIsExporting(false);
    }
  }

  async function handleExportMerchant(withProofs) {
    setIsExporting(true);
    try {
      const exportedIds = await exportMerchantData(merchantReadys, salesName, withProofs);
      if (
        exportedIds.length > 0 &&
        confirm(`Berhasil mengunduh ${exportedIds.length} data Merchant! Bersihkan data Merchant yang sudah diekspor?`)
      ) {
        for (const id of exportedIds) {
          await deleteAcquisition(id);
        }
        await refreshData();
      }
    } finally {
      setIsExporting(false);
    }
  }

  function handleCopyText(label, text) {
    navigator.clipboard.writeText(text || '');
    setCopiedField(label);
    setTimeout(() => setCopiedField(''), 1500);
  }

  const drafts = records.filter((r) => r.status === 'draft');
  const readys = records.filter((r) => r.status === 'ready');

  const livinDrafts = drafts.filter((r) => r.type === 'livin');
  const livinReadys = readys.filter((r) => r.type === 'livin');
  const completeBatches = Math.floor(livinReadys.length / 20);
  const remainderCount = livinReadys.length % 20;

  const merchantDrafts = drafts.filter((r) => r.type === 'merchant');
  const merchantReadys = readys.filter((r) => r.type === 'merchant');

  const accCounts = {};
  const outletCounts = {};
  records.forEach((r) => {
    if (r.type === 'livin') {
      if (r.accountNumber) accCounts[r.accountNumber] = (accCounts[r.accountNumber] || 0) + 1;
    } else if (r.type === 'merchant') {
      if (r.outletId) outletCounts[r.outletId] = (outletCounts[r.outletId] || 0) + 1;
    }
  });

  function isRecordDuplicate(item) {
    if (item.type === 'livin') {
      return Boolean(item.accountNumber && accCounts[item.accountNumber] > 1);
    }
    return Boolean(item.outletId && outletCounts[item.outletId] > 1);
  }

  const totalDuplicates = records.filter(isRecordDuplicate).length;

  return (
    <div className="min-h-screen max-w-md mx-auto bg-white shadow-xl flex flex-col justify-between relative">
      {/* ==================== VIEW: HOME ==================== */}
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
                  <div className="text-sm text-slate-500">Akuisisi & Format Bulk</div>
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
              <span className="font-semibold text-slate-800">Tips Lapangan:</span>{' '}
              Jika antrean ramai, cukup foto rekening + klik <b>Simpan draf</b>, lalu lengkapi NIK & Nama nanti di tab Rekap.
            </div>
          </div>
        </div>
      )}

      {/* ==================== VIEW: FORM LIVIN (7 KOLOM BULK + FOTO + CEK DUPLIKAT REKENING) ==================== */}
      {view === 'form-livin' && (
        <div className="p-5 flex-1 pb-24 overflow-y-auto">
          <div className="flex items-center gap-3 mb-4">
            <button onClick={() => setView('home')} className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-100">
              <ArrowLeft className="w-6 h-6 text-slate-800" />
            </button>
            <h1 className="text-xl font-bold text-slate-900">Akuisisi Livin'</h1>
          </div>

          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-4">
            <Building2 className="w-4 h-4 text-blue-800" />
            <span>L' Rekap • KC Falatehan</span>
          </div>

          {/* BAGIAN FOTO BUKTI */}
          <div className="grid grid-cols-1 gap-3.5 mb-5">
            {/* SLOT 1: FOTO LAYAR REKENING */}
            <div>
              <label className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-blue-700" />
                  1. Foto Layar Detail Rekening (Auto-OCR)
                </span>
                {isScanning && (
                  <span className="text-blue-600 flex items-center gap-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> {scanProgress}%
                  </span>
                )}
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
                  <img src={photo1} alt="Bukti Rekening" className="w-full h-40 object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhoto1(null)}
                    className="absolute bottom-2 right-2 p-2 bg-white/95 rounded-lg shadow border border-slate-200 text-slate-700 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => cameraInput1Ref.current?.click()}
                    className="py-2.5 px-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Foto Rekening</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInput1Ref.current?.click()}
                    className="py-2.5 px-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ImageIcon className="w-4 h-4 text-blue-700" />
                    <span>Dari Galeri</span>
                  </button>
                </div>
              )}
            </div>

            {/* SLOT 2: FOTO DOKUMENTASI */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                <ImageIcon className="w-4 h-4 text-slate-600" />
                2. Foto Dokumentasi Nasabah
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
                  <img src={photo2} alt="Dokumentasi" className="w-full h-36 object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhoto2(null)}
                    className="absolute bottom-2 right-2 p-2 bg-white/95 rounded-lg shadow border border-slate-200 text-slate-700 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => cameraInput2Ref.current?.click()}
                    className="py-2.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Foto Nasabah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInput2Ref.current?.click()}
                    className="py-2.5 px-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ImageIcon className="w-4 h-4 text-slate-600" />
                    <span>Dari Galeri</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <hr className="border-slate-200 mb-5" />

          {/* 7 KOLOM TEMPLATE EXCEL BULK */}
          <div className="space-y-4 mb-6">
            {/* 7. Key Validation (Nomor Rekening) */}
            <div>
              <label className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1">
                <span>Key Validation (Nomor Rekening) *</span>
                <span className="text-[11px] font-normal text-slate-400">{ocrValue.length} digit</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={ocrValue}
                  onChange={(e) => setOcrValue(e.target.value.replace(/\D/g, ''))}
                  placeholder="Contoh: 12***********"
                  className={`w-full px-3.5 py-2.5 pr-9 rounded-xl border font-mono text-sm font-bold text-slate-900 focus:outline-none ${
                    duplicateByAccount
                      ? 'border-red-500 bg-red-50/60 focus:border-red-600'
                      : 'border-blue-300 bg-blue-50/30 focus:border-blue-600'
                  }`}
                />
                <Pencil className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
              {duplicateByAccount && (
                <div className="mt-1.5 p-2 rounded-lg bg-red-50 border border-red-200 flex items-start gap-1.5 text-[11px] text-red-700 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>
                    No. Rekening ini sudah tercatat atas nama{' '}
                    <b>{duplicateByAccount.customerName || '(Draf Tanpa Nama)'}</b> ({duplicateByAccount.status === 'ready' ? 'Siap Input' : 'Draf'}).
                  </span>
                </div>
              )}
            </div>

            {/* 1. Nomor Identitas (NIK) */}
            <div>
              <label className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1">
                <span>Nomor Identitas (NIK) *</span>
                <span className={`text-[11px] font-semibold ${nik.length === 16 ? 'text-emerald-600' : 'text-slate-400'}`}>
                  {nik.length}/16 digit
                </span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={nik}
                onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
                placeholder="16 digit NIK KTP"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            {/* 2. Nama Nasabah */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Nama Nasabah *
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Sesuai KTP"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold uppercase text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            {/* 3. Nomor Telepon */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Nomor Telepon *
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9+]/g, ''))}
                placeholder="Contoh: 081234567890"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            {/* 4. Nama Produk (Dropdown + Tambah Baru) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-800">Nama Produk *</label>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(!showAddProduct)}
                  className="text-[11px] font-semibold text-blue-700 flex items-center gap-0.5 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Produk
                </button>
              </div>
              <select
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {productList.map((prod) => (
                  <option key={prod} value={prod}>
                    {prod}
                  </option>
                ))}
              </select>

              {showAddProduct && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={newProductInput}
                    onChange={(e) => setNewProductInput(e.target.value)}
                    placeholder="Ketik nama produk baru..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddProduct}
                    className="px-3 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold"
                  >
                    Simpan
                  </button>
                </div>
              )}
            </div>

            {/* 5. Inisiatif (Dropdown + Tambah Baru) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-800">Inisiatif *</label>
                <button
                  type="button"
                  onClick={() => setShowAddInitiative(!showAddInitiative)}
                  className="text-[11px] font-semibold text-blue-700 flex items-center gap-0.5 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Inisiatif
                </button>
              </div>
              <select
                value={initiative}
                onChange={(e) => setInitiative(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {initiativeList.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              {showAddInitiative && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={newInitiativeInput}
                    onChange={(e) => setNewInitiativeInput(e.target.value)}
                    placeholder="Ketik nama inisiatif baru..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddInitiative}
                    className="px-3 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold"
                  >
                    Simpan
                  </button>
                </div>
              )}
            </div>

            {/* 6. Sub Initiatif */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Sub Initiatif
              </label>
              <input
                type="text"
                value={subInitiative}
                onChange={(e) => setSubInitiative(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => handleSave('livin', 'ready', false)}
              className="w-full py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-base shadow-sm transition"
            >
              Konfirmasi (Siap Input)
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
              Simpan draf dulu (lengkapi nanti)
            </button>
          </div>
        </div>
      )}

      {/* ==================== VIEW: FORM MERCHANT ==================== */}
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

      {/* ==================== VIEW: REKAP & EKSPOR BEBAS + BATCH 20 ==================== */}
      {view === 'rekap' && (
        <div className="p-5 flex-1 pb-24 overflow-y-auto">
          <h1 className="text-2xl font-bold text-slate-900 mb-4">Rekap harian</h1>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <FileText className="w-4 h-4 text-amber-600" />
              <span>{drafts.length} Draf</span>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
              <span>{readys.length} Siap Input</span>
            </div>
          </div>

          {/* BANNER PERINGATAN JIKA ADA NOMOR REKENING DUPLIKAT */}
          {totalDuplicates > 0 && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2.5 text-xs text-red-800">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <div>
                Ditemukan <b>{totalDuplicates} entri dengan Nomor Rekening sama</b>. Cek label merah <b>DUPLIKAT</b> di bawah sebelum ekspor.
              </div>
            </div>
          )}

          {/* KARTU EKSPOR EXCEL LIVIN */}
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 mb-5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-blue-700" />
                Ekspor Excel Livin'
              </span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-700 text-white">
                {livinReadys.length} Siap
              </span>
            </div>

            <p className="text-xs text-slate-600 mb-3">
              {completeBatches > 0 ? (
                <>
                  Siap <b>{completeBatches} Batch Kelipatan 20</b>
                  {remainderCount > 0 ? ` (+ ${remainderCount} data sisa).` : '.'}
                </>
              ) : livinReadys.length > 0 ? (
                <>
                  Terkumpul <b>{livinReadys.length}/20 data</b>. Tetap bisa diunduh sekarang untuk digabung di Excel komputer kantor.
                </>
              ) : (
                <>Belum ada data Livin' berstatus Siap Input.</>
              )}
            </p>

            {/* Progress Bar menuju kelipatan 20 */}
            <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden mb-3.5">
              <div
                className="h-full bg-blue-700 transition-all"
                style={{ width: `${completeBatches > 0 && remainderCount === 0 ? 100 : (remainderCount / 20) * 100}%` }}
              />
            </div>

            <div className="space-y-2">
              <button
                disabled={livinReadys.length === 0 || isExporting}
                onClick={() => handleExportLivin(livinReadys.length, false)}
                className="w-full py-2.5 px-3 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Download className="w-4 h-4" />
                <span>
                  {livinReadys.length > 0
                    ? `Unduh Excel (${livinReadys.length} Data)`
                    : 'Unduh Excel (0 Data)'}
                </span>
              </button>

              <button
                disabled={livinReadys.length === 0 || isExporting}
                onClick={() => handleExportLivin(livinReadys.length, true)}
                className="w-full py-2.5 px-3 rounded-xl bg-white border border-blue-300 hover:bg-blue-50 disabled:opacity-50 text-blue-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Download className="w-4 h-4" />
                <span>
                  {isExporting
                    ? 'Menyiapkan ZIP...'
                    : `Unduh Excel + Foto Bukti ZIP (${livinReadys.length} Data)`}
                </span>
              </button>

              {completeBatches > 0 && remainderCount > 0 && (
                <button
                  disabled={isExporting}
                  onClick={() => handleExportLivin(completeBatches * 20, false)}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-emerald-800 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Unduh Khusus Kelipatan 20 ({completeBatches * 20} Data Terlama)</span>
                </button>
              )}
            </div>
          </div>

          {/* EKSPOR MERCHANT (JIKA ADA) */}
          {merchantReadys.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 mb-5">
              <div className="flex items-center justify-between mb-2.5">
                <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-amber-600" />
                  Livin' Merchant ({merchantReadys.length} Siap)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={isExporting}
                  onClick={() => handleExportMerchant(false)}
                  className="py-2.5 px-3 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Excel
                </button>
                <button
                  disabled={isExporting}
                  onClick={() => handleExportMerchant(true)}
                  className="py-2.5 px-3 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-blue-700 flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Excel + ZIP
                </button>
              </div>
            </div>
          )}

          {/* RINCIAN DATA + DETEKSI DUPLIKAT REKENING + TOMBOL SALIN */}
          {records.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-700 mb-2.5">
                Rincian Data ({livinDrafts.length} Draf Livin' • {merchantDrafts.length} Draf Merchant)
              </h3>
              <div className="space-y-2.5">
                {records.map((item) => {
                  const isDup = isRecordDuplicate(item);
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${
                        isDup ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div
                        onClick={() => openEditDraft(item)}
                        className="cursor-pointer flex-1 min-w-0"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-sm text-slate-900 truncate">
                            {item.type === 'livin'
                              ? item.customerName || '(Draf Tanpa Nama)'
                              : item.outletId || '(Tanpa ID Outlet)'}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                              item.status === 'ready'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {item.status === 'ready' ? 'Siap Input' : 'Draf'}
                          </span>
                          {isDup && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-red-600 text-white shrink-0">
                              DUPLIKAT
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono text-slate-500 mt-0.5 truncate">
                          {item.type === 'livin'
                            ? `${item.accountNumber || 'No Rek kosong'} • ${item.productName || 'Tabungan Now'}`
                            : `Merchant${item.linkedAccountNumber ? ` • Link: ${item.linkedAccountNumber}` : ''}`}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {item.type === 'livin' && (
                          <button
                            onClick={() => setCopyItem(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-700 text-xs font-semibold flex items-center gap-1 transition"
                            title="Mode Copy-Paste per Kolom"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== MODAL: MODE COPY-PASTE PER KOLOM ==================== */}
      {copyItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-5 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-base text-slate-900">Mode Copy-Paste Satuan</h3>
                <p className="text-xs text-slate-500">Klik tombol salin di tiap kolom untuk paste ke sistem</p>
              </div>
              <button
                onClick={() => setCopyItem(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {[
                { label: 'Nomor Identitas (NIK)', value: copyItem.nik },
                { label: 'Nama Nasabah', value: copyItem.customerName },
                { label: 'Nomor Telepon', value: copyItem.phone },
                { label: 'Nama Produk', value: copyItem.productName },
                { label: 'Inisiatif', value: copyItem.initiative },
                { label: 'Sub Initiatif', value: copyItem.subInitiative },
                { label: 'Key Validation (No. Rek)', value: copyItem.accountNumber },
              ].map((field) => (
                <div
                  key={field.label}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500">{field.label}</div>
                    <div className="text-sm font-mono font-bold text-slate-900 truncate">
                      {field.value || '-'}
                    </div>
                  </div>
                  <button
                    disabled={!field.value}
                    onClick={() => handleCopyText(field.label, field.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 transition ${
                      copiedField === field.label
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-slate-300 text-slate-700 hover:border-blue-600'
                    }`}
                  >
                    {copiedField === field.label ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Salin
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={() => {
                const target = copyItem;
                setCopyItem(null);
                openEditDraft(target);
              }}
              className="w-full mt-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Edit Data / Lihat Foto Bukti
            </button>
          </div>
        </div>
      )}

      {/* ==================== VIEW: PROFILE & KELOLA PRODUK / INISIATIF ==================== */}
      {view === 'profile' && (
        <div className="p-6 flex-1 overflow-y-auto">
          <div className="flex items-center gap-3 mb-6">
            <button onClick={() => setView('home')} className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-100">
              <ArrowLeft className="w-6 h-6 text-slate-800" />
            </button>
            <h1 className="text-xl font-bold text-slate-900">Pengaturan Sales</h1>
          </div>

          <div className="mb-5">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Nama Sales (Untuk Ekspor Merchant)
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

          {/* Kelola Daftar Produk */}
          <div className="mb-5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="font-bold text-sm text-slate-900 mb-2">Daftar Nama Produk</div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {productList.map((p) => (
                <span
                  key={p}
                  className="text-xs px-2.5 py-1 rounded-full bg-white border border-slate-300 font-medium text-slate-700"
                >
                  {p}
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newProductInput}
                onChange={(e) => setNewProductInput(e.target.value)}
                placeholder="Tambah nama produk baru..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
              <button
                onClick={handleAddProduct}
                className="px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold"
              >
                Tambah
              </button>
            </div>
          </div>

          {/* Kelola Daftar Inisiatif */}
          <div className="mb-5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="font-bold text-sm text-slate-900 mb-2">Daftar Inisiatif</div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {initiativeList.map((item) => (
                <span
                  key={item}
                  className="text-xs px-2.5 py-1 rounded-full bg-white border border-slate-300 font-medium text-slate-700"
                >
                  {item}
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newInitiativeInput}
                onChange={(e) => setNewInitiativeInput(e.target.value)}
                placeholder="Tambah inisiatif baru..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
              <button
                onClick={handleAddInitiative}
                className="px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold"
              >
                Tambah
              </button>
            </div>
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

      {/* ==================== BOTTOM NAV ==================== */}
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