import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  Smartphone,
  Store,
  ChevronRight,
  ChevronDown,
  ChevronUp,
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
  Copy,
  Check,
  Plus,
  X,
  AlertTriangle,
  Sparkles
} from 'lucide-react';
import {
  requestPersistentStorage,
  getStorageInfo,
  compressImage,
  saveAcquisition,
  getAllAcquisitions,
  deleteAcquisition,
  deleteExportedBatch
} from './db/storage';
import { extractTextFromImage, isValidIndonesianNIKStructure, cropKtpCardImage } from './utils/ocr';
import { exportLivinBulkExcel, exportMerchantData } from './utils/exporter';
import { scanMerchantProfile, merchantScreenPreview } from './utils/merchantOCR';
import { filterRecap, recapDay, recapDateLabel, recapTime, maskRecap } from './utils/recapView.js';

const DEFAULT_PRODUCTS = [
  'Tabungan Simpanan Pelajar',
  'Tabungan Now',
  'Tabungan Payroll',
];

const DEFAULT_INITIATIVES = [
  'Digital Saving',
  'Others',
];

const LIVIN_ID_TYPES = ['KTP', 'Paspor'];
const MERCHANT_ID_TYPES = ['NPWP', 'NIB', 'KTP'];

// Ekstrak Jenis Kelamin & Tanggal Lahir otomatis dari 16 digit NIK KTP Indonesia
function parseIndonesianNIK(nikStr) {
  if (!isValidIndonesianNIKStructure(nikStr)) return null;
  let day = parseInt(nikStr.slice(6, 8), 10);
  const month = parseInt(nikStr.slice(8, 10), 10);
  const year2 = parseInt(nikStr.slice(10, 12), 10);

  let gender = 'Laki-laki';
  if (day > 40) {
    gender = 'Perempuan';
    day -= 40;
  }

  const currentYear2 = new Date().getFullYear() % 100;
  const fullYear = year2 <= currentYear2 ? 2000 + year2 : 1900 + year2;

  const yyyy = String(fullYear);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const date = new Date(Date.UTC(fullYear, month - 1, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1 || date > new Date()) return null;

  return {
    gender,
    birthDate: `${yyyy}-${mm}-${dd}`,
  };
}

function nikMatchesKtpFields(value, date, sex) {
  if (!isValidIndonesianNIKStructure(value)) return false;
  const rawDay = Number(value.slice(6, 8));
  const female = rawDay > 40;
  if (sex && sex !== (female ? 'Perempuan' : 'Laki-laki')) return false;
  if (date) {
    const [y, m, d] = date.split('-');
    if (Number(d) !== (female ? rawDay - 40 : rawDay) || m !== value.slice(8, 10) || y.slice(-2) !== value.slice(10, 12)) return false;
  }
  return true;
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function App() {
  const [view, setView] = useState('home');
  const [recapFilters,setRecapFilters]=useState({tab:'all',query:'',status:'all',product:'all',date:'all',from:'',to:'',sort:'new'});
  const [recapLimit,setRecapLimit]=useState(20);
  function changeRecapFilter(key,value){
    setRecapFilters(prev=>({...prev,[key]:value,...(key==='tab'?{product:'all'}:{})}));
    setRecapLimit(20);
  }
  function resetRecapFilters(){
    setRecapFilters({tab:'all',query:'',status:'all',product:'all',date:'all',from:'',to:'',sort:'new'});
    setRecapLimit(20);
  }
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

  // State Form Utama
  const [editingId, setEditingId] = useState(null);
  const [createdAt, setCreatedAt] = useState(null);
  const [photo1, setPhoto1] = useState(null);
  const [photo2, setPhoto2] = useState(null);
  const [photoKtp, setPhotoKtp] = useState(null);

  const [idType, setIdType] = useState('KTP');
  const [nik, setNik] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');

  // Kolom Khusus Bulk Livin
  const [productName, setProductName] = useState('Tabungan Now');
  const [initiative, setInitiative] = useState('Digital Saving');
  const [subInitiative, setSubInitiative] = useState('Akuisisi Baru');
  const [ocrValue, setOcrValue] = useState('');

  // Kolom Tambahan Opsional (Input Satuan Livin & Merchant)
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [nikAutoFilled, setNikAutoFilled] = useState(false);
  const [gender, setGender] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [occupation, setOccupation] = useState('');

  const [linkedAccount, setLinkedAccount] = useState(''); // Legacy bundling records only; never populate from settlement OCR.
  const [settlementAccountNumber, setSettlementAccountNumber] = useState('');
  const [merchantProfile, setMerchantProfile] = useState({});
  const setMerchantField = (key, value) => setMerchantProfile(prev => ({...prev,[key]:value}));
  const [merchantScan, setMerchantScan] = useState(null);
  const merchantScanToken = useRef(0);
  const merchantBusy = useRef(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isScanningKtp, setIsScanningKtp] = useState(false);
  const [ktpProgress, setKtpProgress] = useState({percent:0,stage:'Mempersiapkan foto'});
  const [ktpElapsed, setKtpElapsed] = useState(0);
  useEffect(() => {
    if (!isScanningKtp) return;
    const started=performance.now();
    const timer=setInterval(()=>setKtpElapsed(Math.floor((performance.now()-started)/1000)),1000);
    return ()=>clearInterval(timer);
  },[isScanningKtp]);
  const [ktpScanStatus, setKtpScanStatus] = useState(null);
  const [ktpSuggestions,setKtpSuggestions]=useState({});
  const [scanProgress, setScanProgress] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportedBatches,setExportedBatches]=useState({livin:[],merchant:[]});
  const [bulkDeleting,setBulkDeleting]=useState(false);
  const [merchantPreview,setMerchantPreview]=useState(null);
  const [showOriginalPreview,setShowOriginalPreview]=useState(false);
  useEffect(()=>{
    let active=true;
    setMerchantPreview(null);setShowOriginalPreview(false);
    if(view==='form-merchant'&&photo1)merchantScreenPreview(photo1).then(v=>{if(active)setMerchantPreview(v);}).catch(()=>{});
    return ()=>{active=false;};
  },[view,photo1]);

  const [copyItem, setCopyItem] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  const ktpScanToken = useRef(0);
  const ktpScanBusy = useRef(false);
  const cameraInput1Ref = useRef(null);
  const galleryInput1Ref = useRef(null);
  const cameraInput2Ref = useRef(null);
  const galleryInput2Ref = useRef(null);
  const cameraInputKtpRef = useRef(null);
  const galleryInputKtpRef = useRef(null);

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

  // Keep uncertain OCR candidates local and editable; never auto-commit a guess.
  function fieldStatus(value,required=false){
    const filled=Boolean(String(value||'').trim());
    return <span className={'ml-2 text-[10px] font-medium '+(filled?'text-emerald-700':required?'text-red-600':'text-slate-500')}>{filled?'✓ Terisi':required?'Belum diisi':'Kosong'}</span>;
  }

  // Merchant presentation only: reflect existing save rules without adding restrictions.
  function merchantFieldState(value,required=false,invalid=false){
    if(invalid)return 'invalid';
    if(!String(value??'').trim())return required?'required':'empty';
    return 'filled';
  }

  function merchantInputStyle(value,required=false,invalid=false){
    const state=merchantFieldState(value,required,invalid);
    return 'w-full rounded-xl border px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:opacity-60 '+({
      invalid:'border-red-400 bg-red-50/70',
      required:'border-red-400 bg-red-50/70',
      empty:'border-amber-400 bg-amber-50/60',
      filled:'border-emerald-400 bg-emerald-50/40'
    }[state]);
  }

  function merchantFieldStatus(value,required=false,invalid=false){
    const state=merchantFieldState(value,required,invalid);
    return <span className={'ml-2 inline-flex items-center gap-1 text-[10px] font-medium '+(state==='filled'?'text-emerald-700':state==='empty'?'text-amber-800':'text-red-700')}>
      {state==='filled'?<><CheckCircle2 className="w-3 h-3"/> Terisi</>:state==='invalid'?'Periksa format':state==='required'?'Wajib diisi':'Opsional · belum diisi'}
    </span>;
  }

  const merchantIdentityInvalid=Boolean(nik.trim())&&!(idType==='NPWP'?/^\d{15,16}$/.test(nik):idType==='NIB'?/^\d{13}$/.test(nik):idType==='KTP'?isValidIndonesianNIKStructure(nik):false);
  const merchantAccountInvalid=Boolean(settlementAccountNumber)&&!/^\d{13}$/.test(settlementAccountNumber);
  const merchantFieldsForProgress=[
    ['Tipe Identitas',idType,Boolean(nik.trim())],
    ['Nomor Identitas',nik,Boolean(idType),merchantIdentityInvalid],
    ['Tanggal PT Berdiri',birthDate],
    ['Nama Outlet',customerName],
    ['Level Outlet',merchantProfile.type],
    ['Jenis Usaha',occupation],
    ['Nomor Rekening',settlementAccountNumber,false,merchantAccountInvalid],
    ['Nama Pemilik Rekening',merchantProfile.accountHolder],
    ['Email Outlet',email],
    ['Status Verifikasi Email',merchantProfile.emailStatus],
    ['Nomor Handphone Outlet',phone],
    ['Alamat Outlet',address],
    ['ID Outlet / Merchant ID',ocrValue||merchantProfile.mid,true]
  ];

  function renderMerchantCompleteness(){
    const rows=merchantFieldsForProgress.map(([label,value,required,invalid])=>({label,state:merchantFieldState(value,required,invalid)}));
    const filled=rows.filter(r=>r.state==='filled').length;
    const blocking=rows.filter(r=>['required','invalid'].includes(r.state));
    const optional=rows.filter(r=>r.state==='empty');
    return <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
      <div className="flex justify-between items-center font-bold text-slate-800"><span>Kelengkapan data Merchant</span><span>{filled}/{rows.length}</span></div>
      <div role="progressbar" aria-label="Kelengkapan data Merchant" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={filled} className="h-2 rounded-full bg-slate-200 overflow-hidden">
        <div className="h-full rounded-full bg-emerald-600 transition-all" style={{width:(filled/rows.length*100)+'%'}}/>
      </div>
      {blocking.length>0?<p className="text-red-700"><b>Perlu dilengkapi / diperbaiki:</b> {blocking.map(r=>r.label).join(', ')}.</p>:<p className="text-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-4 h-4"/> Field wajib dan format yang diperiksa sudah sesuai.</p>}
      {optional.length>0&&<p className="text-amber-800"><b>{optional.length} field opsional belum diisi:</b> {optional.map(r=>r.label).join(', ')}. Boleh dikosongkan jika tidak tersedia.</p>}
      <p className="text-slate-500">Indikator terisi bukan verifikasi data. Cocokkan hasil OCR dengan foto asli.</p>
    </div>;
  }

  function renderKtpSuggestions(field,value,setter) {
    const options=ktpSuggestions[field]||[];
    if(idType!=='KTP'||!photoKtp||!options.length)return null;
    return <div className="mt-1.5 space-y-1 text-xs text-amber-900">
      <p>Alternatif OCR — belum otomatis diterapkan. Tekan pilihan untuk mengisi, lalu cocokkan dengan foto.</p>
      {options.map((option,i)=><button type="button" key={i} disabled={isScanningKtp}
        aria-pressed={value===option} onClick={()=>setter(option)}
        className={'block w-full text-left rounded-md border px-2 py-2 break-words '+(value===option?'border-amber-600 bg-amber-100':'border-amber-200 bg-white')}>
        <span className="block text-[10px] font-bold text-amber-800 mb-1">{value===option?'✓ Sedang terisi':'＋ Gunakan hasil ini'}</span>
        {field==='birthDate'?formatDisplayDate(option):option}
      </button>)}
    </div>;
  }

  function merchantCandidateOptions(key) {
    const review = merchantScan?.reviewOptions?.[key];
    const raw = merchantScan?.candidates?.[key];
    const values = Array.isArray(review) && review.length ? review :
      typeof raw === 'string' ? (merchantScan?.conflicts?.includes(key) ? raw.split(' / ') : [raw]) : [];
    return [...new Set(values.map(v=>String(v||'').trim()).filter(Boolean))];
  }

  function renderMerchantCandidates(keys, value, onSelect) {
    const options = keys.flatMap(key=>merchantCandidateOptions(key).map(text=>({key,text})));
    if (!options.length) return null;
    return (
      <div className="mt-1.5 space-y-1 text-xs text-amber-900">
        <p>Alternatif OCR — tekan pilihan untuk mengisi kolom. Tetap cocokkan dengan foto.</p>
        {options.map(({key,text},i)=>(
          <button type="button" key={key+'-'+i} disabled={isScanning}
            aria-pressed={value===text}
            onClick={()=>onSelect(text,key)}
            className={'block w-full text-left border rounded-md px-2.5 py-2 break-words '+(value===text?'border-amber-600 bg-amber-100 font-semibold':'border-amber-300 bg-white hover:bg-amber-50')}>
            {keys.length>1 && <span className="block text-[10px] text-slate-500">{key==='mid'?'MID':'ID Outlet'}</span>}
            <span className="block text-[10px] font-bold text-amber-800 mb-1">{value===text?'✓ Sedang terisi':'＋ Gunakan hasil ini'}</span>
            {text}
          </button>
        ))}
      </div>
    );
  }

  function resetForm(targetType = 'livin') {
    setKtpSuggestions({});
    merchantScanToken.current++;
    merchantBusy.current=false;
    setMerchantScan(null);
    ktpScanToken.current += 1;
    ktpScanBusy.current = false;
    setEditingId(null);
    setCreatedAt(null);
    setPhoto1(null);
    setPhoto2(null);
    setPhotoKtp(null);
    setIdType(targetType === 'livin' ? 'KTP' : '');
    setNik('');
    setCustomerName('');
    setPhone('');
    setProductName('Tabungan Now');
    setInitiative('Digital Saving');
    setSubInitiative('Akuisisi Baru');
    setOcrValue('');
    setShowOptionalFields(false);
    setNikAutoFilled(false);
    setGender('');
    setBirthDate('');
    setBirthPlace('');
    setEmail('');
    setAddress('');
    setOccupation('');
    setLinkedAccount('');
    setSettlementAccountNumber('');
    setMerchantProfile({});
    setIsScanning(false);
    setIsScanningKtp(false);
    setKtpScanStatus(null);
    setScanProgress(0);
    setShowAddProduct(false);
    setShowAddInitiative(false);
  }

  function openNewForm(type) {
    resetForm(type);
    setView(type === 'livin' ? 'form-livin' : 'form-merchant');
  }

  function openEditDraft(item) {
    setKtpSuggestions({});
    merchantScanToken.current++;
    merchantBusy.current=false;
    setMerchantScan(null);
    setIsScanning(false);
    ktpScanToken.current += 1;
    ktpScanBusy.current = false;
    setIsScanningKtp(false);
    setEditingId(item.id);
    setCreatedAt(item.createdAt || Date.now());
    setPhoto1(item.photo1 || null);
    setPhoto2(item.photo2 || null);
    setPhotoKtp(item.photoKtp || null);
    setIdType(item.type === 'livin' ? (item.idType||'KTP') : (item.nik ? (item.idType||'') : ''));
    setNik(item.nik || '');
    setCustomerName(item.customerName || '');
    setPhone(item.phone || '');
    setProductName(item.productName || 'Tabungan Now');
    setInitiative(item.initiative || 'Digital Saving');
    setSubInitiative(item.subInitiative || 'Akuisisi Baru');
    setOcrValue(item.type === 'livin' ? item.accountNumber : item.outletId);
    setGender(item.gender || '');
    setBirthDate(item.birthDate || '');
    setBirthPlace(item.birthPlace || '');
    setEmail(item.email || '');
    setAddress(item.address || '');
    setOccupation(item.occupation || '');
    setNikAutoFilled(false);
    setKtpScanStatus(null);

    const hasAnyOptional = Boolean(
      item.gender || item.birthDate || item.birthPlace || item.email || item.address || item.occupation || item.businessScale || item.businessCategory || item.registrationStatus || item.settlementAccountHolder
    );
    setShowOptionalFields(hasAnyOptional);

    setLinkedAccount(item.linkedAccountNumber || '');
    setSettlementAccountNumber(item.type === 'merchant' ? (item.settlementAccountNumber || '') : '');
    setMerchantProfile(item.type === 'merchant' ? {
      mid:item.merchantId||'',scale:item.businessScale||'',category:item.businessCategory||'',
      status:item.registrationStatus||'',accountHolder:item.settlementAccountHolder||'',type:item.outletType||'',emailStatus:item.emailVerificationStatus||''
    } : {});
    setView(item.type === 'livin' ? 'form-livin' : 'form-merchant');
  }

  function handleLivinIdInput(val, overrideType = idType) {
    if (overrideType === 'KTP') {
      const digitsOnly = val.replace(/\D/g, '').slice(0, 16);
      const parsed = parseIndonesianNIK(digitsOnly);
      const oldParsed = parseIndonesianNIK(nik);
      setNik(digitsOnly);
      // Preserve printed/manual values; only replace values previously derived from NIK.
      const replaceGender = !gender || (nikAutoFilled && oldParsed?.gender === gender);
      const replaceDate = !birthDate || (nikAutoFilled && oldParsed?.birthDate === birthDate);
      if (replaceGender) setGender(parsed?.gender || '');
      if (replaceDate) setBirthDate(parsed?.birthDate || '');
      setNikAutoFilled(Boolean(parsed && (replaceGender || replaceDate)));
    } else {
      setNik(val.replace(/[^A-Za-z0-9]/g, '').toUpperCase());
      setNikAutoFilled(false);
    }
  }

  async function handlePhotoUpload(e, slot, mode, camera = false) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (slot === 'ktp') {
      if (ktpScanBusy.current) return;
      setKtpSuggestions({});
      const token = ++ktpScanToken.current;
      ktpScanBusy.current = true;
      setKtpProgress({percent:0,stage:'Mempersiapkan foto'});
      setKtpElapsed(0);
      setIsScanningKtp(true);
      setKtpScanStatus(null);
      try {
        const croppedKtpBlob = await cropKtpCardImage(file);
        const [compressed, ktpResult] = await Promise.all([
          compressImage(croppedKtpBlob),
          extractTextFromImage(file, 'ktp', (percent,stage) => {
            if(token === ktpScanToken.current)setKtpProgress(prev=>({percent:Math.max(prev.percent,percent),stage:stage||prev.stage}));
          }, {camera}), // OCR uses original photo, not compressed archive.
        ]);
        if (token !== ktpScanToken.current) return;
        setPhotoKtp(compressed);
        setKtpSuggestions(ktpResult?.suggestions||{});
        const detectedNik = /^\d{16}$/.test(ktpResult?.nik || '') ? ktpResult.nik : '';
        // Candidate only: the existing ready validation still blocks invalid NIK.
        // Do not mix a new KTP with the previous customer's identity fields.
        setNik(detectedNik);
        setCustomerName(ktpResult?.customerName || '');
        setBirthPlace(ktpResult?.birthPlace || '');
        setAddress(ktpResult?.address || '');
        setOccupation(ktpResult?.occupation || '');
        // Prefer printed DOB/sex; only derive missing fields from an accepted NIK.
        const derived = ktpResult?.warnings?.some(w => /NIK/i.test(w)) ? null : parseIndonesianNIK(detectedNik);
        setGender(ktpResult?.gender || derived?.gender || '');
        setBirthDate(ktpResult?.birthDate || '');
        setNikAutoFilled(Boolean(derived && !ktpResult?.gender));
        setShowOptionalFields(true);
        const warnings = [...(ktpResult?.warnings || [])];
        if (!ktpResult?.birthDate && !warnings.some(w => /tanggal lahir/i.test(w))) warnings.push('Tanggal lahir belum terbaca; isi dari foto asli.');
        const labels = [['nik','NIK'],['customerName','Nama'],['birthPlace','Tempat lahir'],['birthDate','Tanggal lahir'],['gender','Jenis kelamin'],['address','Alamat'],['occupation','Pekerjaan']]
          .filter(([k]) => k === 'nik' ? detectedNik : ktpResult?.[k]).map(([,label]) => label);
        setKtpScanStatus({
          ok: Boolean(detectedNik && ktpResult?.customerName && ktpResult?.birthDate && ktpResult?.address && !warnings.length),
          text: (labels.length ? `Terbaca: ${labels.join(', ')}. Cocokkan semua data dengan foto KTP.` : 'Data KTP belum terbaca jelas. Coba foto ulang atau isi manual.') + (warnings.length ? ` ${warnings.join(' ')}` : ''),
        });
      } catch {
        if (token === ktpScanToken.current) setKtpScanStatus({ok:false,text:'Foto tidak berhasil diproses. Data sebelumnya tidak diubah. Coba ulang.'});
      } finally {
        if (token === ktpScanToken.current) {
          ktpScanBusy.current = false;
          setIsScanningKtp(false);
        }
        e.target.value = '';
      }
      return;
    }

    if (slot === 1 && mode === 'outlet') {
      if(merchantBusy.current)return;
      const token=++merchantScanToken.current;
      merchantBusy.current=true;
      setMerchantScan(null);
      setIsScanning(true);
      setScanProgress(0);
      try {
        const compressed=await compressImage(file);
        if(token!==merchantScanToken.current)return;
        setPhoto1(compressed);
        const result=await scanMerchantProfile(file,p=>{
          if(token===merchantScanToken.current)setScanProgress(p);
        });
        if(token!==merchantScanToken.current)return;
        setMerchantScan(result);
        const fields=result.fields;
        if(fields.outletId)setOcrValue(prev=>prev||fields.outletId);
        setMerchantProfile(prev=>{
          const next={...prev};
          for(const key of ['mid','scale','category','status','accountHolder','emailStatus']){
            if(fields[key]&&!prev[key])next[key]=fields[key];
          }
          return next;
        });
        if(['scale','category','status','accountHolder'].some(key=>fields[key]))setShowOptionalFields(true);
        if(fields.outletName)setCustomerName(prev=>prev||fields.outletName);
        if(fields.outletType)setMerchantField('type',fields.outletType);
        if(fields.outletPhone)setPhone(prev=>prev||fields.outletPhone);
        if(fields.outletEmail)setEmail(prev=>prev||fields.outletEmail);
        if(fields.outletAddress)setAddress(prev=>prev||fields.outletAddress);
        if(/^\d{13}$/.test(fields.settlementAccount||''))setSettlementAccountNumber(prev=>prev||fields.settlementAccount);
        if(fields.businessType){setOccupation(prev=>prev||fields.businessType);setShowOptionalFields(true);}
      } catch {
        if(token===merchantScanToken.current)setMerchantScan({fields:{},conflicts:[],failed:true});
      } finally {
        if(token===merchantScanToken.current){merchantBusy.current=false;setIsScanning(false);}
        e.target.value='';
      }
      return;
    }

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
      }
      setIsScanning(false);
    } else {
      setPhoto2(compressed);
    }
    e.target.value = '';
  }

  const duplicateByAccount =
    ocrValue.trim().length >= 10
      ? records.find(
          (r) =>
            r.type === 'livin' &&
            r.id !== editingId &&
            r.accountNumber === ocrValue.trim()
        )
      : null;

  const isNikInvalidDate =
    idType === 'KTP' && nik.length === 16 && !isValidIndonesianNIKStructure(nik);

  async function handleSave(type, status) {
    if (ktpScanBusy.current || isScanning) {
      alert('OCR masih berjalan. Selesaikan pembacaan sebelum menyimpan.');
      return;
    }
    if (type === 'livin' && status === 'ready') {
      if (idType === 'KTP') {
        if (!isValidIndonesianNIKStructure(nik.trim())) {
          alert('NIK wajib tepat 16 digit dengan struktur tanggal dan wilayah yang valid. Cocokkan dengan KTP.');
          return;
        }
        if (!nikMatchesKtpFields(nik.trim(), birthDate, gender)) {
          setShowOptionalFields(true);
          alert('NIK tidak sesuai tanggal lahir atau jenis kelamin. Periksa kembali foto KTP dan kolom data tambahan.');
          return;
        }
      } else if (!nik.trim()) {
        alert('Nomor Paspor wajib diisi sebelum konfirmasi.');
        return;
      }

      if (!customerName.trim()) {
        alert('Nama Lengkap Nasabah wajib diisi sebelum konfirmasi.');
        return;
      }
      if (!phone.trim()) {
        alert('No HP wajib diisi sebelum konfirmasi.');
        return;
      }
      if (!ocrValue.trim()) {
        alert('Key Validation (Nomor Rekening) wajib diisi sebelum konfirmasi.');
        return;
      }
    }

    if (type === 'livin' && status === 'ready' && idType === 'KTP' && photoKtp) {
      if (!confirm('Sudah mencocokkan NIK, nama, TTL, jenis kelamin dan alamat (jika diisi) dengan foto KTP asli? Hasil OCR bukan verifikasi identitas.')) return;
    }

    if (type === 'livin' && duplicateByAccount) {
      const proceed = confirm(
        `PERINGATAN DUPLIKASI NOMOR REKENING!\nNomor Rekening (${ocrValue.trim()}) sudah tercatat atas nama ${duplicateByAccount.customerName || 'Draf'}.\n\nTetap simpan data ini?`
      );
      if (!proceed) return;
    }

    if (type === 'merchant' && status === 'ready') {
      if ((idType&&!nik.trim())||(!idType&&nik.trim())) {
        alert('Pilih tipe identitas dan isi nomornya, atau kosongkan keduanya.');return;
      }
      if(nik.trim()&&!(idType==='NPWP'?/^\d{15,16}$/.test(nik):idType==='NIB'?/^\d{13}$/.test(nik):idType==='KTP'?isValidIndonesianNIKStructure(nik):false)){
        alert('Nomor identitas tidak sesuai tipe yang dipilih. Periksa kembali.');return;
      }
      if (settlementAccountNumber && !/^\d{13}$/.test(settlementAccountNumber)) {
        alert('Nomor rekening penampungan harus 13 digit. Periksa foto atau kosongkan jika belum tersedia.');
        return;
      }
      if (!ocrValue.trim() && !String(merchantProfile.mid||'').trim()) {
        alert('ID Outlet atau Nomor Merchant (MID) wajib diisi sebelum konfirmasi.');
        return;
      }
    }

    const record = {
      id: editingId || `${type}_${Date.now()}`,
      createdAt: createdAt || Date.now(),
      type,
      status,
      photo1,
      photo2,
      photoKtp: type === 'livin' ? photoKtp : null,
      idType,
      nik: nik.trim().toUpperCase(),
      customerName: customerName.trim().toUpperCase(),
      phone: phone.trim(),
      productName: type === 'livin' ? productName : '',
      initiative: type === 'livin' ? initiative : '',
      subInitiative: type === 'livin' ? subInitiative.trim() : '',
      accountNumber: type === 'livin' ? ocrValue.trim() : '',
      outletId: type === 'merchant' ? ocrValue.trim().toUpperCase() : '',
      linkedAccountNumber: type === 'merchant' ? linkedAccount : '', // preserve legacy data on edit
      settlementAccountNumber: type === 'merchant' ? settlementAccountNumber.trim() : '',
      merchantId: type === 'merchant' ? (merchantProfile.mid||'').trim().toUpperCase() : '',
      outletType: type === 'merchant' ? (merchantProfile.type||'').trim() : '',
      emailVerificationStatus: type === 'merchant' ? (merchantProfile.emailStatus||'').trim() : '',
      businessScale: type === 'merchant' ? (merchantProfile.scale||'').trim() : '',
      businessCategory: type === 'merchant' ? (merchantProfile.category||'').trim() : '',
      registrationStatus: type === 'merchant' ? (merchantProfile.status||'').trim() : '',
      settlementAccountHolder: type === 'merchant' ? (merchantProfile.accountHolder||'').trim() : '',
      gender: type === 'livin' ? gender : '',
      birthDate,
      birthPlace: birthPlace.trim().toUpperCase(),
      email: email.trim().toLowerCase(),
      address: address.trim().toUpperCase(),
      occupation: occupation.trim().toUpperCase(),
    };

    await saveAcquisition(record);
    await refreshData();

    resetForm();
    setView('rekap');
  }

  async function handleDelete(id) {
    if (confirm('Hapus data ini dari penyimpanan HP?')) {
      await deleteAcquisition(id);
      await refreshData();
    }
  }

  function rememberExport(type,source,ids){
    const selected=new Set(ids);
    const snapshot=source.filter(r=>selected.has(r.id)).map(r=>({id:r.id,updatedAt:r.updatedAt}));
    setExportedBatches(prev=>({...prev,[type]:snapshot}));
  }

  async function handleExportLivin(batchSize, withProofs) {
    setIsExporting(true);
    try {
      const source=livinReadys.slice();
      const ids=await exportLivinBulkExcel(source,batchSize,withProofs);
      rememberExport('livin',source,ids);
    } catch {alert('Ekspor gagal. Data tetap tersimpan.');}
    finally {setIsExporting(false);}
  }

  async function handleExportMerchant(withProofs) {
    setIsExporting(true);
    try {
      const source=merchantReadys.slice();
      const ids=await exportMerchantData(source,salesName,withProofs);
      rememberExport('merchant',source,ids);
    } catch {alert('Ekspor gagal. Data tetap tersimpan.');}
    finally {setIsExporting(false);}
  }

  async function handleDeleteExportBatch(type){
    if(isExporting||bulkDeleting)return;
    const snapshot=exportedBatches[type]||[];
    if(!snapshot.length)return;
    const label=type==='livin'?"Livin'":"Merchant";
    if(!confirm('Hapus hingga '+snapshot.length+' data '+label+' dari ekspor terakhir? Pastikan file sudah berhasil disimpan dan diperiksa. Draf, data baru dan data yang diedit setelah ekspor tidak dihapus. Tindakan ini tidak dapat dibatalkan.'))return;
    setBulkDeleting(true);
    try{
      const count=await deleteExportedBatch(type,snapshot);
      setExportedBatches(prev=>({...prev,[type]:[]}));
      await refreshData();
      alert(count+' data dihapus.');
    }catch{alert('Penghapusan gagal. Periksa kembali daftar data.');}
    finally{setBulkDeleting(false);}
  }

  function renderBulkDelete(type){
    const count=exportedBatches[type]?.length||0;
    return <div className="mt-3 pt-3 border-t border-slate-200">
      <p className="text-[11px] text-slate-600 mb-2">Unduh tidak menghapus data. Periksa file unduhan sebelum menghapus batch terakhir.</p>
      <button type="button" disabled={!count||isExporting||bulkDeleting} onClick={()=>handleDeleteExportBatch(type)}
        className="w-full rounded-xl border border-red-300 text-red-700 bg-white py-2.5 text-xs font-semibold flex justify-center items-center gap-2 disabled:opacity-40">
        <Trash2 className="w-4 h-4"/> Hapus batch ekspor terakhir ({count})
      </button>
    </div>;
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
  const isLivinBulkReady = livinReadys.length >= 20;
  const remainingTo20 = Math.max(0, 20 - livinReadys.length);

  const merchantDrafts = drafts.filter((r) => r.type === 'merchant');
  const merchantReadys = readys.filter((r) => r.type === 'merchant');

  const accCounts = {};
  const outletCounts = {};
  records.forEach((r) => {
    if (r.type === 'livin') {
      if (r.accountNumber) accCounts[r.accountNumber] = (accCounts[r.accountNumber] || 0) + 1;
    } else if (r.type === 'merchant') {
      if (r.outletId) outletCounts['outlet:'+r.outletId] = (outletCounts['outlet:'+r.outletId] || 0) + 1;
      if (r.merchantId) outletCounts['mid:'+r.merchantId] = (outletCounts['mid:'+r.merchantId] || 0) + 1;
    }
  });

  function isRecordDuplicate(item) {
    if (item.type === 'livin') {
      return Boolean(item.accountNumber && accCounts[item.accountNumber] > 1);
    }
    return Boolean((item.outletId && outletCounts['outlet:'+item.outletId] > 1) || (item.merchantId && outletCounts['mid:'+item.merchantId] > 1));
  }

  const totalDuplicates = records.filter(isRecordDuplicate).length;
  const filteredRecap=view==='rekap'?filterRecap(records,recapFilters):[];
  const visibleRecap=filteredRecap.slice(0,recapLimit);
  const recapProducts=[...new Set([...productList,...records.filter(r=>r.type==='livin').map(r=>r.productName||'Tabungan Now')])];
  const recapRangeInvalid=recapFilters.date==='range'&&recapFilters.from&&recapFilters.to&&recapFilters.from>recapFilters.to;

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
                  <div className="text-sm text-slate-500">Bulk Excel (Min. 20) & Input Satuan</div>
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
                    Input Satuan Badan Usaha/UMKM & Bukti QRIS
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
              Jika antrean ramai, cukup foto rekening/outlet + klik <b>Simpan draf</b>, lalu lengkapi data nanti di tab Rekap.
            </div>
          </div>
        </div>
      )}

      {/* ==================== VIEW: FORM LIVIN (BULK + INPUT SATUAN) ==================== */}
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

          {/* KOLOM WAJIB (BULK + INPUT SATUAN) */}
          <div className="space-y-4 mb-5">
            {/* Key Validation (Nomor Rekening) */}
            <div>
              <label className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1">
                <span>Key Validation (Nomor Rekening) <span className="text-red-600">*</span>{fieldStatus(ocrValue,true)}</span>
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

            {/* Tipe Identitas* & Nomor Identitas* + Opsi Foto/Scan KTP */}
            <div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Tipe ID <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={idType}
                    disabled={isScanningKtp}
                    onChange={(e) => {
                      setIdType(e.target.value);
                      setPhotoKtp(null);
                      setKtpSuggestions({});
                      if (nikAutoFilled) { setGender(''); setBirthDate(''); }
                      setNik('');
                      setNikAutoFilled(false);
                      setKtpScanStatus(null);
                    }}
                    className="w-full px-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:border-blue-600"
                  >
                    {LIVIN_ID_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1">
                    <span>{idType === 'KTP' ? 'Nomor Identitas (NIK)' : 'Nomor Paspor'} <span className="text-red-600">*</span>{fieldStatus(nik,true)}</span>
                    {idType === 'KTP' && (
                      <span className={`text-[11px] font-semibold ${nik.length === 16 ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {nik.length}/16
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    inputMode={idType === 'KTP' ? 'numeric' : 'text'}
                    maxLength={idType === 'KTP' ? 16 : 20}
                    value={nik}
                    disabled={isScanningKtp}
                    onChange={(e) => handleLivinIdInput(e.target.value)}
                    placeholder={idType === 'KTP' ? 'Ketik 16 digit / Scan KTP' : 'Contoh: C1234567'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm font-semibold uppercase text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  {renderKtpSuggestions('nik',nik,handleLivinIdInput)}
                </div>
              </div>

              {/* Peringatan jika 16 digit NIK tidak valid struktur wilayah/tanggalnya */}
              {isNikInvalidDate && (
                <div className="mt-1.5 p-2 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-1.5 text-[11px] text-amber-800 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    Kode wilayah atau tanggal/bulan lahir pada 16 digit NIK ini terlihat tidak sesuai. Mohon pastikan tidak ada angka yang tertukar.
                  </span>
                </div>
              )}

              {/* Opsi Scan / Foto KTP (Hanya muncul untuk KTP, opsional) */}
              {idType === 'KTP' && (
                <div className="mt-2">
                  <input
                    ref={cameraInputKtpRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handlePhotoUpload(e, 'ktp', 'ktp', true)}
                    className="hidden"
                  />
                  <input
                    ref={galleryInputKtpRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, 'ktp', 'ktp')}
                    className="hidden"
                  />

                  {photoKtp ? (
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                      <img src={photoKtp} alt="KTP Nasabah" className="w-full max-h-64 object-contain bg-slate-100" />
                      <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-medium">
                        Arsip Lokal (Tidak ikut ZIP)
                      </div>
                      <button
                        type="button"
                        disabled={isScanningKtp}
                        onClick={() => {
                          setPhotoKtp(null);
                          setKtpSuggestions({});
                          setKtpScanStatus(null);
                        }}
                        className="absolute bottom-2 right-2 p-1.5 bg-white/95 rounded-lg shadow border border-slate-200 text-slate-700 hover:text-red-600"
                        title="Hapus Foto KTP"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 flex items-center justify-between gap-2">
                      <div className="text-[11px] text-slate-600 leading-tight">
                        <span className="font-semibold text-slate-800">Scan KTP Otomatis:</span>{' '}
                        {isScanningKtp ? (
                          <span className="text-blue-600 font-semibold inline-flex items-center gap-1">
                            <Loader2 className="w-3 h-3 animate-spin" /> Membaca KTP... {ktpProgress.percent}%
                          </span>
                        ) : (
                          <span>Isi NIK, Nama, TTL & Alamat</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isScanningKtp}
                          onClick={() => cameraInputKtpRef.current?.click()}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50"
                        >
                          <Camera className="w-3.5 h-3.5 text-blue-700" />
                          <span>Scan KTP</span>
                        </button>
                        <button
                          type="button"
                          disabled={isScanningKtp}
                          onClick={() => galleryInputKtpRef.current?.click()}
                          className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-600 disabled:opacity-50"
                          title="Pilih KTP dari Galeri"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {isScanningKtp && (
                    <div className="mt-2 p-2.5 rounded-lg bg-blue-50 border border-blue-100 text-blue-800" role="status">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                        <span>{ktpProgress.stage}</span><span>{ktpProgress.percent}%</span>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-blue-100 overflow-hidden" role="progressbar" aria-label="Tahap OCR KTP" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ktpProgress.percent}>
                        <div className="h-full bg-blue-600 rounded-full transition-all duration-300" style={{width:ktpProgress.percent+'%'}} />
                      </div>
                      <div className="mt-1 text-[10px] text-blue-700">Waktu berjalan: {ktpElapsed} detik · Persentase perkiraan tahap</div>
                    </div>
                  )}
                  {!photoKtp && !isScanningKtp && <p className="mt-1 text-[10px] text-slate-500">Foto mendatar, penuhi bingkai dengan KTP, hindari pantulan cahaya dan pastikan angka NIK fokus.</p>}

                  {ktpScanStatus && (
                    <div
                      className={`mt-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
                        ktpScanStatus.ok
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {ktpScanStatus.text}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Nama Lengkap* */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Nama Lengkap <span className="text-red-600">*</span>{fieldStatus(customerName,true)}
              </label>
              <input
                type="text"
                value={customerName}
                disabled={isScanningKtp}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={idType === 'KTP' ? 'Sesuai KTP' : 'Sesuai Paspor'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold uppercase text-slate-900 focus:outline-none focus:border-blue-600"
              />
                  {renderKtpSuggestions('customerName',customerName,setCustomerName)}
            </div>

            {/* No HP* */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                No HP <span className="text-red-600">*</span>{fieldStatus(phone,true)}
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

            {/* Nama Produk* */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-800">Nama Produk <span className="text-red-600">*</span>{fieldStatus(productName,true)}</label>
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

            {/* Inisiatif* */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-800">Inisiatif <span className="text-red-600">*</span>{fieldStatus(initiative,true)}</label>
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

            {/* Sub Initiatif */}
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

          {/* ACCORDION: DATA TAMBAHAN INPUT SATUAN (OPSIONAL) */}
          <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOptionalFields(!showOptionalFields)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-100/70 transition"
            >
              <div>
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <span>Data Tambahan Input Satuan (Opsional)</span>
                  {nikAutoFilled && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                      <Sparkles className="w-3 h-3" /> Auto-KTP
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500">
                  Jenis Kelamin, TTL, Email, Alamat, Pekerjaan
                </div>
              </div>
              {showOptionalFields ? (
                <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>

            {showOptionalFields && (
              <div className="p-4 pt-2 border-t border-slate-200/80 space-y-3 bg-white">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Jenis Kelamin
                    </label>
                    <select
                      value={gender}
                      disabled={isScanningKtp}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                    >
                      <option value="">-- Kosongkan --</option>
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  {renderKtpSuggestions('gender',gender,v=>{setGender(v);setNikAutoFilled(false);})}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Lahir
                    </label>
                    <input
                      type="date"
                      value={birthDate}
                      disabled={isScanningKtp}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800"
                    />
                  {renderKtpSuggestions('birthDate',birthDate,v=>{setBirthDate(v);setNikAutoFilled(false);})}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    value={birthPlace}
                    disabled={isScanningKtp}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder="Contoh: JAKARTA"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold uppercase text-slate-800"
                  />
                  {renderKtpSuggestions('birthPlace',birthPlace,setBirthPlace)}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Alamat
                  </label>
                  <textarea
                    rows={2}
                    value={address}
                    disabled={isScanningKtp}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Alamat domisili / sesuai identitas"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium uppercase text-slate-800"
                  />
                  {renderKtpSuggestions('address',address,setAddress)}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Pekerjaan
                  </label>
                  <input
                    type="text"
                    value={occupation}
                    disabled={isScanningKtp}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="Contoh: Karyawan Swasta / Pelajar / Wiraswasta"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium uppercase text-slate-800"
                  />
                  {renderKtpSuggestions('occupation',occupation,setOccupation)}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => handleSave('livin', 'ready')}
              disabled={isScanningKtp || isScanning}
              className="w-full py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-base shadow-sm transition"
            >
              Konfirmasi (Siap Input)
            </button>
            <button
              onClick={() => handleSave('livin', 'draft')}
              disabled={isScanningKtp || isScanning}
              className="w-full py-2.5 text-blue-700 font-semibold text-sm hover:bg-blue-50 rounded-xl transition"
            >
              Simpan draf dulu (lengkapi nanti)
            </button>
          </div>
        </div>
      )}

      {/* ==================== VIEW: FORM MERCHANT (INPUT SATUAN + BUKTI FOTO) ==================== */}
      {view === 'form-merchant' && (
        <div className="p-5 flex-1 pb-24 overflow-y-auto">
          <div className="flex items-center gap-3 mb-4">
            <button onClick={() => {merchantScanToken.current++;merchantBusy.current=false;setIsScanning(false);setMerchantScan(null);setView('home');}} className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-100">
              <ArrowLeft className="w-6 h-6 text-slate-800" />
            </button>
            <h1 className="text-xl font-bold text-slate-900">Akuisisi Livin' Merchant</h1>
          </div>


          {/* FOTO 1: ID OUTLET */}
          <div className="mb-4">
            <label className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1.5">
              <span className="flex items-center gap-1.5">
                <Store className="w-4 h-4 text-amber-600" />
                <span>1. Foto Profil Outlet / ID Outlet (Auto-OCR)</span>
              </span>
              {isScanning && (
                <span className="text-blue-600 flex items-center gap-1 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> {scanProgress}%
                </span>
              )}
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
                <img src={showOriginalPreview?photo1:(merchantPreview||photo1)} alt="Profil Outlet" className="block w-full h-auto object-contain" />
                {merchantPreview&&<button type="button" onClick={()=>setShowOriginalPreview(v=>!v)} className="absolute top-2 left-2 bg-white/95 rounded-lg px-3 py-2 text-xs font-semibold shadow">{showOriginalPreview?'Lihat crop layar':'Lihat foto asli'}</button>}
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => {setPhoto1(null);setMerchantScan(null);}}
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
                  className="py-2.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  <span>Foto Outlet</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInput1Ref.current?.click()}
                  className="py-2.5 px-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <ImageIcon className="w-4 h-4 text-amber-600" />
                  <span>Dari Galeri</span>
                </button>
              </div>
            )}
          </div>

          {merchantScan && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2 text-xs">
              <div className="font-bold text-slate-800">Hasil OCR Profil Outlet — cocokkan dengan foto</div>
              {merchantScan.failed ? <p>OCR gagal. Coba foto ulang atau isi manual.</p> : !Object.keys(merchantScan.fields).length ? <p>Belum ada field yang terbaca konsisten. Isi manual atau foto ulang.</p> : (
                <>
                  {Object.entries({outletName:'Nama Outlet',outletType:'Level Outlet',outletEmail:'Email Outlet',emailStatus:'Status Verifikasi Email',outletPhone:'Nomor Handphone Outlet',outletAddress:'Alamat Outlet',businessType:'Jenis Usaha',scale:'Skala Usaha',category:'Kategori Usaha',status:'Status Registrasi',outletId:'ID Outlet',mid:'Nomor Merchant (MID)',settlementAccount:'Rekening Penampungan',accountHolder:'Nama Pemilik Rekening'}).filter(([key])=>merchantScan.fields[key]).map(([key,label])=>(
                    <div key={key} className="flex justify-between gap-2"><span className="text-slate-600">{label}</span><b className="text-right break-all">{merchantScan.fields[key]}</b></div>
                  ))}

                  {merchantScan.fields.settlementAccount && settlementAccountNumber !== merchantScan.fields.settlementAccount && <button type="button" disabled={isScanning} className="w-full border border-amber-300 bg-white rounded-lg p-2 font-semibold" onClick={()=>{
                    if(window.confirm('Ganti nomor rekening penampungan dengan hasil OCR? Cocokkan seluruh digit dengan foto.'))setSettlementAccountNumber(merchantScan.fields.settlementAccount);
                  }}>Gunakan rekening penampungan hasil OCR</button>}
                  <p className="text-slate-600">Field yang terbaca diisi otomatis jika masih kosong. Cocokkan semua nilai dengan foto asli.</p>
                </>
              )}
              {['outletName','outletType','businessType','settlementAccount','outletEmail','emailStatus','outletPhone','outletAddress','outletId','mid'].some(key=>merchantCandidateOptions(key).length>0) && <p className="text-amber-800">Beberapa hasil perlu diperiksa. Pilihan OCR tersedia di bawah kolom terkait dan tetap bisa diedit.</p>}
              {!!merchantScan.conflicts.length && <p className="text-amber-800">Field yang konflik tidak diisi otomatis.</p>}
            </div>
          )}

          {/* FOTO 2: QRIS */}
          <div className="mb-5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
              <QrCode className="w-4 h-4 text-slate-600" />
              <span>2. Foto QRIS / Standee</span>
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
                <img src={photo2} alt="QRIS" className="w-full h-40 object-cover" />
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
                  <span>Foto QRIS</span>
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

          <hr className="border-slate-200 mb-5" />

          {/* Merchant-only flat profile form */}
          <div className="space-y-3 mb-5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold mb-1">Tipe Identitas{nik.trim()&&<span className="text-red-600"> *</span>}{merchantFieldStatus(idType,Boolean(nik.trim()))}</label>
                <select value={idType} onChange={e=>{setIdType(e.target.value);setNik('');}} className={merchantInputStyle(idType,Boolean(nik.trim()))}>
                  <option value="">-- Opsional --</option>
                  {MERCHANT_ID_TYPES.map(t=><option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Nomor {idType==='KTP'?'NIK':idType||'Identitas'}{idType&&<span className="text-red-600"> *</span>}{merchantFieldStatus(nik,Boolean(idType),merchantIdentityInvalid)}</label>
                <input type="text" inputMode="numeric" disabled={!idType} maxLength={idType==='NIB'?13:16} value={nik} onChange={e=>setNik(e.target.value.replace(/\D/g,''))} placeholder={idType?"Isi manual":"Pilih tipe dahulu"} aria-invalid={merchantIdentityInvalid} className={merchantInputStyle(nik,Boolean(idType),merchantIdentityInvalid)}/>
                {idType&&<p className={'mt-1 text-[11px] '+((idType==='NPWP'?[15,16].includes(nik.length):idType==='NIB'?nik.length===13:nik.length===16&&isValidIndonesianNIKStructure(nik))?'text-emerald-700':'text-amber-700')}>
                  {nik.length}/{idType==='NPWP'?'15–16':idType==='NIB'?13:16} digit · {idType==='KTP'?'NIK dengan struktur valid':idType==='NPWP'?'15 atau 16 digit':'13 digit'}
                </p>}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Tanggal PT Berdiri{merchantFieldStatus(birthDate)}</label>
              <input type="date" value={birthDate} onChange={e=>setBirthDate(e.target.value)} className={merchantInputStyle(birthDate)}/>
            </div>
            {[
              ['outletName','Nama Outlet',customerName,setCustomerName,'text'],
              ['outletType','Level Outlet',merchantProfile.type||'',v=>setMerchantField('type',v),'text'],
              ['businessType','Jenis Usaha',occupation,setOccupation,'text'],
              ['settlementAccount','Nomor Rekening',settlementAccountNumber,v=>setSettlementAccountNumber(v.replace(/\D/g,'').slice(0,13)),'tel'],
              ['accountHolder','Nama Pemilik Rekening',merchantProfile.accountHolder||'',v=>setMerchantField('accountHolder',v),'text'],
              ['outletEmail','Email Outlet',email,setEmail,'email'],
              ['emailStatus','Status Verifikasi Email',merchantProfile.emailStatus||'',v=>setMerchantField('emailStatus',v),'text'],
              ['outletPhone','Nomor Handphone Outlet',phone,setPhone,'tel'],
              ['outletAddress','Alamat Outlet',address,setAddress,'textarea']
            ].map(([field,label,value,setter,type])=>(
              <div key={label}>
                <label className="block text-xs font-bold text-slate-800 mb-1">{label}{merchantFieldStatus(value,false,field==='settlementAccount'&&merchantAccountInvalid)}</label>
                {type==='textarea'?<textarea rows={3} value={value} onChange={e=>setter(e.target.value)} placeholder={label} aria-invalid={field==='settlementAccount'&&merchantAccountInvalid} className={merchantInputStyle(value,false,field==='settlementAccount'&&merchantAccountInvalid)} />:
                <input type={type} value={value} onChange={e=>setter(e.target.value)} placeholder={label} aria-invalid={field==='settlementAccount'&&merchantAccountInvalid} className={merchantInputStyle(value,false,field==='settlementAccount'&&merchantAccountInvalid)} />}
                {field==='settlementAccount'&&merchantAccountInvalid&&<p className="mt-1 text-xs text-red-700">Nomor rekening harus 13 digit.</p>}
                {renderMerchantCandidates([field],value,setter)}
              </div>
            ))}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">ID Outlet / Merchant ID <span className="text-red-600">*</span>{merchantFieldStatus(ocrValue||merchantProfile.mid,true)}</label>
              <input type="text" value={ocrValue||merchantProfile.mid||''} onChange={e=>{
                const v=e.target.value.toUpperCase();
                if(!ocrValue&&merchantProfile.mid){setMerchantField('mid',v);}
                else setOcrValue(v);
              }} placeholder="ID Outlet atau MID" className={merchantInputStyle(ocrValue||merchantProfile.mid,true)+' font-mono font-bold'} />
              {renderMerchantCandidates(ocrValue?['outletId']:merchantProfile.mid?['mid']:['outletId','mid'],ocrValue||merchantProfile.mid||'',(value,key)=>{
                if(key==='mid')setMerchantField('mid',value.toUpperCase());
                else setOcrValue(value.toUpperCase());
              })}
            </div>
          </div>

          {renderMerchantCompleteness()}
          <div className="space-y-2.5">
            <button
              disabled={isScanning}
              onClick={() => handleSave('merchant', 'ready')}
              className="w-full py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-base shadow-sm transition"
            >
              Konfirmasi (Siap Input)
            </button>
            <button
              disabled={isScanning}
              onClick={() => handleSave('merchant', 'draft')}
              className="w-full py-2.5 text-blue-700 font-semibold text-sm hover:bg-blue-50 rounded-xl transition"
            >
              Simpan draf dulu
            </button>
          </div>
        </div>
      )}

      {/* ==================== VIEW: REKAP & EKSPOR (MINIMAL 20 UNTUK BULK LIVIN) ==================== */}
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

          {totalDuplicates > 0 && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2.5 text-xs text-red-800">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <div>
                Ditemukan <b>{totalDuplicates} entri duplikat</b> (No. Rekening / ID Outlet sama). Cek label merah <b>DUPLIKAT</b> di bawah sebelum ekspor.
              </div>
            </div>
          )}

          {/* KARTU EKSPOR EXCEL BULK LIVIN (SYARAT MINIMAL 20 DATA) */}
          <div className={`p-4 rounded-2xl border mb-5 ${isLivinBulkReady ? 'bg-emerald-50/70 border-emerald-300' : 'bg-blue-50/70 border-blue-200'}`}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Smartphone className={`w-4 h-4 ${isLivinBulkReady ? 'text-emerald-700' : 'text-blue-700'}`} />
                Bulk Excel Livin' (Min. 20 Data)
              </span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full text-white ${isLivinBulkReady ? 'bg-emerald-600' : 'bg-blue-700'}`}>
                {livinReadys.length} Siap
              </span>
            </div>

            <p className="text-xs text-slate-600 mb-3 leading-relaxed">
              {isLivinBulkReady ? (
                <>
                  Syarat <b>minimal 20 data terpenuhi</b>! Seluruh <b>{livinReadys.length} data</b> siap diunduh untuk <i>upload bulk</i>.
                </>
              ) : livinReadys.length > 0 ? (
                <>
                  Terkumpul <b>{livinReadys.length}/20 data</b> (kurang <b>{remainingTo20} lagi</b> untuk syarat minimal <i>upload bulk</i>). Gunakan tombol <b>Salin</b> untuk Input Satuan, atau tetap unduh Excel di bawah.
                </>
              ) : (
                <>Belum ada data Livin' berstatus Siap Input.</>
              )}
            </p>

            <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden mb-3.5">
              <div
                className={`h-full transition-all ${isLivinBulkReady ? 'bg-emerald-600' : 'bg-blue-700'}`}
                style={{ width: `${Math.min(100, (livinReadys.length / 20) * 100)}%` }}
              />
            </div>

            <div className="space-y-2">
              <button
                disabled={livinReadys.length === 0 || isExporting}
                onClick={() => handleExportLivin(livinReadys.length, false)}
                className={`w-full py-2.5 px-3 rounded-xl disabled:bg-slate-300 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition ${
                  isLivinBulkReady ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-700 hover:bg-blue-800'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>
                  {livinReadys.length > 0
                    ? `Unduh Excel Bulk (${livinReadys.length} Data)`
                    : 'Unduh Excel Bulk (0 Data)'}
                </span>
              </button>

              <button
                disabled={livinReadys.length === 0 || isExporting}
                onClick={() => handleExportLivin(livinReadys.length, true)}
                className="w-full py-2.5 px-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Download className="w-4 h-4 text-blue-700" />
                <span>
                  {isExporting
                    ? 'Menyiapkan ZIP...'
                    : `Unduh Excel + Foto Bukti ZIP (${livinReadys.length} Data)`}
                </span>
              </button>
            </div>
            {renderBulkDelete('livin')}
          </div>

          {/* KARTU ARSIP & FOTO BUKTI LIVIN' MERCHANT */}
          {merchantReadys.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 mb-5">
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-amber-600" />
                  Arsip & Bukti Foto Merchant ({merchantReadys.length} Siap)
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mb-2.5">
                File Excel terpisah untuk rekap laporan & arsip foto QRIS/Outlet (untuk sistem gunakan tombol <b>Salin</b>).
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={isExporting}
                  onClick={() => handleExportMerchant(false)}
                  className="py-2.5 px-3 rounded-xl bg-white border border-amber-300 hover:bg-amber-50 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-amber-700" /> Rekap Excel
                </button>
                <button
                  disabled={isExporting}
                  onClick={() => handleExportMerchant(true)}
                  className="py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Excel + Foto ZIP
                </button>
              </div>
              {renderBulkDelete('merchant')}
            </div>
          )}

          {/* RINCIAN DATA + TOMBOL SALIN UNTUK LIVIN & MERCHANT */}
          {records.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-slate-800">Rincian Data</h3>
                <span className="text-xs text-slate-500">{records.length} data</span>
              </div>
              <div className="space-y-3 mb-4">
                <div role="group" aria-label="Jenis akuisisi" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                  {[['all','All',records.length],['livin',"Livin'",livinReadys.length+livinDrafts.length],['merchant','Merchant',merchantReadys.length+merchantDrafts.length]].map(([key,label,count])=>(
                    <button key={key} type="button" aria-pressed={recapFilters.tab===key} onClick={()=>changeRecapFilter('tab',key)}
                      className={'rounded-lg py-2 px-1 text-xs font-semibold transition '+(recapFilters.tab===key?'bg-blue-700 text-white shadow-sm':'text-slate-600 hover:bg-white')}>
                      {label} ({count})
                    </button>
                  ))}
                </div>
                <div>
                  <label htmlFor="recap-search" className="sr-only">Cari data akuisisi</label>
                  <input id="recap-search" type="search" autoComplete="off" value={recapFilters.query} onChange={e=>changeRecapFilter('query',e.target.value)} placeholder="Cari nama, rekening, ID Outlet..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"/>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-semibold text-slate-600">Status
                    <select value={recapFilters.status} onChange={e=>changeRecapFilter('status',e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-800">
                      <option value="all">Semua status</option><option value="draft">Draf</option><option value="ready">Siap Input</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-600">Tanggal input
                    <select value={recapFilters.date} onChange={e=>changeRecapFilter('date',e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-800">
                      <option value="all">Semua tanggal</option><option value="today">Hari ini</option><option value="yesterday">Kemarin</option><option value="range">Rentang tanggal</option>
                    </select>
                  </label>
                  {recapFilters.date==='range'&&<>
                    <label className="min-w-0 text-xs font-semibold text-slate-600">Dari
                      <input type="date" value={recapFilters.from} onChange={e=>changeRecapFilter('from',e.target.value)} className="mt-1 min-w-0 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"/>
                    </label>
                    <label className="min-w-0 text-xs font-semibold text-slate-600">Sampai
                      <input type="date" value={recapFilters.to} onChange={e=>changeRecapFilter('to',e.target.value)} className="mt-1 min-w-0 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"/>
                    </label>
                  </>}
                  {recapRangeInvalid&&<p className="col-span-2 text-xs text-red-700">Tanggal akhir tidak boleh sebelum tanggal awal.</p>}
                  {recapFilters.tab==='livin'&&<label className="col-span-2 text-xs font-semibold text-slate-600">Produk Livin'
                    <select value={recapFilters.product} onChange={e=>changeRecapFilter('product',e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-800">
                      <option value="all">Semua produk</option>{recapProducts.map(p=><option key={p} value={p}>{p}</option>)}
                    </select>
                  </label>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">{filteredRecap.length} hasil ditemukan</span>
                  <select aria-label="Urutan data" value={recapFilters.sort} onChange={e=>changeRecapFilter('sort',e.target.value)} className="rounded-lg border border-slate-300 bg-white p-2 text-xs">
                    <option value="new">Terbaru</option><option value="old">Terlama</option><option value="name">Nama A–Z</option>
                  </select>
                  <button type="button" onClick={resetRecapFilters} className="text-xs font-semibold text-blue-700">Reset</button>
                </div>
                <p className="text-[11px] text-slate-500">Filter hanya mengubah tampilan daftar, bukan cakupan ekspor atau hapus batch.</p>
              </div>
              <div className="space-y-2.5">
                {!visibleRecap.length&&<div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">Tidak ada data yang sesuai filter.</div>}
                {visibleRecap.map((item,index) => {
                  const isDup = isRecordDuplicate(item);
                  const showDate=recapFilters.sort!=='name'&&(index===0||recapDay(item.createdAt)!==recapDay(visibleRecap[index-1].createdAt));
                  return (
                    <React.Fragment key={item.id}>
                    {showDate&&<div className="flex items-center gap-2 pt-2 text-xs font-semibold text-slate-500">
                      <span>{recapDateLabel(item.createdAt)}</span><span className="h-px flex-1 bg-slate-200"/>
                    </div>}
                    <div
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${
                        isDup ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div
                        onClick={() => openEditDraft(item)}
                        className="cursor-pointer flex-1 min-w-0"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                              item.type === 'livin'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {item.type === 'livin' ? 'Livin' : 'Merchant'}
                          </span>
                          <span className="font-bold text-sm text-slate-900 truncate">
                            {item.customerName || (item.type === 'livin' ? '(Draf Tanpa Nama)' : '(Draf Usaha)')}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                              item.status === 'ready'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-700'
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
                        <div className="text-xs font-mono text-slate-500 mt-1 truncate">
                          {item.type === 'livin'
                            ? `${maskRecap(item.accountNumber) || 'No Rek kosong'} • ${item.productName || 'Tabungan Now'}`
                            : `${maskRecap(item.outletId || item.merchantId) || 'ID Outlet / MID kosong'}${item.nik ? ' • '+(item.idType||'Identitas')+': '+maskRecap(item.nik) : ''}`}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500">Input: {recapDateLabel(item.createdAt)} · {recapTime(item.createdAt)}</div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => setCopyItem(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-700 text-xs font-semibold flex items-center gap-1 transition"
                          title="Mode Copy-Paste Input Satuan"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin</span>
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    </React.Fragment>
                  );
                })}
                {visibleRecap.length<filteredRecap.length&&<button type="button" onClick={()=>setRecapLimit(n=>n+20)} className="w-full rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-blue-700">Muat lebih banyak ({visibleRecap.length}/{filteredRecap.length})</button>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== MODAL: MODE COPY-PASTE INPUT SATUAN (LIVIN & MERCHANT) ==================== */}
      {copyItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-5 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Input Satuan • {copyItem.type === 'livin' ? "Livin'" : "Livin' Merchant"}
                </h3>
                <p className="text-xs text-slate-500">Klik tombol salin di tiap kolom untuk paste ke sistem</p>
              </div>
              <button
                onClick={() => setCopyItem(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {(copyItem.type === 'livin'
                ? [
                    { label: 'Tipe Identitas *', value: copyItem.idType || 'KTP' },
                    { label: 'Nomor Identitas *', value: copyItem.nik },
                    { label: 'Nama Lengkap *', value: copyItem.customerName },
                    { label: 'No HP *', value: copyItem.phone },
                    { label: 'Jenis Kelamin', value: copyItem.gender },
                    { label: 'Tanggal Lahir', value: formatDisplayDate(copyItem.birthDate) },
                    { label: 'Tempat Lahir', value: copyItem.birthPlace },
                    { label: 'Email', value: copyItem.email },
                    { label: 'Alamat', value: copyItem.address },
                    { label: 'Jenis Pekerjaan', value: copyItem.occupation },
                    { label: 'Key Validation (No. Rek)', value: copyItem.accountNumber },
                    { label: 'Nama Produk', value: copyItem.productName },
                    { label: 'Inisiatif', value: copyItem.initiative },
                  ]
                : [
                    { label: 'Tipe Identitas', value: copyItem.idType },
                    { label: 'Nomor Identitas', value: copyItem.nik },
                    { label: 'Nama Outlet', value: copyItem.customerName },
                    { label: 'Level Outlet', value: copyItem.outletType },
                    { label: 'Jenis Usaha', value: copyItem.occupation },
                    { label: 'Tanggal PT Berdiri', value: formatDisplayDate(copyItem.birthDate) },
                    { label: 'Email Outlet', value: copyItem.email },
                    { label: 'Status Verifikasi Email', value: copyItem.emailVerificationStatus },
                    { label: 'Nomor Handphone Outlet', value: copyItem.phone },
                    { label: 'Alamat Outlet', value: copyItem.address },
                    { label: 'ID Outlet / Merchant ID', value: copyItem.outletId || copyItem.merchantId },
                    { label: 'Nama Pemilik Rekening', value: copyItem.settlementAccountHolder },
                    { label: 'Nomor Rekening', value: copyItem.settlementAccountNumber },
                  ]
              ).map((field) => (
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
                        : 'bg-white border border-slate-300 text-slate-700 hover:border-blue-600 disabled:opacity-40'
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
              Nama Sales (Untuk Arsip Merchant)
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