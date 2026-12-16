import { createWorker } from 'tesseract.js';
import { APP_RELEASE, OCR_ASSET_VERSION, OCR_CACHE_PATH } from './ocrVersion.js';

// 38 Kode Provinsi Resmi Kemendagri / Dukcapil
const KNOWN_PROVINCE_CODES = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21,
  31, 32, 33, 34, 35, 36,
  51, 52, 53,
  61, 62, 63, 64, 65,
  71, 72, 73, 74, 75, 76,
  81, 82,
  91, 92, 93, 94, 95, 96,
]);

// Pemetaan nama provinsi di header KTP ke 2 digit awal NIK
const PROVINCE_NAME_TO_CODE = [
  { pattern: /AC[E3]H/i, code: '11' },
  { pattern: /SUM[AO]T[E3]R[AO]\s*UT[AO]R[AO]|SUMUT/i, code: '12' },
  { pattern: /SUM[AO]T[E3]R[AO]\s*B[AO]R[AO]T|SUMB[AO]R/i, code: '13' },
  { pattern: /K[E3]PU[L1I][AO]U[AO]N\s*R[I1L][AO]U|K[E3]PR[I1L]/i, code: '21' },
  { pattern: /\bR[I1L][AO]U\b/i, code: '14' },
  { pattern: /J[AO]MB[I1L]/i, code: '15' },
  { pattern: /SUM[AO]T[E3]R[AO]\s*S[E3][L1I][AO]T[AO]N|SUMS[E3][L1I]/i, code: '16' },
  { pattern: /B[E3]NGKU[L1I]U/i, code: '17' },
  { pattern: /[L1I][AO]MPUNG/i, code: '18' },
  { pattern: /B[AO]NGK[AO]\s*B[E3][L1I][I1L]TUNG|B[AO]B[E3][L1I]/i, code: '19' },
  { pattern: /J[AO]K[AO]RT[AO]|DKI/i, code: '31' },
  { pattern: /J[AO]W[AO]\s*B[AO]R[AO][TI1]|J[AO]B[AO]R/i, code: '32' },
  { pattern: /J[AO]W[AO]\s*T[E3]NG[AO]H|J[AO]T[E3]NG/i, code: '33' },
  { pattern: /Y[O0]GY[AO]K[AO]RT[AO]/i, code: '34' },
  { pattern: /J[AO]W[AO]\s*T[I1L]MUR|J[AO]T[I1L]M/i, code: '35' },
  { pattern: /B[AO]NT[E3]N/i, code: '36' },
  { pattern: /\bB[AO][L1I][I1L]\b/i, code: '51' },
  { pattern: /NUS[AO]\s*T[E3]NGG[AO]R[AO]\s*B[AO]R[AO]T|\bNTB\b/i, code: '52' },
  { pattern: /NUS[AO]\s*T[E3]NGG[AO]R[AO]\s*T[I1L]MUR|\bNTT\b/i, code: '53' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*B[AO]R[AO]T|K[AO][L1I]B[AO]R/i, code: '61' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*T[E3]NG[AO]H|K[AO][L1I]T[E3]NG/i, code: '62' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*S[E3][L1I][AO]T[AO]N|K[AO][L1I]S[E3][L1I]/i, code: '63' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*T[I1L]MUR|K[AO][L1I]T[I1L]M/i, code: '64' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*UT[AO]R[AO]|K[AO][L1I]T[AO]R[AO]/i, code: '65' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*UT[AO]R[AO]|SU[L1I]UT/i, code: '71' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*T[E3]NG[AO]H|SU[L1I]T[E3]NG/i, code: '72' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*S[E3][L1I][AO]T[AO]N|SU[L1I]S[E3][L1I]/i, code: '73' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*T[E3]NGG[AO]R[AO]|SU[L1I]TR[AO]/i, code: '74' },
  { pattern: /G[O0]R[O0]NT[AO][L1I][O0]/i, code: '75' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*B[AO]R[AO]T|SU[L1I]B[AO]R/i, code: '76' },
  { pattern: /M[AO][L1I]UKU\s*UT[AO]R[AO]|M[AO][L1I]UT/i, code: '82' },
  { pattern: /\bM[AO][L1I]UKU\b/i, code: '81' },
  { pattern: /P[AO]PU[AO]\s*B[AO]R[AO]T\s*D[AO]Y[AO]/i, code: '96' },
  { pattern: /P[AO]PU[AO]\s*B[AO]R[AO]T/i, code: '92' },
  { pattern: /P[AO]PU[AO]\s*S[E3][L1I][AO]T[AO]N/i, code: '93' },
  { pattern: /P[AO]PU[AO]\s*T[E3]NG[AO]H/i, code: '94' },
  { pattern: /P[AO]PU[AO]\s*P[E3]GUNUNG[AO]N/i, code: '95' },
  { pattern: /\bP[AO]PU[AO]\b/i, code: '91' },
];

// Pemetaan Kabupaten / Kota Resmi Kemendagri ke 4 digit awal NIK (PPKK)
const KABUPATEN_KOTA_TO_CODE = [
  // 11 Aceh
  { pattern: /KOTA\s+BANDA\s*ACEH|BANDA\s*ACEH/i, code: '1171' },
  { pattern: /KOTA\s+SABANG|\bSABANG\b/i, code: '1172' },
  { pattern: /KOTA\s+LHOKSEUMAWE|LHOKSEUMAWE/i, code: '1173' },
  { pattern: /KOTA\s+LANGSA|\bLANGSA\b/i, code: '1174' },
  { pattern: /KOTA\s+SUBULUSSALAM|SUBULUSSALAM/i, code: '1175' },
  { pattern: /ACEH\s+SELATAN/i, code: '1101' },
  { pattern: /ACEH\s+TENGGARA/i, code: '1102' },
  { pattern: /ACEH\s+TIMUR/i, code: '1103' },
  { pattern: /ACEH\s+TENGAH/i, code: '1104' },
  { pattern: /ACEH\s+BARAT\s+DAYA/i, code: '1112' },
  { pattern: /ACEH\s+BARAT/i, code: '1105' },
  { pattern: /ACEH\s+BESAR/i, code: '1106' },
  { pattern: /PIDIE\s+JAYA/i, code: '1118' },
  { pattern: /\bPIDIE\b/i, code: '1107' },
  { pattern: /ACEH\s+UTARA/i, code: '1108' },
  { pattern: /SIMEULUE/i, code: '1109' },
  { pattern: /ACEH\s+SINGKIL/i, code: '1110' },
  { pattern: /BIREUEN/i, code: '1111' },
  { pattern: /GAYO\s+LUES/i, code: '1113' },
  { pattern: /ACEH\s+JAYA/i, code: '1114' },
  { pattern: /NAGAN\s+RAYA/i, code: '1115' },
  { pattern: /ACEH\s+TAMIANG/i, code: '1116' },
  { pattern: /BENER\s+MERIAH/i, code: '1117' },

  // 12 Sumatera Utara
  { pattern: /KOTA\s+MEDAN|\bMEDAN\b/i, code: '1271' },
  { pattern: /KOTA\s+PEMATANG\s*SIANTAR|PEMATANG\s*SIANTAR/i, code: '1272' },
  { pattern: /KOTA\s+SIBOLGA|\bSIBOLGA\b/i, code: '1273' },
  { pattern: /KOTA\s+TANJUNG\s*BALAI|TANJUNG\s*BALAI/i, code: '1274' },
  { pattern: /KOTA\s+BINJAI|\bBINJAI\b/i, code: '1275' },
  { pattern: /KOTA\s+TEBING\s*TINGGI|TEBING\s*TINGGI/i, code: '1276' },
  { pattern: /KOTA\s+PADANG\s*SIDEMPUAN|PADANG\s*SIDEMPUAN/i, code: '1277' },
  { pattern: /KOTA\s+GUNUNGSITOLI|GUNUNGSITOLI/i, code: '1278' },
  { pattern: /TAPANULI\s+TENGAH/i, code: '1201' },
  { pattern: /TAPANULI\s+UTARA/i, code: '1202' },
  { pattern: /TAPANULI\s+SELATAN/i, code: '1203' },
  { pattern: /NIAS\s+SELATAN/i, code: '1214' },
  { pattern: /NIAS\s+UTARA/i, code: '1224' },
  { pattern: /NIAS\s+BARAT/i, code: '1225' },
  { pattern: /\bNIAS\b/i, code: '1204' },
  { pattern: /LANGKAT/i, code: '1205' },
  { pattern: /\bKARO\b/i, code: '1206' },
  { pattern: /DELI\s+SERDANG/i, code: '1207' },
  { pattern: /SIMALUNGUN/i, code: '1208' },
  { pattern: /ASAHAN/i, code: '1209' },
  { pattern: /LABUHAN\s*BATU\s+SELATAN/i, code: '1222' },
  { pattern: /LABUHAN\s*BATU\s+UTARA/i, code: '1223' },
  { pattern: /LABUHAN\s*BATU/i, code: '1210' },
  { pattern: /DAIRI/i, code: '1211' },
  { pattern: /\bTOBA\b/i, code: '1212' },
  { pattern: /MANDAILING\s+NATAL/i, code: '1213' },
  { pattern: /PAKPAK\s+BHARAT/i, code: '1215' },
  { pattern: /HUMBANG\s+HASUNDUTAN/i, code: '1216' },
  { pattern: /SAMOSIR/i, code: '1217' },
  { pattern: /SERDANG\s+BEDAGAI/i, code: '1218' },
  { pattern: /BATU\s*BARA/i, code: '1219' },
  { pattern: /PADANG\s+LAWAS\s+UTARA/i, code: '1220' },
  { pattern: /PADANG\s+LAWAS/i, code: '1221' },

  // 13 Sumatera Barat
  { pattern: /KOTA\s+PADANG\s+PANJANG|PADANG\s+PANJANG/i, code: '1374' },
  { pattern: /KOTA\s+PADANG\b|\bPADANG\b/i, code: '1371' },
  { pattern: /KOTA\s+SOLOK/i, code: '1372' },
  { pattern: /KOTA\s+SAWAHLUNTO|SAWAHLUNTO/i, code: '1373' },
  { pattern: /KOTA\s+BUKITTINGGI|BUKITTINGGI/i, code: '1375' },
  { pattern: /KOTA\s+PAYAKUMBUH|PAYAKUMBUH/i, code: '1376' },
  { pattern: /KOTA\s+PARIAMAN/i, code: '1377' },
  { pattern: /PESISIR\s+SELATAN/i, code: '1301' },
  { pattern: /SOLOK\s+SELATAN/i, code: '1311' },
  { pattern: /\bSOLOK\b/i, code: '1302' },
  { pattern: /SIJUNJUNG/i, code: '1303' },
  { pattern: /TANAH\s+DATAR/i, code: '1304' },
  { pattern: /PADANG\s+PARIAMAN/i, code: '1305' },
  { pattern: /\bAGAM\b/i, code: '1306' },
  { pattern: /LIMA\s+PULUH\s+KOTA/i, code: '1307' },
  { pattern: /PASAMAN\s+BARAT/i, code: '1312' },
  { pattern: /\bPASAMAN\b/i, code: '1308' },
  { pattern: /MENTAWAI/i, code: '1309' },
  { pattern: /DHARMASRAYA/i, code: '1310' },

  // 14 Riau & 21 Kepri
  { pattern: /KOTA\s+PEKANBARU|PEKANBARU/i, code: '1471' },
  { pattern: /KOTA\s+DUMAI|\bDUMAI\b/i, code: '1472' },
  { pattern: /KAMPAR/i, code: '1401' },
  { pattern: /INDRAGIRI\s+HULU/i, code: '1402' },
  { pattern: /BENGKALIS/i, code: '1403' },
  { pattern: /INDRAGIRI\s+HILIR/i, code: '1404' },
  { pattern: /PELALAWAN/i, code: '1405' },
  { pattern: /ROKAN\s+HULU/i, code: '1406' },
  { pattern: /ROKAN\s+HILIR/i, code: '1407' },
  { pattern: /\bSIAK\b/i, code: '1408' },
  { pattern: /KUANTAN\s+SINGINGI/i, code: '1409' },
  { pattern: /MERANTI/i, code: '1410' },
  { pattern: /KOTA\s+BATAM|\bBATAM\b/i, code: '2171' },
  { pattern: /KOTA\s+TANJUNG\s*PINANG|TANJUNG\s*PINANG/i, code: '2172' },
  { pattern: /BINTAN/i, code: '2101' },
  { pattern: /KARIMUN/i, code: '2102' },
  { pattern: /NATUNA/i, code: '2103' },
  { pattern: /LINGGA/i, code: '2104' },
  { pattern: /ANAMBAS/i, code: '2105' },

  // 15 Jambi, 16 Sumsel, 17 Bengkulu, 18 Lampung, 19 Babel
  { pattern: /KOTA\s+JAMBI/i, code: '1571' },
  { pattern: /SUNGAI\s+PENUH/i, code: '1572' },
  { pattern: /KERINCI/i, code: '1501' },
  { pattern: /MERANGIN/i, code: '1502' },
  { pattern: /SAROLANGUN/i, code: '1503' },
  { pattern: /BATANG\s*HARI/i, code: '1504' },
  { pattern: /MUARO\s+JAMBI/i, code: '1505' },
  { pattern: /TANJUNG\s+JABUNG\s+BARAT/i, code: '1506' },
  { pattern: /TANJUNG\s+JABUNG\s+TIMUR/i, code: '1507' },
  { pattern: /BUNGO/i, code: '1508' },
  { pattern: /TEBO/i, code: '1509' },
  { pattern: /KOTA\s+PALEMBANG|PALEMBANG/i, code: '1671' },
  { pattern: /PAGAR\s+ALAM/i, code: '1672' },
  { pattern: /LUBUK\s*LINGGAU/i, code: '1673' },
  { pattern: /PRABUMULIH/i, code: '1674' },
  { pattern: /OGAN\s+KOMERING\s+ULU\s+TIMUR/i, code: '1608' },
  { pattern: /OGAN\s+KOMERING\s+ULU\s+SELATAN/i, code: '1609' },
  { pattern: /OGAN\s+KOMERING\s+ULU/i, code: '1601' },
  { pattern: /OGAN\s+KOMERING\s+ILIR/i, code: '1602' },
  { pattern: /MUARA\s+ENIM/i, code: '1603' },
  { pattern: /LAHAT/i, code: '1604' },
  { pattern: /MUSI\s+RAWAS\s+UTARA/i, code: '1613' },
  { pattern: /MUSI\s+RAWAS/i, code: '1605' },
  { pattern: /MUSI\s+BANYUASIN/i, code: '1606' },
  { pattern: /BANYUASIN/i, code: '1607' },
  { pattern: /OGAN\s+ILIR/i, code: '1610' },
  { pattern: /EMPAT\s+LAWANG/i, code: '1611' },
  { pattern: /PENUKAL\s+ABAB/i, code: '1612' },
  { pattern: /KOTA\s+BENGKULU/i, code: '1771' },
  { pattern: /BENGKULU\s+SELATAN/i, code: '1701' },
  { pattern: /REJANG\s+LEBONG/i, code: '1702' },
  { pattern: /BENGKULU\s+UTARA/i, code: '1703' },
  { pattern: /\bKAUR\b/i, code: '1704' },
  { pattern: /SELUMA/i, code: '1705' },
  { pattern: /MUKOMUKO/i, code: '1706' },
  { pattern: /KEPAHIANG/i, code: '1708' },
  { pattern: /BENGKULU\s+TENGAH/i, code: '1709' },
  { pattern: /BANDAR\s+LAMPUNG/i, code: '1871' },
  { pattern: /KOTA\s+METRO|\bMETRO\b/i, code: '1872' },
  { pattern: /LAMPUNG\s+SELATAN/i, code: '1801' },
  { pattern: /LAMPUNG\s+TENGAH/i, code: '1802' },
  { pattern: /LAMPUNG\s+UTARA/i, code: '1803' },
  { pattern: /LAMPUNG\s+BARAT/i, code: '1804' },
  { pattern: /TULANG\s+BAWANG\s+BARAT/i, code: '1812' },
  { pattern: /TULANG\s+BAWANG/i, code: '1805' },
  { pattern: /TANGGAMUS/i, code: '1806' },
  { pattern: /LAMPUNG\s+TIMUR/i, code: '1807' },
  { pattern: /WAY\s+KANAN/i, code: '1808' },
  { pattern: /PESAWARAN/i, code: '1809' },
  { pattern: /PRINGSEWU/i, code: '1810' },
  { pattern: /MESUJI/i, code: '1811' },
  { pattern: /PESISIR\s+BARAT/i, code: '1813' },
  { pattern: /PANGKAL\s*PINANG/i, code: '1971' },
  { pattern: /BANGKA\s+SELATAN/i, code: '1903' },
  { pattern: /BANGKA\s+TENGAH/i, code: '1904' },
  { pattern: /BANGKA\s+BARAT/i, code: '1905' },
  { pattern: /BELITUNG\s+TIMUR/i, code: '1906' },
  { pattern: /BELITUNG/i, code: '1902' },
  { pattern: /KABUPATEN\s+BANGKA|\bBANGKA\b/i, code: '1901' },

  // 31 DKI Jakarta
  { pattern: /KEPULAUAN\s+SERIBU/i, code: '3101' },
  { pattern: /JAKARTA\s+PUSAT/i, code: '3171' },
  { pattern: /JAKARTA\s+UTARA/i, code: '3172' },
  { pattern: /JAKARTA\s+BARAT/i, code: '3173' },
  { pattern: /JAKARTA\s+SELATAN/i, code: '3174' },
  { pattern: /JAKARTA\s+TIMUR/i, code: '3175' },

  // 32 Jawa Barat
  { pattern: /KOTA\s+BOGOR/i, code: '3271' },
  { pattern: /KOTA\s+SUKABUMI/i, code: '3272' },
  { pattern: /KOTA\s+BANDUNG/i, code: '3273' },
  { pattern: /KOTA\s+CIREBON/i, code: '3274' },
  { pattern: /KOTA\s+BEKASI/i, code: '3275' },
  { pattern: /KOTA\s+DEPOK|\bDEPOK\b/i, code: '3276' },
  { pattern: /KOTA\s+CIMAHI|\bCIMAHI\b/i, code: '3277' },
  { pattern: /KOTA\s+TASIKMALAYA/i, code: '3278' },
  { pattern: /KOTA\s+BANJAR/i, code: '3279' },
  { pattern: /BANDUNG\s+BARAT/i, code: '3217' },
  { pattern: /KABUPATEN\s+BOGOR|\bBOGOR\b/i, code: '3201' },
  { pattern: /KABUPATEN\s+SUKABUMI|\bSUKABUMI\b/i, code: '3202' },
  { pattern: /CIANJUR/i, code: '3203' },
  { pattern: /KABUPATEN\s+BANDUNG|\bBANDUNG\b/i, code: '3204' },
  { pattern: /GARUT/i, code: '3205' },
  { pattern: /KABUPATEN\s+TASIKMALAYA|\bTASIKMALAYA\b/i, code: '3206' },
  { pattern: /CIAMIS/i, code: '3207' },
  { pattern: /KUNINGAN/i, code: '3208' },
  { pattern: /KABUPATEN\s+CIREBON|\bCIREBON\b/i, code: '3209' },
  { pattern: /MAJALENGKA/i, code: '3210' },
  { pattern: /SUMEDANG/i, code: '3211' },
  { pattern: /INDRAMAYU/i, code: '3212' },
  { pattern: /SUBANG/i, code: '3213' },
  { pattern: /PURWAKARTA/i, code: '3214' },
  { pattern: /KARAWANG/i, code: '3215' },
  { pattern: /KABUPATEN\s+BEKASI|\bBEKASI\b/i, code: '3216' },
  { pattern: /PANGANDARAN/i, code: '3218' },

  // 33 Jawa Tengah
  { pattern: /KOTA\s+MAGELANG/i, code: '3371' },
  { pattern: /KOTA\s+SURAKARTA|SURAKARTA|\bSOLO\b/i, code: '3372' },
  { pattern: /KOTA\s+SALATIGA|\bSALATIGA\b/i, code: '3373' },
  { pattern: /KOTA\s+SEMARANG/i, code: '3374' },
  { pattern: /KOTA\s+PEKALONGAN/i, code: '3375' },
  { pattern: /KOTA\s+TEGAL/i, code: '3376' },
  { pattern: /CILACAP/i, code: '3301' },
  { pattern: /BANYUMAS/i, code: '3302' },
  { pattern: /PURBALINGGA/i, code: '3303' },
  { pattern: /BANJARNEGARA/i, code: '3304' },
  { pattern: /KEBUMEN/i, code: '3305' },
  { pattern: /PURWOREJO/i, code: '3306' },
  { pattern: /WONOSOBO/i, code: '3307' },
  { pattern: /KABUPATEN\s+MAGELANG|\bMAGELANG\b/i, code: '3308' },
  { pattern: /BOYOLALI/i, code: '3309' },
  { pattern: /KLATEN/i, code: '3310' },
  { pattern: /SUKOHARJO/i, code: '3311' },
  { pattern: /WONOGIRI/i, code: '3312' },
  { pattern: /KARANGANYAR/i, code: '3313' },
  { pattern: /SRAGEN/i, code: '3314' },
  { pattern: /GROBOGAN/i, code: '3315' },
  { pattern: /BLORA/i, code: '3316' },
  { pattern: /REMBANG/i, code: '3317' },
  { pattern: /\bPATI\b/i, code: '3318' },
  { pattern: /KUDUS/i, code: '3319' },
  { pattern: /JEPARA/i, code: '3320' },
  { pattern: /DEMAK/i, code: '3321' },
  { pattern: /KABUPATEN\s+SEMARANG|\bSEMARANG\b/i, code: '3322' },
  { pattern: /TEMANGGUNG/i, code: '3323' },
  { pattern: /KENDAL/i, code: '3324' },
  { pattern: /BATANG/i, code: '3325' },
  { pattern: /KABUPATEN\s+PEKALONGAN|\bPEKALONGAN\b/i, code: '3326' },
  { pattern: /PEMALANG/i, code: '3327' },
  { pattern: /KABUPATEN\s+TEGAL|\bTEGAL\b/i, code: '3328' },
  { pattern: /BREBES/i, code: '3329' },

  // 34 DI Yogyakarta
  { pattern: /KOTA\s+YOGYAKARTA/i, code: '3471' },
  { pattern: /KULON\s+PROGO/i, code: '3401' },
  { pattern: /BANTUL/i, code: '3402' },
  { pattern: /GUNUNG\s*KIDUL/i, code: '3403' },
  { pattern: /SLEMAN/i, code: '3404' },

  // 35 Jawa Timur
  { pattern: /KOTA\s+KEDIRI/i, code: '3571' },
  { pattern: /KOTA\s+BLITAR/i, code: '3572' },
  { pattern: /KOTA\s+MALANG/i, code: '3573' },
  { pattern: /KOTA\s+PROBOLINGGO/i, code: '3574' },
  { pattern: /KOTA\s+PASURUAN/i, code: '3575' },
  { pattern: /KOTA\s+MOJOKERTO/i, code: '3576' },
  { pattern: /KOTA\s+MADIUN/i, code: '3577' },
  { pattern: /KOTA\s+SURABAYA|SURABAYA/i, code: '3578' },
  { pattern: /KOTA\s+BATU|\bBATU\b/i, code: '3579' },
  { pattern: /PACITAN/i, code: '3501' },
  { pattern: /PONOROGO/i, code: '3502' },
  { pattern: /TRENGGALEK/i, code: '3503' },
  { pattern: /TULUNGAGUNG/i, code: '3504' },
  { pattern: /KABUPATEN\s+BLITAR|\bBLITAR\b/i, code: '3505' },
  { pattern: /KABUPATEN\s+KEDIRI|\bKEDIRI\b/i, code: '3506' },
  { pattern: /KABUPATEN\s+MALANG|\bMALANG\b/i, code: '3507' },
  { pattern: /LUMAJANG/i, code: '3508' },
  { pattern: /JEMBER/i, code: '3509' },
  { pattern: /BANYUWANGI/i, code: '3510' },
  { pattern: /BONDOWOSO/i, code: '3511' },
  { pattern: /SITUBONDO/i, code: '3512' },
  { pattern: /KABUPATEN\s+PROBOLINGGO|\bPROBOLINGGO\b/i, code: '3513' },
  { pattern: /KABUPATEN\s+PASURUAN|\bPASURUAN\b/i, code: '3514' },
  { pattern: /SIDOARJO/i, code: '3515' },
  { pattern: /KABUPATEN\s+MOJOKERTO|\bMOJOKERTO\b/i, code: '3516' },
  { pattern: /JOMBANG/i, code: '3517' },
  { pattern: /NGANJUK/i, code: '3518' },
  { pattern: /KABUPATEN\s+MADIUN|\bMADIUN\b/i, code: '3519' },
  { pattern: /MAGETAN/i, code: '3520' },
  { pattern: /NGAWI/i, code: '3521' },
  { pattern: /BOJONEGORO/i, code: '3522' },
  { pattern: /TUBAN/i, code: '3523' },
  { pattern: /LAMONGAN/i, code: '3524' },
  { pattern: /GRESIK/i, code: '3525' },
  { pattern: /BANGKALAN/i, code: '3526' },
  { pattern: /SAMPANG/i, code: '3527' },
  { pattern: /PAMEKASAN/i, code: '3528' },
  { pattern: /SUMENEP/i, code: '3529' },

  // 36 Banten
  { pattern: /TANGERANG\s+SELATAN/i, code: '3674' },
  { pattern: /KOTA\s+TANGERANG/i, code: '3671' },
  { pattern: /KOTA\s+CILEGON|CILEGON/i, code: '3672' },
  { pattern: /KOTA\s+SERANG/i, code: '3673' },
  { pattern: /PANDEGLANG/i, code: '3601' },
  { pattern: /KABUPATEN\s+LEBAK|\bLEBAK\b/i, code: '3602' },
  { pattern: /KABUPATEN\s+TANGERANG|\bTANGERANG\b/i, code: '3603' },
  { pattern: /KABUPATEN\s+SERANG|\bSERANG\b/i, code: '3604' },

  // 51 Bali, 52 NTB, 53 NTT
  { pattern: /KOTA\s+DENPASAR|DENPASAR/i, code: '5171' },
  { pattern: /JEMBRANA/i, code: '5101' },
  { pattern: /TABANAN/i, code: '5102' },
  { pattern: /BADUNG/i, code: '5103' },
  { pattern: /GIANYAR/i, code: '5104' },
  { pattern: /KLUNGKUNG/i, code: '5105' },
  { pattern: /BANGLI/i, code: '5106' },
  { pattern: /KARANGASEM/i, code: '5107' },
  { pattern: /BULELENG/i, code: '5108' },
  { pattern: /KOTA\s+MATARAM|MATARAM/i, code: '5271' },
  { pattern: /KOTA\s+BIMA/i, code: '5272' },
  { pattern: /LOMBOK\s+BARAT/i, code: '5201' },
  { pattern: /LOMBOK\s+TENGAH/i, code: '5202' },
  { pattern: /LOMBOK\s+TIMUR/i, code: '5203' },
  { pattern: /SUMBAWA\s+BARAT/i, code: '5207' },
  { pattern: /SUMBAWA/i, code: '5204' },
  { pattern: /DOMPU/i, code: '5205' },
  { pattern: /KABUPATEN\s+BIMA|\bBIMA\b/i, code: '5206' },
  { pattern: /LOMBOK\s+UTARA/i, code: '5208' },
  { pattern: /KOTA\s+KUPANG/i, code: '5371' },
  { pattern: /KABUPATEN\s+KUPANG|\bKUPANG\b/i, code: '5301' },

  // 61-65 Kalimantan
  { pattern: /KOTA\s+PONTIANAK|PONTIANAK/i, code: '6171' },
  { pattern: /KOTA\s+SINGKAWANG|SINGKAWANG/i, code: '6172' },
  { pattern: /SAMBAS/i, code: '6101' },
  { pattern: /MEMPAWAH/i, code: '6102' },
  { pattern: /SANGGAU/i, code: '6103' },
  { pattern: /KETAPANG/i, code: '6104' },
  { pattern: /SINTANG/i, code: '6105' },
  { pattern: /KAPUAS\s+HULU/i, code: '6106' },
  { pattern: /BENGKAYANG/i, code: '6107' },
  { pattern: /LANDAK/i, code: '6108' },
  { pattern: /SEKADAU/i, code: '6109' },
  { pattern: /MELAWI/i, code: '6110' },
  { pattern: /KAYONG\s+UTARA/i, code: '6111' },
  { pattern: /KUBU\s+RAYA/i, code: '6112' },
  { pattern: /PALANGKA\s*RAYA/i, code: '6271' },
  { pattern: /KOTAWARINGIN\s+BARAT/i, code: '6201' },
  { pattern: /KOTAWARINGIN\s+TIMUR/i, code: '6202' },
  { pattern: /KOTA\s+BANJARMASIN|BANJARMASIN/i, code: '6371' },
  { pattern: /KOTA\s+BANJARBARU|BANJARBARU/i, code: '6372' },
  { pattern: /TANAH\s+LAUT/i, code: '6301' },
  { pattern: /KOTABARU/i, code: '6302' },
  { pattern: /KABUPATEN\s+BANJAR|\bBANJAR\b/i, code: '6303' },
  { pattern: /BARITO\s+KUALA/i, code: '6304' },
  { pattern: /TABALONG/i, code: '6309' },
  { pattern: /TANAH\s+BUMBU/i, code: '6310' },
  { pattern: /KOTA\s+BALIKPAPAN|BALIKPAPAN/i, code: '6471' },
  { pattern: /KOTA\s+SAMARINDA|SAMARINDA/i, code: '6472' },
  { pattern: /KOTA\s+BONTANG|BONTANG/i, code: '6474' },
  { pattern: /PASER/i, code: '6401' },
  { pattern: /KUTAI\s+KARTANEGARA/i, code: '6402' },
  { pattern: /BERAU/i, code: '6403' },
  { pattern: /KUTAI\s+BARAT/i, code: '6407' },
  { pattern: /KUTAI\s+TIMUR/i, code: '6408' },
  { pattern: /PENAJAM\s+PASER\s+UTARA/i, code: '6409' },
  { pattern: /KOTA\s+TARAKAN|TARAKAN/i, code: '6571' },
  { pattern: /BULUNGAN/i, code: '6501' },
  { pattern: /NUNUKAN/i, code: '6503' },

  // 71-76 Sulawesi
  { pattern: /KOTA\s+MANADO|MANADO/i, code: '7171' },
  { pattern: /KOTA\s+BITUNG|BITUNG/i, code: '7172' },
  { pattern: /KOTA\s+TOMOHON|TOMOHON/i, code: '7173' },
  { pattern: /KOTA\s+KOTAMOBAGU|KOTAMOBAGU/i, code: '7174' },
  { pattern: /MINAHASA\s+SELATAN/i, code: '7105' },
  { pattern: /MINAHASA\s+UTARA/i, code: '7106' },
  { pattern: /MINAHASA\s+TENGGARA/i, code: '7107' },
  { pattern: /MINAHASA/i, code: '7102' },
  { pattern: /KOTA\s+PALU|\bPALU\b/i, code: '7271' },
  { pattern: /DONGGALA/i, code: '7203' },
  { pattern: /MOROWALI\s+UTARA/i, code: '7212' },
  { pattern: /MOROWALI/i, code: '7206' },
  { pattern: /KOTA\s+MAKASSAR|MAKASSAR/i, code: '7371' },
  { pattern: /KOTA\s+PAREPARE|PAREPARE/i, code: '7372' },
  { pattern: /KOTA\s+PALOPO|PALOPO/i, code: '7373' },
  { pattern: /GOWA/i, code: '7306' },
  { pattern: /BONE/i, code: '7308' },
  { pattern: /MAROS/i, code: '7309' },
  { pattern: /BULUKUMBA/i, code: '7302' },
  { pattern: /LUWU\s+UTARA/i, code: '7322' },
  { pattern: /LUWU\s+TIMUR/i, code: '7324' },
  { pattern: /\bLUWU\b/i, code: '7317' },
  { pattern: /TANA\s+TORAJA/i, code: '7318' },
  { pattern: /TORAJA\s+UTARA/i, code: '7326' },
  { pattern: /KOTA\s+KENDARI|KENDARI/i, code: '7471' },
  { pattern: /KOTA\s+BAUBAU|BAUBAU/i, code: '7472' },
  { pattern: /KOTA\s+GORONTALO/i, code: '7571' },
  { pattern: /MAMUJU\s+TENGAH/i, code: '7606' },
  { pattern: /MAMUJU/i, code: '7602' },
  { pattern: /POLEWALI\s+MANDAR/i, code: '7604' },

  // 81-82 Maluku & 91-96 Papua
  { pattern: /KOTA\s+AMBON|AMBON/i, code: '8171' },
  { pattern: /KOTA\s+TUAL|\bTUAL\b/i, code: '8172' },
  { pattern: /KOTA\s+TERNATE|TERNATE/i, code: '8271' },
  { pattern: /TIDORE/i, code: '8272' },
  { pattern: /KOTA\s+JAYAPURA/i, code: '9171' },
  { pattern: /KABUPATEN\s+JAYAPURA|\bJAYAPURA\b/i, code: '9103' },
  { pattern: /BIAK\s+NUMFOR/i, code: '9106' },
  { pattern: /MANOKWARI\s+SELATAN/i, code: '9211' },
  { pattern: /MANOKWARI/i, code: '9202' },
  { pattern: /MERAUKE/i, code: '9301' },
  { pattern: /MIMIKA/i, code: '9404' },
  { pattern: /NABIRE/i, code: '9401' },
  { pattern: /JAYAWIJAYA/i, code: '9501' },
  { pattern: /KOTA\s+SORONG/i, code: '9671' },
  { pattern: /KABUPATEN\s+SORONG|\bSORONG\b/i, code: '9601' },
];

// Kamus kata nama baku Indonesia untuk pemisahan & validasi nama asli
const INDONESIAN_NAME_WORDS = new Set([
  'ABDUL', 'ABDULLAH', 'ABU', 'ACHMAD', 'ADAM', 'ADE', 'ADELIA', 'ADI', 'ADINDA', 'ADIT',
  'ADITYA', 'ADNAN', 'ADRIAN', 'ADRIANA', 'AFIF', 'AFIFAH', 'AFRIANI', 'AGUNG', 'AGUS',
  'AGUSTIN', 'AGUSTINA', 'AGUSTINUS', 'AHMAD', 'AINI', 'AINUN', 'AISYAH', 'AJENG', 'AJI',
  'AKBAR', 'AKHMAD', 'ALAM', 'ALAMSYAH', 'ALBERT', 'ALDI', 'ALDO', 'ALEX', 'ALEXANDER',
  'ALFI', 'ALFIAN', 'ALFIYAH', 'ALI', 'ALIF', 'ALIFIA', 'ALINA', 'ALISHA', 'ALMA',
  'ALVIAN', 'ALVIN', 'ALYA', 'AMALIA', 'AMANDA', 'AMELIA', 'AMIN', 'AMINAH', 'AMIR',
  'AMIRUDDIN', 'AMIRUDIN', 'AMRI', 'ANAK', 'ANANDA', 'ANDHIKA', 'ANDI', 'ANDIKA', 'ANDINI',
  'ANDRE', 'ANDREAS', 'ANDRI', 'ANDRIAN', 'ANDRIANI', 'ANDRIANTO', 'ANDRY', 'ANGGA',
  'ANGGI', 'ANGGIA', 'ANGGRAENI', 'ANGGRAINI', 'ANI', 'ANISA', 'ANISAH', 'ANITA', 'ANNISA',
  'ANTON', 'ANTONIUS', 'ANUGERAH', 'ANWAR', 'APRI', 'APRIANI', 'APRILIA', 'APRIYANTO',
  'ARDI', 'ARDIAN', 'ARDIANSYAH', 'ARDIANTO', 'ARI', 'ARIEF', 'ARIF', 'ARIFIN', 'ARINI',
  'ARIS', 'ARISTYA', 'ARIYANTO', 'ARMAN', 'ARNOLD', 'ARUM', 'ARYA', 'ARYANI', 'ARYANTO',
  'ASEP', 'ASIH', 'ASMA', 'ASRI', 'ASTRI', 'ASTRID', 'ASYRAF', 'ATIKA', 'AULIA', 'AYU',
  'AZHAR', 'AZIS', 'AZIZ', 'AZIZAH', 'AZKA', 'AZZAHRA',
  'BACHTIAR', 'BADRUDIN', 'BAGAS', 'BAGUS', 'BAHARUDDIN', 'BAHRUL', 'BAKRI', 'BAMBANG',
  'BANGKIT', 'BASKORO', 'BASRI', 'BASUKI', 'BAYU', 'BELLA', 'BENI', 'BENJAMIN', 'BENNY',
  'BERLIAN', 'BERNARD', 'BETI', 'BIMA', 'BINTANG', 'BOBBY', 'BONAR', 'BONDAN', 'BOY',
  'BRIAN', 'BUDI', 'BUDIANTO', 'BUDIMAN', 'BUNGA', 'BURHAN', 'BURHANUDDIN',
  'CAHYA', 'CAHYADI', 'CAHYANI', 'CAHYANTO', 'CAHYO', 'CAHYONO', 'CANDRA', 'CAROLINA',
  'CECILIA', 'CHAIRUL', 'CHANDRA', 'CHARLIE', 'CHINTYA', 'CHRISTIAN', 'CHRISTINA',
  'CHRISTINE', 'CICI', 'CINDY', 'CITRA', 'CLARA', 'COKORDA', 'CORNELIUS', 'CUT',
  'DADANG', 'DAHLAN', 'DAHLIA', 'DAMAYANTI', 'DANANG', 'DANI', 'DANIEL', 'DANU', 'DARA',
  'DARMA', 'DARMAWAN', 'DARMONO', 'DARWIS', 'DAUD', 'DAVID', 'DEA', 'DEBBY', 'DEDE',
  'DEDI', 'DEDY', 'DELLA', 'DELIMA', 'DENI', 'DENIS', 'DENNY', 'DESAK', 'DESI', 'DESSY',
  'DESTI', 'DESY', 'DEVI', 'DEVITA', 'DEWA', 'DEWI', 'DHANI', 'DHARMA', 'DIAH', 'DIAN',
  'DIANA', 'DICKY', 'DIDI', 'DIDIK', 'DIKA', 'DIMAS', 'DINA', 'DINDA', 'DINI', 'DION',
  'DITA', 'DJOKO', 'DODI', 'DODY', 'DONI', 'DONNY', 'DONY', 'DWI', 'DWIPUTRA', 'DWIPUTRI',
  'DYAH',
  'EDI', 'EDISON', 'EDWARD', 'EDWIN', 'EDY', 'EFENDI', 'EFFENDI', 'EGA', 'EKA', 'EKO',
  'ELIS', 'ELISA', 'ELISABETH', 'ELIZABETH', 'ELLA', 'ELLY', 'ELSA', 'ELVI', 'ELVIRA',
  'EMA', 'EMIL', 'EMILIA', 'EMMA', 'ENDAH', 'ENDANG', 'ENDRA', 'ENDRO', 'ENI', 'ENNY',
  'ERFAN', 'ERIC', 'ERIK', 'ERIKA', 'ERINA', 'ERLAN', 'ERLANGGA', 'ERLINA', 'ERMA',
  'ERNA', 'ERNAWATI', 'ERNI', 'ERVINA', 'ERWIN', 'ESTER', 'ESTHER', 'ESTI', 'EVA', 'EVAN',
  'EVI', 'EVITA',
  'FACHRI', 'FACHRUDIN', 'FADIL', 'FADILAH', 'FADLI', 'FAHMI', 'FAHRUL', 'FAISAL', 'FAIZ',
  'FAIZAL', 'FAJAR', 'FAJRI', 'FAKHRI', 'FARAH', 'FARHAN', 'FARID', 'FARIDA', 'FARIS',
  'FATHUR', 'FATIMAH', 'FATMA', 'FATMAWATI', 'FAUZAN', 'FAUZI', 'FAUZIAH', 'FEBRI',
  'FEBRIAN', 'FEBRIANA', 'FEBRIANI', 'FEBRIANTO', 'FEBRY', 'FELICIA', 'FELIX', 'FENNY',
  'FERDI', 'FERDIAN', 'FERDIANSYAH', 'FERDY', 'FERI', 'FERNANDO', 'FERRY', 'FIKRI',
  'FINA', 'FIRA', 'FIRDA', 'FIRDAUS', 'FIRMAN', 'FIRMANSYAH', 'FITRI', 'FITRIA',
  'FITRIANA', 'FITRIANI', 'FITRIYAH', 'FITRIYANI', 'FRANS', 'FRANSISCA', 'FRANSISKUS',
  'FREDDY', 'FREDY', 'FUAD',
  'GABRIEL', 'GABRIELLA', 'GALANG', 'GALIH', 'GALUH', 'GANI', 'GATOT', 'GEDE', 'GEMA',
  'GEORGE', 'GERRY', 'GHIFARI', 'GILANG', 'GINA', 'GITA', 'GRACE', 'GUGUN', 'GUMELAR',
  'GUNAWAN', 'GUNTUR', 'GUSTI', 'GUSTIAN',
  'HABIB', 'HABIBI', 'HADI', 'HADIANTO', 'HAFID', 'HAFIZ', 'HAFIZH', 'HAIRUL', 'HAJI',
  'HAKIM', 'HALIM', 'HALIMAH', 'HAMDANI', 'HAMID', 'HAMIDAH', 'HAMZAH', 'HANA', 'HANAFI',
  'HANDAYANI', 'HANDOKO', 'HANI', 'HANIF', 'HANIFAH', 'HANUM', 'HARDI', 'HARDIANTO',
  'HARI', 'HARIANTO', 'HARIS', 'HARIYANTO', 'HARRY', 'HARTATI', 'HARTINI', 'HARTONO',
  'HARUN', 'HARYADI', 'HARYANI', 'HARYANTI', 'HARYANTO', 'HARYONO', 'HASAN', 'HASANAH',
  'HASANUDIN', 'HASIBUAN', 'HASIM', 'HENDRA', 'HENDRAWAN', 'HENDRI', 'HENDRIK', 'HENDRO',
  'HENGKY', 'HENI', 'HENNY', 'HENRY', 'HERAWATI', 'HERDIAN', 'HERI', 'HERIANTO',
  'HERLINA', 'HERMAN', 'HERMANSYAH', 'HERMAWAN', 'HERNI', 'HERRY', 'HERU', 'HERY',
  'HERYANTO', 'HESTI', 'HIDAYAT', 'HIDAYATI', 'HIDAYATULLAH', 'HIKMAH', 'HILDA', 'HILMAN',
  'HJ', 'HOTMAN', 'HUDA', 'HUSAIN', 'HUSEN', 'HUSNA', 'HUSNI',
  'IBNU', 'IBRAHIM', 'ICHSAN', 'IDA', 'IDRIS', 'IFAN', 'IHSAN', 'IIN', 'IIS', 'IKA',
  'IKE', 'IKHSAN', 'IKHWAN', 'ILHAM', 'ILYAS', 'IMA', 'IMAM', 'IMAN', 'IMANUEL', 'IMELDA',
  'IMRAN', 'IMRON', 'INA', 'INAYAH', 'INDAH', 'INDRA', 'INDRAWAN', 'INDRI', 'INDRIANA',
  'INDRIANI', 'INDRIYANI', 'INEZ', 'INGGRID', 'INTAN', 'IQBAL', 'IRA', 'IRAWAN', 'IRAWATI',
  'IRENE', 'IRFAN', 'IRMA', 'IRMAWATI', 'IRVAN', 'IRWAN', 'IRWANSYAH', 'IRWANTO', 'ISA',
  'ISHAK', 'ISKANDAR', 'ISMAIL', 'ISMI', 'ISNAINI', 'ISTI', 'ISTIQOMAH', 'ITA', 'IVAN',
  'IVANA', 'IWAN', 'IZZAH',
  'JAENAL', 'JAENUDIN', 'JAFAR', 'JAKA', 'JAMAL', 'JAMALUDIN', 'JAMIL', 'JAMILAH',
  'JANUAR', 'JATI', 'JAYA', 'JAYANTI', 'JEFRI', 'JENI', 'JENNY', 'JERRY', 'JESSICA',
  'JIHAN', 'JIMMY', 'JOHAN', 'JOHANES', 'JOHANNES', 'JOKO', 'JONATHAN', 'JONI', 'JOSE',
  'JOSEPH', 'JOSHUA', 'JUANDA', 'JUARIYAH', 'JULI', 'JULIA', 'JULIAN', 'JULIANA',
  'JULIANI', 'JULIANTO', 'JULIUS', 'JUMADI', 'JUMIATI', 'JUNAEDI', 'JUNAIDI', 'JUNI',
  'JUNIAR', 'JUNITA', 'JUSUF',
  'KADEK', 'KAMAL', 'KAMALUDIN', 'KAMILA', 'KARIM', 'KARINA', 'KARLINA', 'KARMILA',
  'KARTIKA', 'KARTINI', 'KASIM', 'KASMIR', 'KEISHA', 'KEMAL', 'KENNY', 'KENTUT', 'KETUT',
  'KEVIN', 'KHAERUL', 'KHAIRUL', 'KHAIRUNNISA', 'KHALID', 'KHARISMA', 'KHODIJAH', 'KHOLIL',
  'KHUSNUL', 'KIKI', 'KIRANA', 'KOKO', 'KOMANG', 'KOMARIAH', 'KOMARUDIN', 'KOSASIH',
  'KRIS', 'KRISNA', 'KRISTIAN', 'KRISTINA', 'KURNIA', 'KURNIASIH', 'KURNIAWAN',
  'KURNIAWATI', 'KUSUMA', 'KUSUMAWARDANI', 'KUSWANTO',
  'LAELA', 'LAILA', 'LAILATUL', 'LAKSMI', 'LASMI', 'LATIF', 'LATIFAH', 'LAURA', 'LENI',
  'LENNY', 'LEO', 'LEONARD', 'LESTARI', 'LIA', 'LIANA', 'LIDYA', 'LILI', 'LILIK', 'LILIS',
  'LINA', 'LINDA', 'LINDAWATI', 'LINTANG', 'LISA', 'LISNA', 'LISNAWATI', 'LISTIAWATI',
  'LUCIA', 'LUCKY', 'LUH', 'LUKAS', 'LUKMAN', 'LULU', 'LUQMAN', 'LUSI', 'LUSIANA',
  'LUTFAN', 'LUTFI', 'LUTHFI', 'LUTHFIYAH',
  'MADE', 'MAEMUNAH', 'MAGDALENA', 'MAHARANI', 'MAHENDRA', 'MAHFUD', 'MAHMUD',
  'MAHMUDAH', 'MAIMUNAH', 'MAISAROH', 'MALIK', 'MAMAN', 'MANSUR', 'MARDIANA', 'MARDIANTO',
  'MARGARETHA', 'MARIA', 'MARIAM', 'MARIANA', 'MARINA', 'MARIO', 'MARIYAM', 'MARIYATI',
  'MARLINA', 'MARSA', 'MARSHANDA', 'MARTA', 'MARTHA', 'MARTIN', 'MARTINA', 'MARTINUS',
  'MARWAN', 'MARYAM', 'MARYANI', 'MARYATI', 'MASITOH', 'MATHEUS', 'MATTHEW', 'MAULANA',
  'MAULIDA', 'MAULIDIA', 'MAWAR', 'MAYA', 'MAYANG', 'MAYASARI', 'MEGA', 'MEGAWATI', 'MEI',
  'MEILANI', 'MEILINA', 'MEISYA', 'MELA', 'MELANI', 'MELATI', 'MELI', 'MELIANA', 'MELINDA',
  'MELISA', 'MELLY', 'MERRY', 'META', 'MIA', 'MICHAEL', 'MIFTAH', 'MIFTAHUL', 'MIKAEL',
  'MILA', 'MIRA', 'MIRANDA', 'MIRNA', 'MISBAH', 'MOCH', 'MOCHAMAD', 'MOCHAMMAD', 'MOH',
  'MOHAMAD', 'MOHAMMAD', 'MONA', 'MONICA', 'MONIKA', 'MUCHTAR', 'MUH', 'MUHAJIR',
  'MUHAMAD', 'MUHAMMAD', 'MUHSIN', 'MUJIONO', 'MUKHLIS', 'MUKTI', 'MULIA', 'MULYADI',
  'MULYANA', 'MULYANI', 'MULYONO', 'MUNAWAROH', 'MUNIR', 'MURNI', 'MURTI', 'MUSA',
  'MUSTAFA', 'MUSTIKA', 'MUSTOFA', 'MUTIA', 'MUTIARA', 'MUZAKKI',
  'NABIL', 'NABILA', 'NABILAH', 'NADA', 'NADIA', 'NADINE', 'NADYA', 'NAFISAH', 'NAJWA',
  'NANA', 'NANANG', 'NANDA', 'NANDANG', 'NANI', 'NANIK', 'NASRUL', 'NASRULLAH', 'NASUTION',
  'NATALIA', 'NATASHA', 'NAUFAL', 'NAZWA', 'NELA', 'NELLY', 'NENENG', 'NENGSIH', 'NENI',
  'NETI', 'NGURAH', 'NI', 'NIA', 'NICHOLAS', 'NICO', 'NIKEN', 'NIKMAH', 'NILA', 'NINA',
  'NINGRUM', 'NINGSIH', 'NISA', 'NISRINA', 'NITA', 'NOER', 'NOOR', 'NORA', 'NOVA', 'NOVI',
  'NOVIA', 'NOVIANA', 'NOVIANTI', 'NOVITA', 'NOVITASARI', 'NUGRAHA', 'NUGROHO', 'NUNUNG',
  'NUR', 'NURAENI', 'NURAINI', 'NURDIN', 'NURFADILAH', 'NURHALIMAH', 'NURHALIZA',
  'NURHASANAH', 'NURHAYATI', 'NURHIDAYAH', 'NURHIDAYAT', 'NURJANAH', 'NURLAELA',
  'NURLAILA', 'NURMA', 'NURMALASARI', 'NURUL', 'NYOMAN',
  'OCTAVIA', 'OCTAVIANI', 'OKTA', 'OKTAVIA', 'OKTAVIAN', 'OKTAVIANA', 'OKTAVIANI',
  'OKTAVIANUS', 'OLIVIA', 'OMAR', 'ONGKY', 'OSCAR', 'OTONG',
  'PAIJEM', 'PAINO', 'PAMUNGKAS', 'PANDU', 'PANGESTU', 'PANJI', 'PARAMITA', 'PARDEDE',
  'PARIYEM', 'PARMIN', 'PARTINI', 'PARWOTO', 'PATRICIA', 'PAUL', 'PAULUS', 'PEBRIANI',
  'PERMATA', 'PERMATASARI', 'PETER', 'PETRUS', 'PIETER', 'PIPIT', 'PONIJAN', 'PONIRAH',
  'POPPY', 'PRABOWO', 'PRADANA', 'PRADIPTA', 'PRAMONO', 'PRAMUDYA', 'PRASETIA', 'PRASETIO',
  'PRASETYA', 'PRASETYAWAN', 'PRASETYO', 'PRATAMA', 'PRATIWI', 'PRAYOGA', 'PRAYOGI',
  'PRILIA', 'PRIMA', 'PRISCILLA', 'PUJA', 'PUJI', 'PUJIASTUTI', 'PUPUT', 'PURBA',
  'PURNAMA', 'PURNAMASARI', 'PURNOMO', 'PURWANTI', 'PURWANTO', 'PUSPA', 'PUSPITA',
  'PUSPITASARI', 'PUTRA', 'PUTRI', 'PUTU',
  'QOMARIAH',
  'RACHMAN', 'RACHMAT', 'RACHMAWATI', 'RADEN', 'RADITYA', 'RAFA', 'RAFAEL', 'RAFFI',
  'RAFI', 'RAFIKA', 'RAFLI', 'RAGIL', 'RAHAYU', 'RAHMA', 'RAHMAD', 'RAHMADI', 'RAHMAN',
  'RAHMAT', 'RAHMAWATI', 'RAIHAN', 'RAISA', 'RAJA', 'RAKA', 'RAMA', 'RAMADAN', 'RAMADHAN',
  'RAMADHANI', 'RAMDAN', 'RAMDANI', 'RAMLAN', 'RANDI', 'RANDY', 'RANI', 'RANTI', 'RASID',
  'RASYID', 'RATIH', 'RATNA', 'RATNASARI', 'RAYA', 'RAYHAN', 'RAYMOND', 'REBECCA',
  'REGINA', 'RENDI', 'RENDRA', 'RENDY', 'RENI', 'RENITA', 'RENNY', 'RESKI', 'RESTI',
  'RESTU', 'RETNO', 'REVA', 'REVI', 'REYHAN', 'REZA', 'RIA', 'RIAN', 'RIANA', 'RIANI',
  'RIANTO', 'RICHARD', 'RICKY', 'RICO', 'RIDA', 'RIDHO', 'RIDWAN', 'RIFAI', 'RIFKI',
  'RIFKY', 'RIFQI', 'RIKA', 'RIKI', 'RIKO', 'RINA', 'RINALDI', 'RINI', 'RIO', 'RIRIN',
  'RISA', 'RISKA', 'RISKI', 'RISMA', 'RISMAWATI', 'RISTANTO', 'RITA', 'RIVALDI', 'RIYADI',
  'RIYAN', 'RIYANI', 'RIYANTO', 'RIZA', 'RIZAL', 'RIZKA', 'RIZKI', 'RIZKIA', 'RIZKY',
  'ROBBY', 'ROBERT', 'ROBI', 'ROBIATUL', 'ROCHMAN', 'ROCHMAT', 'RODIAH', 'ROHANI',
  'ROHIM', 'ROHIMAH', 'ROHMAN', 'ROHMAT', 'ROHMI', 'ROKAYAH', 'ROMADHON',
  'RONALD', 'RONI', 'ROSA', 'ROSALINA', 'ROSDIANA', 'ROSI', 'ROSID', 'ROSIDA', 'ROSITA',
  'ROSLINA', 'ROSMALA', 'ROSTINI', 'ROY', 'RUBEN', 'RUDI', 'RUDIANTO', 'RUDY', 'RUKMANA',
  'RUKMINI', 'RULI', 'RULLY', 'RUMI', 'RUSDI', 'RUSLAN', 'RUSLI', 'RUSMAN', 'RUSTAM',
  'RUTH', 'RYAN',
  'SABRINA', 'SADIKIN', 'SAEPUDIN', 'SAEPUL', 'SAFIRA', 'SAFITRI', 'SAHRUL', 'SAID',
  'SAIDAN', 'SAIFUL', 'SAIFULLAH', 'SAKTI', 'SALAM', 'SALAMAH', 'SALEH', 'SALIM', 'SALMA',
  'SALMAN', 'SALSABILA', 'SAMUEL', 'SAMSUL', 'SANDI', 'SANDRA', 'SANDY', 'SANI', 'SANJAYA',
  'SANTI', 'SANTIKA', 'SANTOSO', 'SAPUTRA', 'SAPUTRI', 'SARAH', 'SARI', 'SARIPUDIN',
  'SARTIKA', 'SASMITA', 'SATRIA', 'SATRIO', 'SEKAR', 'SELAMET', 'SELVI', 'SELVIA',
  'SELVIANA', 'SEPTI', 'SEPTIAN', 'SEPTIANA', 'SEPTIANI', 'SEPTIANTO', 'SETIA', 'SETIADI',
  'SETIAWAN', 'SETIAWATI', 'SETYO', 'SETYOWATI', 'SHAFIRA', 'SHAHAB', 'SHANIA', 'SHEILA',
  'SHERLY', 'SHINTA', 'SHINTIA', 'SIDIK', 'SIGIT', 'SILVA', 'SILVI', 'SILVIA', 'SILVIANA',
  'SIMON', 'SINAGA', 'SINTA', 'SINTIA', 'SISCA', 'SISKA', 'SISWANTO', 'SITI', 'SLAMET',
  'SOFI', 'SOFIA', 'SOFIAN', 'SOFYAN', 'SOLEH', 'SOLEHA', 'SOLEHAH', 'SOLIHIN', 'SONI',
  'SONIA', 'SONNY', 'SONY', 'SRI', 'STEFANI', 'STEFANUS', 'STELLA', 'STEPHANIE', 'STEPHEN',
  'STEVEN', 'SUARDI', 'SUCI', 'SUCIATI', 'SUDARMAN', 'SUDARSO', 'SUDARSONO', 'SUDRAJAT',
  'SUGENG', 'SUGIARTO', 'SUGIHARTO', 'SUGIONO', 'SUHADA', 'SUHARDI', 'SUHARNO', 'SUHARTI',
  'SUHARTO', 'SUHENDRA', 'SUHENDRI', 'SUHERMAN', 'SUKARNO', 'SUKMA', 'SUKMAWATI',
  'SULAEMAN', 'SULAIMAN', 'SULASTRI', 'SULIS', 'SULISTIAWATI', 'SULISTYO', 'SULISTYONO',
  'SUMARNI', 'SUMARNO', 'SUMARTINI', 'SUMARTO', 'SUMIATI', 'SUNARDI', 'SUNARNO', 'SUNARTI',
  'SUNARTO', 'SUPARDI', 'SUPARMAN', 'SUPRIADI', 'SUPRIATNA', 'SUPRIYADI', 'SUPRIYANTI',
  'SUPRIYANTO', 'SUPRIYONO', 'SURAHMAN', 'SURATMAN', 'SURYA', 'SURYADI', 'SURYANA',
  'SURYANI', 'SURYANTO', 'SUSAN', 'SUSANA', 'SUSANTI', 'SUSANTO', 'SUSI', 'SUSILAWATI',
  'SUSILO', 'SUSILOWATI', 'SUTANTO', 'SUTARNO', 'SUTISNA', 'SUTRISNO', 'SUWANDI',
  'SUWARNO', 'SUYONO', 'SYAFAAT', 'SYAFIQ', 'SYAFRUDDIN', 'SYAFRUDIN', 'SYAH',
  'SYAHPUTRA', 'SYAHPUTRI', 'SYAHRUL', 'SYAIFUL', 'SYAMSUDIN', 'SYAMSUL', 'SYARIF',
  'SYARIFAH', 'SYARIFUDDIN', 'SYARIFUDIN', 'SYIFA',
  'TAMARA', 'TANIA', 'TANJUNG', 'TANTI', 'TARI', 'TARIGAN', 'TASYA', 'TATANG', 'TATI',
  'TAUFIK', 'TAUFIQ', 'TAUFIQURRAHMAN', 'TEDDY', 'TEDI', 'TEGUH', 'TESSA', 'THALIA',
  'THERESIA', 'THOMAS', 'TIA', 'TIARA', 'TIKA', 'TIMOTHY', 'TINA', 'TINI', 'TIO', 'TIRTA',
  'TITA', 'TITI', 'TITIK', 'TITIN', 'TITUS', 'TOHA', 'TOMI', 'TOMMY', 'TONI', 'TONO',
  'TONY', 'TRI', 'TRIANA', 'TRIANI', 'TRISNA', 'TRISNAWATI', 'TRY', 'TUBAGUS', 'TUTI',
  'TUTIK', 'TYAS',
  'UJANG', 'ULFA', 'ULFAH', 'ULYA', 'UMAR', 'UMI', 'UMMI', 'USMAN', 'UTAMA', 'UTAMI',
  'UTOMO',
  'VALENTINO', 'VANESSA', 'VENNY', 'VERA', 'VERONICA', 'VERONIKA', 'VICKY', 'VICTOR',
  'VICTORIA', 'VIDYA', 'VIKA', 'VINA', 'VINCENT', 'VIONA', 'VITA', 'VIVI', 'VIVIAN',
  'WAHID', 'WAHYU', 'WAHYUDI', 'WAHYUNI', 'WAHYUNINGSIH', 'WANDA', 'WARDANI', 'WATI',
  'WAWAN', 'WAYAN', 'WENDY', 'WENNY', 'WIBISONO', 'WIBOWO', 'WIDI', 'WIDIA', 'WIDIASTUTI',
  'WIDODO', 'WIDYA', 'WIDYASTUTI', 'WIJAYA', 'WIJAYANTI', 'WIJAYANTO', 'WILDAN',
  'WILLIAM', 'WILLY', 'WINARNI', 'WINARNO', 'WINARSIH', 'WINARTI', 'WINDA', 'WINDI',
  'WINDY', 'WIRA', 'WIRAWAN', 'WISNU', 'WIWI', 'WIWIK', 'WIWIN', 'WULAN', 'WULANDARI',
  'YAHYA', 'YANA', 'YANI', 'YANTI', 'YANTO', 'YANUAR', 'YASMIN', 'YAYAN', 'YAYUK', 'YENI',
  'YENNY', 'YESSI', 'YESSY', 'YOGA', 'YOGI', 'YOHANA', 'YOHANES', 'YOHANNA', 'YOLANDA',
  'YOSEF', 'YOSEPH', 'YOSI', 'YUDHA', 'YUDHI', 'YUDI', 'YUDISTIRA', 'YULI', 'YULIA',
  'YULIANA', 'YULIANI', 'YULIANTI', 'YULIANTO', 'YULIUS', 'YUNI', 'YUNIAR', 'YUNIARTI',
  'YUNITA', 'YUSUF',
  'ZAHRA', 'ZAINAL', 'ZAINUDDIN', 'ZAINUDIN', 'ZAKARIA', 'ZAKI', 'ZAKIA', 'ZULFA',
  'ZULFIKAR', 'ZULKARNAIN',
].map((w) => w.toUpperCase()));

// Daftar baku pekerjaan e-KTP Dukcapil
const STANDARD_KTP_OCCUPATIONS = [
  { pattern: /PELAJAR\s*[/\\|1lI-]?\s*MAHASISWA/i, label: 'PELAJAR/MAHASISWA' },
  { pattern: /BELUM\s*[/\\|1lI-]?\s*TIDAK\s*BEKERJA/i, label: 'BELUM/TIDAK BEKERJA' },
  { pattern: /MENGURUS\s*RUMAH\s*TANGGA/i, label: 'MENGURUS RUMAH TANGGA' },
  { pattern: /KARYAWAN\s*SWASTA/i, label: 'KARYAWAN SWASTA' },
  { pattern: /KARYAWAN\s*BUMN/i, label: 'KARYAWAN BUMN' },
  { pattern: /KARYAWAN\s*BUMD/i, label: 'KARYAWAN BUMD' },
  { pattern: /KARYAWAN\s*HONORER/i, label: 'KARYAWAN HONORER' },
  { pattern: /PEGAWAI\s*NEGERI\s*SIPIL|\bPNS\b/i, label: 'PEGAWAI NEGERI SIPIL' },
  { pattern: /TENTARA\s*NASIONAL\s*INDONESIA|\bTNI\b/i, label: 'TENTARA NASIONAL INDONESIA' },
  { pattern: /KEPOLISIAN\s*RI|\bPOLRI\b/i, label: 'KEPOLISIAN RI' },
  { pattern: /BURUH\s*HARIAN\s*LEPAS/i, label: 'BURUH HARIAN LEPAS' },
  { pattern: /BURUH\s*TANI\s*[/\\|1lI-]?\s*PERKEBUNAN/i, label: 'BURUH TANI/PERKEBUNAN' },
  { pattern: /PETANI\s*[/\\|1lI-]?\s*PEKEBUN/i, label: 'PETANI/PEKEBUN' },
  { pattern: /NELAYAN\s*[/\\|1lI-]?\s*PERIKANAN/i, label: 'NELAYAN/PERIKANAN' },
  { pattern: /WIRASWASTA/i, label: 'WIRASWASTA' },
  { pattern: /PEDAGANG/i, label: 'PEDAGANG' },
  { pattern: /PENSIUNAN/i, label: 'PENSIUNAN' },
  { pattern: /\bGURU\b/i, label: 'GURU' },
  { pattern: /\bDOSEN\b/i, label: 'DOSEN' },
  { pattern: /\bDOKTER\b/i, label: 'DOKTER' },
  { pattern: /\bPERAWAT\b/i, label: 'PERAWAT' },
  { pattern: /\bBIDAN\b/i, label: 'BIDAN' },
  { pattern: /\bAPOTEKER\b/i, label: 'APOTEKER' },
  { pattern: /\bSOPIR\b/i, label: 'SOPIR' },
  { pattern: /\bMEKANIK\b/i, label: 'MEKANIK' },
  { pattern: /TUKANG\s*JAHIT/i, label: 'TUKANG JAHIT' },
  { pattern: /TUKANG\s*KAYU/i, label: 'TUKANG KAYU' },
  { pattern: /TUKANG\s*BATU/i, label: 'TUKANG BATU' },
  { pattern: /TUKANG\s*LAS/i, label: 'TUKANG LAS/PANDAI BESI' },
  { pattern: /\bPENDETA\b/i, label: 'PENDETA' },
  { pattern: /\bUSTADZ\b/i, label: 'USTADZ/MUBALIGH' },
  { pattern: /\bSENIMAN\b/i, label: 'SENIMAN' },
  { pattern: /\bWARTAWAN\b/i, label: 'WARTAWAN' },
  { pattern: /\bAKUNTAN\b/i, label: 'AKUNTAN' },
  { pattern: /\bKONSULTAN\b/i, label: 'KONSULTAN' },
  { pattern: /\bARSITEK\b/i, label: 'ARSITEK' },
  { pattern: /\bNOTARIS\b/i, label: 'NOTARIS' },
  { pattern: /\bPENGACARA\b/i, label: 'PENGACARA' },
];

function gaussianSmooth3x3(gray, width, height) {
  const out = new Uint8ClampedArray(gray.length);
  for (let y = 0; y < height; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(width - 1, x + 1);

      const sum =
        gray[ym * width + xm] * 1 +
        gray[ym * width + x] * 2 +
        gray[ym * width + xp] * 1 +
        gray[y * width + xm] * 2 +
        gray[y * width + x] * 4 +
        gray[y * width + xp] * 2 +
        gray[yp * width + xm] * 1 +
        gray[yp * width + x] * 2 +
        gray[yp * width + xp] * 1;

      out[y * width + x] = sum >> 4;
    }
  }
  return out;
}

function unsharpMaskGray(gray, width, height, amount = 0.65) {
  const blurred = gaussianSmooth3x3(gray, width, height);
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const sharpened = gray[i] + amount * (gray[i] - blurred[i]);
    out[i] = Math.max(0, Math.min(255, Math.round(sharpened)));
  }
  return out;
}

function dilateBlack1px(binary, width, height) {
  const out = new Uint8ClampedArray(binary);
  for (let y = 1; y < height - 1; y++) {
    const off = y * width;
    for (let x = 1; x < width - 1; x++) {
      if (
        binary[off + x] === 0 ||
        binary[off + x - 1] === 0 ||
        binary[off + x + 1] === 0 ||
        binary[off - width + x] === 0 ||
        binary[off + width + x] === 0
      ) {
        out[off + x] = 0;
      }
    }
  }
  return out;
}

function normalizeIlluminationFlatField(grayArray, width, height, radius = 32) {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += grayArray[y * width + x];
      integral[(y + 1) * (width + 1) + (x + 1)] =
        integral[y * (width + 1) + (x + 1)] + rowSum;
    }
  }

  const output = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (width + 1) + (x2 + 1)] -
        integral[y1 * (width + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (width + 1) + x1] +
        integral[y1 * (width + 1) + x1];

      const localMean = Math.max(40, sum / count);
      const normalized = (grayArray[y * width + x] / localMean) * 248;
      output[y * width + x] = Math.max(0, Math.min(255, Math.round(normalized)));
    }
  }
  return output;
}

function applyOtsuThreshold(grayArray, bias = 8) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < grayArray.length; i++) {
    hist[grayArray[i]]++;
  }

  const total = grayArray.length;
  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = 0;
  let threshold = 160;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);

    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      threshold = t;
    }
  }

  const adjustedThreshold = Math.min(238, Math.max(40, threshold + bias));
  const out = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    out[i] = grayArray[i] < adjustedThreshold ? 0 : 255;
  }
  return out;
}

function applyLocalRectOtsu(grayArray, width, x0, y0, x1, y1, bias = 0) {
  const hist = new Uint32Array(256);
  let total = 0;
  for (let y = y0; y <= y1; y++) {
    const rowOff = y * width;
    for (let x = x0; x <= x1; x++) {
      hist[grayArray[rowOff + x]]++;
      total++;
    }
  }
  if (total === 0) return 155;

  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = 0;
  let threshold = 155;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);

    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      threshold = t;
    }
  }

  return Math.min(235, Math.max(45, threshold + bias));
}

function applyLocalAdaptiveThreshold(grayArray, width, height, radius = 22, offset = 6, invert = true) {
  const integral = new Float64Array((width + 1) * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += grayArray[y * width + x];
      integral[(y + 1) * (width + 1) + (x + 1)] =
        integral[y * (width + 1) + (x + 1)] + rowSum;
    }
  }

  const output = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);

      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (width + 1) + (x2 + 1)] -
        integral[y1 * (width + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (width + 1) + x1] +
        integral[y1 * (width + 1) + x1];

      const localMean = sum / count;
      const pixel = grayArray[y * width + x];

      if (invert) {
        output[y * width + x] = pixel > localMean + offset ? 0 : 255;
      } else {
        output[y * width + x] = pixel < localMean - offset ? 0 : 255;
      }
    }
  }

  return output;
}

function normalizeLocalBackground(grayArray, width, height, radius = 28) {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += grayArray[y * width + x];
      integral[(y + 1) * (width + 1) + (x + 1)] =
        integral[y * (width + 1) + (x + 1)] + rowSum;
    }
  }

  const output = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (width + 1) + (x2 + 1)] -
        integral[y1 * (width + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (width + 1) + x1] +
        integral[y1 * (width + 1) + x1];

      const localMean = sum / count;
      const diff = grayArray[y * width + x] - localMean;
      const val = 255 - Math.max(0, Math.min(255, Math.round(diff * 4.5)));
      output[y * width + x] = val;
    }
  }
  return output;
}

function stretchContrast(gray, lowPct = 0.008, highPct = 0.86) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) {
    hist[gray[i]]++;
  }

  const total = gray.length;
  const lowTarget = Math.floor(total * lowPct);
  const highTarget = Math.floor(total * highPct);

  let cum = 0;
  let minVal = 0;
  for (let i = 0; i < 256; i++) {
    cum += hist[i];
    if (cum >= lowTarget) {
      minVal = i;
      break;
    }
  }

  cum = 0;
  let maxVal = 255;
  for (let i = 0; i < 256; i++) {
    cum += hist[i];
    if (cum >= highTarget) {
      maxVal = i;
      break;
    }
  }

  const range = Math.max(1, maxVal - minVal);
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const scaled = ((gray[i] - minVal) * 255) / range;
    out[i] = Math.max(0, Math.min(255, Math.round(scaled)));
  }
  return out;
}

function locateIsolatedNikDigitsBox(leftStretched, width, height) {
  if (!leftStretched || width < 400 || height < 200) return null;

  const sharp = unsharpMaskGray(leftStretched, width, height, 0.65);
  const yMin = Math.floor(height * 0.115);
  const yMax = Math.floor(height * 0.25);
  const xMin = Math.floor(width * 0.02);
  const xMax = width - 4;

  const thresh = applyLocalRectOtsu(sharp, width, xMin, yMin, xMax, yMax, -4);
  const binary = new Uint8ClampedArray(width * height);
  for (let y = yMin; y <= yMax; y++) {
    const off = y * width;
    for (let x = xMin; x <= xMax; x++) {
      binary[off + x] = sharp[off + x] < thresh ? 0 : 255;
    }
  }

  const minRowInk = Math.max(20, Math.round((xMax - xMin) * 0.06));
  const bands = [];
  let startY = -1;
  for (let y = yMin; y <= yMax; y++) {
    let cnt = 0;
    for (let x = xMin; x <= xMax; x++) {
      if (binary[y * width + x] === 0) cnt++;
    }
    if (cnt >= minRowInk) {
      if (startY === -1) startY = y;
    } else if (startY !== -1) {
      if (y - startY >= 12) bands.push([startY, y - 1]);
      startY = -1;
    }
  }
  if (startY !== -1 && yMax - startY >= 12) bands.push([startY, yMax]);

  let bestBox = null;
  let bestScore = -999;

  for (const [by0, by1] of bands) {
    const bH = by1 - by0 + 1;
    if (bH < 12 || bH > 85) continue;

    const minColInk = Math.max(3, Math.round(bH * 0.20));
    const runs = [];
    let rStart = -1;
    for (let x = xMin; x <= xMax; x++) {
      let cnt = 0;
      for (let y = by0; y <= by1; y++) {
        if (binary[y * width + x] === 0) cnt++;
      }
      if (cnt >= minColInk) {
        if (rStart === -1) rStart = x;
      } else if (rStart !== -1) {
        if (x - rStart >= 2) runs.push([rStart, x - 1]);
        rStart = -1;
      }
    }
    if (rStart !== -1 && xMax - rStart + 1 >= 2) runs.push([rStart, xMax]);
    if (runs.length < 4) continue;

    const clusters = [];
    let cur = [runs[0][0], runs[0][1], [runs[0]]];
    for (let i = 1; i < runs.length; i++) {
      if (runs[i][0] - cur[1] <= bH * 0.50) {
        cur[1] = runs[i][1];
        cur[2].push(runs[i]);
      } else {
        clusters.push(cur);
        cur = [runs[i][0], runs[i][1], [runs[i]]];
      }
    }
    clusters.push(cur);

    for (const [cx0, cx1, cRuns] of clusters) {
      let trimIdx = 0;
      while (trimIdx < cRuns.length - 1) {
        const [rx0, rx1] = cRuns[trimIdx];
        let ry0 = by1;
        let ry1 = by0;
        for (let y = by0; y <= by1; y++) {
          for (let x = rx0; x <= rx1; x++) {
            if (binary[y * width + x] === 0) {
              if (y < ry0) ry0 = y;
              if (y > ry1) ry1 = y;
            }
          }
        }
        const rH = ry1 - ry0 + 1;
        const rW = rx1 - rx0 + 1;
        if (rH < bH * 0.65 || rW < bH * 0.24) {
          trimIdx++;
        } else {
          break;
        }
      }

      const digitX0 = cRuns[trimIdx][0];
      const digitX1 = cx1;
      const span = digitX1 - digitX0 + 1;
      if (digitX0 < width * 0.16) continue;
      if (span < width * 0.34) continue;

      const aspect = span / bH;
      if (aspect < 7.5 || aspect > 18.5) continue;

      const sc = span - Math.abs(aspect - 13.0) * 24;
      if (sc > bestScore) {
        bestScore = sc;
        bestBox = {
          x0: Math.max(0, digitX0 - 6),
          y0: Math.max(0, by0 - 5),
          x1: Math.min(width - 1, digitX1 + 6),
          y1: Math.min(height - 1, by1 + 5),
        };
      }
    }
  }

  return bestBox;
}

function inspectOcrASlotTopology(binary, width, height, x0, x1, y0, y1) {
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  if (w < 6 || h < 10) return null;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  function pushIfWhite(lx, ly) {
    if (lx < 0 || lx >= w || ly < 0 || ly >= h) return;
    const idx = ly * w + lx;
    if (visited[idx]) return;
    if (binary[(y0 + ly) * width + (x0 + lx)] === 255) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  }

  for (let lx = 0; lx < w; lx++) {
    pushIfWhite(lx, 0);
    pushIfWhite(lx, h - 1);
  }
  for (let ly = 0; ly < h; ly++) {
    pushIfWhite(0, ly);
    pushIfWhite(w - 1, ly);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur - cx) / w;
    pushIfWhite(cx - 1, cy);
    pushIfWhite(cx + 1, cy);
    pushIfWhite(cx, cy - 1);
    pushIfWhite(cx, cy + 1);
  }

  const holes = [];
  for (let ly = 1; ly < h - 1; ly++) {
    for (let lx = 1; lx < w - 1; lx++) {
      const idx = ly * w + lx;
      if (!visited[idx] && binary[(y0 + ly) * width + (x0 + lx)] === 255) {
        let area = 0;
        let minY = ly;
        let maxY = ly;
        let qh = 0;
        let qt = 0;
        visited[idx] = 1;
        queue[qt++] = idx;

        while (qh < qt) {
          const c = queue[qh++];
          const px = c % w;
          const py = (c - px) / w;
          area++;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;

          const neighbors = [
            [px - 1, py],
            [px + 1, py],
            [px, py - 1],
            [px, py + 1],
          ];
          for (const [nx, ny] of neighbors) {
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const nIdx = ny * w + nx;
            if (!visited[nIdx] && binary[(y0 + ny) * width + (x0 + nx)] === 255) {
              visited[nIdx] = 1;
              queue[qt++] = nIdx;
            }
          }
        }

        if (area >= Math.max(4, Math.round(w * h * 0.018))) {
          holes.push({
            area,
            relTop: minY / h,
            relBottom: maxY / h,
            relCenterY: ((minY + maxY) * 0.5) / h,
          });
        }
      }
    }
  }

  const llX1 = Math.max(1, Math.floor(w * 0.42));
  const llY0 = Math.floor(h * 0.55);
  const llY1 = Math.min(h - 1, Math.floor(h * 0.85));
  let llBlack = 0;
  let llTotal = 0;
  for (let ly = llY0; ly <= llY1; ly++) {
    for (let lx = 0; lx <= llX1; lx++) {
      llTotal++;
      if (binary[(y0 + ly) * width + (x0 + lx)] === 0) llBlack++;
    }
  }
  const lowerLeftInk = llTotal > 0 ? llBlack / llTotal : 0;

  return { holes, lowerLeftInk };
}

function refineNikWithSlotTopology(nik16, binary, width, height) {
  if (!/^\d{16}$/.test(nik16) || !binary || width < 140 || height < 14) return '';

  let y0 = 0;
  let y1 = height - 1;
  while (y0 < height - 1) {
    let cnt = 0;
    for (let x = 0; x < width; x++) if (binary[y0 * width + x] === 0) cnt++;
    if (cnt >= 6) break;
    y0++;
  }
  while (y1 > y0) {
    let cnt = 0;
    for (let x = 0; x < width; x++) if (binary[y1 * width + x] === 0) cnt++;
    if (cnt >= 6) break;
    y1--;
  }
  const bandH = y1 - y0 + 1;
  if (bandH < 12) return '';

  const minColInk = Math.max(2, Math.round(bandH * 0.16));
  const boxes = [];
  let sx = -1;
  for (let x = 0; x < width; x++) {
    let cnt = 0;
    for (let y = y0; y <= y1; y++) {
      if (binary[y * width + x] === 0) cnt++;
    }
    if (cnt >= minColInk) {
      if (sx === -1) sx = x;
    } else if (sx !== -1) {
      if (x - sx >= 2) boxes.push([sx, x - 1]);
      sx = -1;
    }
  }
  if (sx !== -1 && width - sx >= 2) boxes.push([sx, width - 1]);

  if (boxes.length !== 16) return '';

  const chars = nik16.split('');
  let changed = false;

  for (let i = 0; i < 16; i++) {
    const [bx0, bx1] = boxes[i];
    const ch = chars[i];
    if (ch !== '5' && ch !== '6' && ch !== '8' && ch !== '9' && ch !== '0') continue;

    const topo = inspectOcrASlotTopology(binary, width, height, bx0, bx1, y0, y1);
    if (!topo) continue;

    const { holes, lowerLeftInk } = topo;
    const hasTopHole = holes.some((hl) => hl.relCenterY < 0.48 && hl.relBottom < 0.62);
    const hasBottomHole = holes.some((hl) => hl.relCenterY > 0.52 && hl.relTop > 0.38);
    const hasFullHole = holes.some((hl) => hl.relTop < 0.35 && hl.relBottom > 0.65);

    if ((ch === '5' || ch === '8') && !hasTopHole && hasBottomHole && lowerLeftInk >= 0.22) {
      chars[i] = '6';
      changed = true;
    } else if (ch === '8' && holes.length === 1 && hasTopHole && !hasBottomHole && lowerLeftInk <= 0.09) {
      chars[i] = '9';
      changed = true;
    } else if (ch === '8' && holes.length === 1 && hasFullHole) {
      chars[i] = '0';
      changed = true;
    }
  }

  return changed ? chars.join('') : '';
}

function buildZoomedNikStrips(leftStretched, width, height) {
  const detected = locateIsolatedNikDigitsBox(leftStretched, width, height);
  const box = detected || {
    x0: Math.floor(width * 0.22),
    y0: Math.floor(height * 0.125),
    x1: width - 4,
    y1: Math.floor(height * 0.235),
  };

  const srcW = box.x1 - box.x0 + 1;
  const srcH = box.y1 - box.y0 + 1;
  if (srcW < 150 || srcH < 14) return { strips: [], binaryForTopology: null, topoW: 0, topoH: 0 };

  const subGray = new Uint8ClampedArray(srcW * srcH);
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      subGray[y * srcW + x] = leftStretched[(box.y0 + y) * width + (box.x0 + x)];
    }
  }

  const sharpGray = unsharpMaskGray(subGray, srcW, srcH, 0.65);
  const softAntiOcrAGray = gaussianSmooth3x3(gaussianSmooth3x3(subGray, srcW, srcH), srcW, srcH);
  const localNorm = normalizeIlluminationFlatField(subGray, srcW, srcH, Math.max(14, Math.round(srcH * 0.85)));
  const equalizedOtsu = applyOtsuThreshold(localNorm, -4);
  const dilatedOtsu = dilateBlack1px(applyOtsuThreshold(sharpGray, -2), srcW, srcH);

  function renderStrip(buffer, scale) {
    const pad = 28;
    const scaledW = Math.round(srcW * scale);
    const scaledH = Math.round(srcH * scale);
    const dstW = scaledW + pad * 2;
    const dstH = scaledH + pad * 2;

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = srcW;
    srcCanvas.height = srcH;
    const sCtx = srcCanvas.getContext('2d');
    const imgData = sCtx.createImageData(srcW, srcH);
    for (let i = 0, p = 0; i < imgData.data.length; i += 4, p++) {
      const v = buffer[p];
      imgData.data[i] = v;
      imgData.data[i + 1] = v;
      imgData.data[i + 2] = v;
      imgData.data[i + 3] = 255;
    }
    sCtx.putImageData(imgData, 0, 0);

    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = dstW;
    dstCanvas.height = dstH;
    const dCtx = dstCanvas.getContext('2d');
    dCtx.fillStyle = '#ffffff';
    dCtx.fillRect(0, 0, dstW, dstH);
    dCtx.imageSmoothingEnabled = true;
    dCtx.imageSmoothingQuality = 'high';
    dCtx.drawImage(srcCanvas, pad, pad, scaledW, scaledH);
    return dstCanvas.toDataURL('image/png');
  }

  return {
    strips: [
      { label: 'NIK Strip (Anti-OCR-A Soft)', url: renderStrip(softAntiOcrAGray, 2.4), psm: '7' },
      { label: 'NIK Strip (Anti-OCR-A Raw Line)', url: renderStrip(softAntiOcrAGray, 2.4), psm: '13' },
      { label: 'NIK Strip (Equalized Otsu)', url: renderStrip(equalizedOtsu, 2.8), psm: '7' },
      { label: 'NIK Strip (Sharp Gray)', url: renderStrip(sharpGray, 3.0), psm: '7' },
      { label: 'NIK Strip (Dilated Stroke)', url: renderStrip(dilatedOtsu, 2.6), psm: '7' },
    ],
    binaryForTopology: equalizedOtsu,
    topoW: srcW,
    topoH: srcH,
  };
}

function isPlausibleKtpBirthYear2(yy2) {
  const currentYear2 = new Date().getFullYear() % 100;
  const maxYoungYear2 = Math.max(0, currentYear2 - 17);
  return yy2 >= 20 || yy2 <= maxYoungYear2;
}

export function isValidIndonesianNIKStructure(nik16) {
  if (!/^\d{16}$/.test(nik16)) return false;

  const prov = parseInt(nik16.slice(0, 2), 10);
  const kab = parseInt(nik16.slice(2, 4), 10);
  const kec = parseInt(nik16.slice(4, 6), 10);
  let day = parseInt(nik16.slice(6, 8), 10);
  const month = parseInt(nik16.slice(8, 10), 10);
  const seq = parseInt(nik16.slice(12, 16), 10);

  if (day > 40) day -= 40;

  if (!KNOWN_PROVINCE_CODES.has(prov)) return false;
  const validKabKota = (kab >= 1 && kab <= 29) || (kab >= 71 && kab <= 79);
  if (!validKabKota) return false;
  if (kec < 1 || kec > 59 || seq < 1) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const maxDaysByMonth = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day > maxDaysByMonth[month]) return false;

  return true;
}

export function isKnownIndonesianProvince(nik16) {
  if (!/^\d{16}$/.test(nik16)) return false;
  return KNOWN_PROVINCE_CODES.has(parseInt(nik16.slice(0, 2), 10));
}

function hammingDistance(a, b) {
  if (!a || !b || a.length !== b.length) return 999;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) diff++;
  }
  return diff;
}

function applyHeaderGuidedPrefixRepair(nik16, headerProvCode = '', headerKabCode = '') {
  if (!/^\d{16}$/.test(nik16)) return nik16;

  if (/^\d{4}$/.test(headerKabCode)) {
    const curPrefix4 = nik16.slice(0, 4);
    if (curPrefix4 !== headerKabCode && hammingDistance(curPrefix4, headerKabCode) === 1) {
      const repaired = headerKabCode + nik16.slice(4);
      if (isValidIndonesianNIKStructure(repaired)) {
        return repaired;
      }
    }
  }

  if (/^\d{2}$/.test(headerProvCode)) {
    const curProv2 = nik16.slice(0, 2);
    if (curProv2 !== headerProvCode && hammingDistance(curProv2, headerProvCode) === 1) {
      const repaired = headerProvCode + nik16.slice(2);
      if (isValidIndonesianNIKStructure(repaired)) {
        return repaired;
      }
    }
  }

  return nik16;
}

function repairStructuralDigitConfusion(nik16) {
  if (!/^\d{16}$/.test(nik16)) return nik16;
  if (isValidIndonesianNIKStructure(nik16)) return nik16;

  const confusionMap = {
    '6': ['5', '8'],
    '5': ['6', '8'],
    '3': ['1', '8'],
    '1': ['3', '7', '4'],
    '7': ['1', '2'],
    '8': ['6', '5', '3', '0', '4'],
    '4': ['8', '1'],
    '0': ['8'],
    '9': ['8'],
  };

  let bestRepaired = nik16;
  let bestScore = -999;

  for (let i = 0; i < 16; i++) {
    const alts = confusionMap[nik16[i]];
    if (!alts) continue;
    for (const alt of alts) {
      const cand = nik16.slice(0, i) + alt + nik16.slice(i + 1);
      if (!isValidIndonesianNIKStructure(cand)) continue;
      let sc = 50;
      if (i === 2 || i === 4) sc += 25;
      if (sc > bestScore) {
        bestScore = sc;
        bestRepaired = cand;
      }
    }
  }

  return bestRepaired;
}

function extractHeaderLocationCodes(rawText) {
  let provCode = '';
  let kabCode = '';

  for (const entry of KABUPATEN_KOTA_TO_CODE) {
    if (entry.pattern.test(rawText)) {
      kabCode = entry.code;
      provCode = entry.code.slice(0, 2);
      break;
    }
  }

  if (!provCode) {
    for (const entry of PROVINCE_NAME_TO_CODE) {
      if (entry.pattern.test(rawText)) {
        provCode = entry.code;
        break;
      }
    }
  }

  return { provCode, kabCode };
}

function buildExpectedNikDateParts(birthDate, gender) {
  if (!birthDate) {
    return { expectedDateCode: '', expectedMonthYear: '', expectedDayMod40: '' };
  }
  const parts = birthDate.split('-');
  if (parts.length !== 3) {
    return { expectedDateCode: '', expectedMonthYear: '', expectedDayMod40: '' };
  }
  const yy = parts[0].slice(2, 4);
  const mm = parts[1];
  let ddNum = parseInt(parts[2], 10);
  if (isNaN(ddNum) || ddNum < 1 || ddNum > 31) {
    return { expectedDateCode: '', expectedMonthYear: '', expectedDayMod40: '' };
  }

  const expectedDayMod40 = String(ddNum).padStart(2, '0');
  const expectedMonthYear = `${mm}${yy}`;

  if (gender === 'Perempuan' || gender === 'Laki-laki') {
    const adjustedDay = gender === 'Perempuan' ? ddNum + 40 : ddNum;
    return {
      expectedDateCode: `${String(adjustedDay).padStart(2, '0')}${mm}${yy}`,
      expectedMonthYear,
      expectedDayMod40,
    };
  }

  return {
    expectedDateCode: '',
    expectedMonthYear,
    expectedDayMod40,
  };
}

function scoreNikCandidate(
  nik16,
  headerProvCode,
  headerKabCode,
  expectedDateCode,
  expectedMonthYear,
  expectedDayMod40,
  isExplicitLine
) {
  if (!/^\d{16}$/.test(nik16)) return -999;
  let score = 0;
  if (isValidIndonesianNIKStructure(nik16)) score += 100;
  if (isKnownIndonesianProvince(nik16)) score += 40;
  if (isExplicitLine) score += 50;

  if (headerKabCode && nik16.slice(0, 4) === headerKabCode) {
    score += 180;
  } else if (headerProvCode && nik16.slice(0, 2) === headerProvCode) {
    score += 110;
  }

  if (expectedDateCode && nik16.slice(6, 12) === expectedDateCode) {
    score += 220;
  } else {
    if (expectedMonthYear && nik16.slice(8, 12) === expectedMonthYear) score += 110;
    if (expectedDayMod40) {
      const dayVal = parseInt(nik16.slice(6, 8), 10);
      const modDay = String(dayVal > 40 ? dayVal - 40 : dayVal).padStart(2, '0');
      if (modDay === expectedDayMod40) score += 75;
    }
  }

  if (isPlausibleKtpBirthYear2(parseInt(nik16.slice(10, 12), 10))) score += 20;

  const seqNum = parseInt(nik16.slice(12, 16), 10);
  if (seqNum >= 1 && seqNum <= 2999) score += 15;

  return score;
}

function extractBestNikFromDigitStream(
  digitStream,
  headerProvCode = '',
  headerKabCode = '',
  expectedDateCode = '',
  expectedMonthYear = '',
  expectedDayMod40 = '',
  isExplicitLine = false
) {
  if (!digitStream || digitStream.length < 16) return { valid: '', fallback: '', score: -999 };
  let bestValid = '';
  let bestScore = -999;
  let fallback = '';

  for (let i = 0; i <= digitStream.length - 16; i++) {
    const rawSub = digitStream.slice(i, i + 16);
    const prefixRepaired = applyHeaderGuidedPrefixRepair(rawSub, headerProvCode, headerKabCode);
    const candidate = repairStructuralDigitConfusion(prefixRepaired);
    const sc = scoreNikCandidate(
      candidate,
      headerProvCode,
      headerKabCode,
      expectedDateCode,
      expectedMonthYear,
      expectedDayMod40,
      isExplicitLine
    );

    if (isValidIndonesianNIKStructure(candidate) && sc > bestScore) {
      bestScore = sc;
      bestValid = candidate;
    }
    if (!fallback) fallback = candidate;
  }

  return { valid: bestValid, fallback, score: bestScore };
}

function resolveBestNik(
  nikCandidates,
  headerProvCode = '',
  headerKabCode = '',
  expectedDateCode = '',
  expectedMonthYear = '',
  expectedDayMod40 = ''
) {
  const validList = nikCandidates
    .map((n) => applyHeaderGuidedPrefixRepair(n, headerProvCode, headerKabCode))
    .map((n) => repairStructuralDigitConfusion(n))
    .filter((n) => /^\d{16}$/.test(n));

  if (validList.length === 0) return '';

  const structuredList = validList.filter((n) => isValidIndonesianNIKStructure(n));
  const pool = structuredList.length > 0 ? structuredList : validList;

  pool.sort(
    (a, b) =>
      scoreNikCandidate(b, headerProvCode, headerKabCode, expectedDateCode, expectedMonthYear, expectedDayMod40, true) -
      scoreNikCandidate(a, headerProvCode, headerKabCode, expectedDateCode, expectedMonthYear, expectedDayMod40, true)
  );
  const baseline = pool[0];

  const chars = baseline.split('');

  if (/^\d{4}$/.test(headerKabCode) && hammingDistance(chars.slice(0, 4).join(''), headerKabCode) <= 1) {
    const testPrefix = headerKabCode + chars.slice(4).join('');
    if (isValidIndonesianNIKStructure(testPrefix)) {
      for (let k = 0; k < 4; k++) chars[k] = headerKabCode[k];
    }
  } else if (/^\d{2}$/.test(headerProvCode) && hammingDistance(chars.slice(0, 2).join(''), headerProvCode) <= 1) {
    const testProv = headerProvCode + chars.slice(2).join('');
    if (isValidIndonesianNIKStructure(testProv)) {
      chars[0] = headerProvCode[0];
      chars[1] = headerProvCode[1];
    }
  }

  if (/^\d{6}$/.test(expectedDateCode) && hammingDistance(chars.slice(6, 12).join(''), expectedDateCode) <= 2) {
    const testWithDate = chars.slice(0, 6).join('') + expectedDateCode + chars.slice(12).join('');
    if (isValidIndonesianNIKStructure(testWithDate)) {
      for (let k = 6; k <= 11; k++) chars[k] = expectedDateCode[k - 6];
    }
  } else if (/^\d{4}$/.test(expectedMonthYear) && hammingDistance(chars.slice(8, 12).join(''), expectedMonthYear) <= 1) {
    const testWithMy = chars.slice(0, 8).join('') + expectedMonthYear + chars.slice(12).join('');
    if (isValidIndonesianNIKStructure(testWithMy)) {
      for (let k = 8; k <= 11; k++) chars[k] = expectedMonthYear[k - 8];
    }
  }

  for (let k = 0; k < 16; k++) {
    if (k < 4 && /^\d{4}$/.test(headerKabCode) && chars.slice(0, 4).join('') === headerKabCode) continue;
    if (k >= 6 && k <= 11 && /^\d{6}$/.test(expectedDateCode) && chars.slice(6, 12).join('') === expectedDateCode) {
      continue;
    }

    const votes = new Map();
    for (const cand of pool) {
      const w = scoreNikCandidate(
        cand,
        headerProvCode,
        headerKabCode,
        expectedDateCode,
        expectedMonthYear,
        expectedDayMod40,
        true
      );
      const ch = cand[k];
      votes.set(ch, (votes.get(ch) || 0) + Math.max(10, w));
    }

    let bestChar = chars[k];
    let bestScore = -999;
    for (const [ch, scTotal] of votes.entries()) {
      const testCand = chars.slice(0, k).concat([ch], chars.slice(k + 1)).join('');
      if (!isValidIndonesianNIKStructure(testCand)) continue;
      let sc = scTotal;
      if ((k === 10 || k === 11) && isPlausibleKtpBirthYear2(parseInt(testCand.slice(10, 12), 10))) {
        sc += 35;
      }
      if (sc > bestScore) {
        bestScore = sc;
        bestChar = ch;
      }
    }
    chars[k] = bestChar;
  }

  const finalNik = chars.join('');
  return isValidIndonesianNIKStructure(finalNik) ? finalNik : baseline;
}

function grayToCanvasDataUrl(gray, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const v = gray[p];
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

function loadImageElement(source) {
  if (source?.tagName === 'IMG' || source?.tagName === 'CANVAS') return Promise.resolve(source);
  return new Promise((resolve, reject) => {
    const img = new Image();
    const isBlob = source instanceof Blob;
    const objectUrl = isBlob ? URL.createObjectURL(source) : source;

    img.onload = () => {
      if (isBlob) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      if (isBlob) URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

function detectKtpSkewAngle(sourceCanvas) {
  const dw = 360;
  const dh = Math.max(120, Math.round(sourceCanvas.height * (dw / sourceCanvas.width)));

  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = dw;
  smallCanvas.height = dh;
  const sCtx = smallCanvas.getContext('2d');
  sCtx.drawImage(sourceCanvas, 0, 0, dw, dh);

  const rgba = sCtx.getImageData(0, 0, dw, dh).data;
  const gray = new Uint8ClampedArray(dw * dh);
  for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
    gray[p] = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]);
  }

  const integral = new Float64Array((dw + 1) * (dh + 1));
  for (let y = 0; y < dh; y++) {
    let rowSum = 0;
    for (let x = 0; x < dw; x++) {
      rowSum += gray[y * dw + x];
      integral[(y + 1) * (dw + 1) + (x + 1)] = integral[y * (dw + 1) + (x + 1)] + rowSum;
    }
  }

  const ink = new Float32Array(dw * dh);
  const r = 10;
  for (let y = 0; y < dh; y++) {
    const y1 = Math.max(0, y - r);
    const y2 = Math.min(dh - 1, y + r);
    for (let x = 0; x < dw; x++) {
      const x1 = Math.max(0, x - r);
      const x2 = Math.min(dw - 1, x + r);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (dw + 1) + (x2 + 1)] -
        integral[y1 * (dw + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (dw + 1) + x1] +
        integral[y1 * (dw + 1) + x1];
      const diff = sum / count - gray[y * dw + x];
      ink[y * dw + x] = diff > 10 ? diff : 0;
    }
  }

  const xStart = Math.round(dw * 0.08);
  const xEnd = Math.round(dw * 0.70);
  const yStart = Math.round(dh * 0.12);
  const yEnd = Math.round(dh * 0.78);
  const maxBins = dw + dh + 20;
  const rowTotals = new Float64Array(maxBins);

  function scoreAngle(deg) {
    const rad = (deg * Math.PI) / 180;
    const sinA = Math.sin(rad);
    const cosA = Math.cos(rad);
    const offset = Math.round(dw * 0.5) + 10;
    rowTotals.fill(0);

    for (let y = yStart; y < yEnd; y++) {
      const yCos = y * cosA + offset;
      for (let x = xStart; x < xEnd; x++) {
        const w = ink[y * dw + x];
        if (w > 0) {
          const bin = Math.round(-x * sinA + yCos);
          if (bin >= 0 && bin < maxBins) {
            rowTotals[bin] += w;
          }
        }
      }
    }

    let energy = 0;
    for (let i = 0; i < maxBins; i++) {
      const v = rowTotals[i];
      energy += v * v;
    }
    return energy;
  }

  let bestDeg = 0;
  let bestScore = -1;

  for (let deg = -12; deg <= 12; deg += 0.5) {
    const sc = scoreAngle(deg);
    if (sc > bestScore) {
      bestScore = sc;
      bestDeg = deg;
    }
  }

  for (let deg = bestDeg - 0.6; deg <= bestDeg + 0.6; deg += 0.15) {
    const sc = scoreAngle(deg);
    if (sc > bestScore) {
      bestScore = sc;
      bestDeg = deg;
    }
  }

  return Math.abs(bestDeg) < 0.4 ? 0 : bestDeg;
}

function isKtpCyanBluePixel(r, g, b) {
  return b - r >= 7 && g >= r - 3 && b >= 80 && b - r <= 115;
}

function findStrongestContiguousSpan(counts, minThreshold, maxGap = 4) {
  const len = counts.length;
  const smoothed = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    let sum = 0;
    let n = 0;
    for (let k = Math.max(0, i - 2); k <= Math.min(len - 1, i + 2); k++) {
      sum += counts[k];
      n++;
    }
    smoothed[i] = sum / n;
  }

  let bestStart = -1;
  let bestEnd = -1;
  let bestMass = -1;

  let curStart = -1;
  let curEnd = -1;
  let curMass = 0;
  let gap = 0;

  for (let i = 0; i < len; i++) {
    if (smoothed[i] >= minThreshold) {
      if (curStart === -1) curStart = i;
      curEnd = i;
      curMass += counts[i];
      gap = 0;
    } else if (curStart !== -1) {
      gap++;
      if (gap > maxGap) {
        if (curMass > bestMass) {
          bestMass = curMass;
          bestStart = curStart;
          bestEnd = curEnd;
        }
        curStart = -1;
        curEnd = -1;
        curMass = 0;
        gap = 0;
      }
    }
  }

  if (curStart !== -1 && curMass > bestMass) {
    bestStart = curStart;
    bestEnd = curEnd;
  }

  return bestStart === -1 ? null : { start: bestStart, end: bestEnd };
}

function detectKtpCardBounds(canvas) {
  const dw = 320;
  const dh = Math.max(140, Math.round(canvas.height * (dw / canvas.width)));

  const sCanvas = document.createElement('canvas');
  sCanvas.width = dw;
  sCanvas.height = dh;
  const ctx = sCanvas.getContext('2d');
  ctx.drawImage(canvas, 0, 0, dw, dh);

  const rgba = ctx.getImageData(0, 0, dw, dh).data;
  const isBlueMask = new Uint8Array(dw * dh);
  const rowBlue = new Uint32Array(dh);

  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const p = y * dw + x;
      const idx = p * 4;
      if (isKtpCyanBluePixel(rgba[idx], rgba[idx + 1], rgba[idx + 2])) {
        isBlueMask[p] = 1;
        rowBlue[y]++;
      }
    }
  }

  const vSpan1 = findStrongestContiguousSpan(
    rowBlue,
    Math.round(dw * 0.16),
    Math.max(4, Math.round(dh * 0.03))
  );
  if (!vSpan1) {
    return { x: 0, y: 0, w: canvas.width, h: canvas.height };
  }

  const colBlue = new Uint32Array(dw);
  for (let y = vSpan1.start; y <= vSpan1.end; y++) {
    const rowOffset = y * dw;
    for (let x = 0; x < dw; x++) {
      colBlue[x] += isBlueMask[rowOffset + x];
    }
  }

  const vHeight1 = vSpan1.end - vSpan1.start + 1;
  const hSpan = findStrongestContiguousSpan(
    colBlue,
    Math.max(8, Math.round(vHeight1 * 0.18)),
    Math.max(4, Math.round(dw * 0.03))
  );
  if (!hSpan) {
    return { x: 0, y: 0, w: canvas.width, h: canvas.height };
  }

  const refinedRowBlue = new Uint32Array(dh);
  for (let y = 0; y < dh; y++) {
    const rowOffset = y * dw;
    let cnt = 0;
    for (let x = hSpan.start; x <= hSpan.end; x++) {
      cnt += isBlueMask[rowOffset + x];
    }
    refinedRowBlue[y] = cnt;
  }

  const hWidth = hSpan.end - hSpan.start + 1;
  const vSpan =
    findStrongestContiguousSpan(
      refinedRowBlue,
      Math.max(8, Math.round(hWidth * 0.18)),
      Math.max(4, Math.round(dh * 0.03))
    ) || vSpan1;

  const cardW = hSpan.end - hSpan.start + 1;
  const cardH = vSpan.end - vSpan.start + 1;

  if (cardW < dw * 0.32 || cardH < dh * 0.28) {
    return { x: 0, y: 0, w: canvas.width, h: canvas.height };
  }

  const padX = Math.max(2, Math.round(cardW * 0.015));
  const padY = Math.max(2, Math.round(cardH * 0.02));
  const x0 = Math.max(0, hSpan.start - padX);
  const y0 = Math.max(0, vSpan.start - padY);
  const x1 = Math.min(dw - 1, hSpan.end + padX);
  const y1 = Math.min(dh - 1, vSpan.end + padY);

  const sx = canvas.width / dw;
  const sy = canvas.height / dh;

  return {
    x: Math.round(x0 * sx),
    y: Math.round(y0 * sy),
    w: Math.round((x1 - x0 + 1) * sx),
    h: Math.round((y1 - y0 + 1) * sy),
  };
}

// Locate the card on a small preview, then read pixels from the original photo.
async function prepareMobileKtp(source) {
  const image=await loadImageElement(source);
  const width=image.width,height=image.height;
  if(!width||!height)throw new Error('Invalid KTP image');
  const scale=Math.min(1,900/Math.max(width,height));
  const thumb=document.createElement('canvas');
  thumb.width=Math.max(1,Math.round(width*scale));thumb.height=Math.max(1,Math.round(height*scale));
  thumb.getContext('2d').drawImage(image,0,0,thumb.width,thumb.height);
  const b=detectKtpCardBounds(thumb), ratio=b.w/b.h;
  const fx=width/thumb.width,fy=height/thumb.height;
  // Do not trust a full-frame fallback, edge-clipped rectangle or implausible aspect ratio.
  if(ratio<1.40||ratio>1.85||b.x<3||b.y<3||b.x+b.w>thumb.width-3||b.y+b.h>thumb.height-3||
     b.w*b.h>thumb.width*thumb.height*.85||b.w*fx<650||b.h*fy<380)return {original:image,source:image,cropped:false};
  const padX=b.w*.065,padY=b.h*.065;
  const x=Math.max(0,Math.floor((b.x-padX)*fx)),y=Math.max(0,Math.floor((b.y-padY)*fy));
  const right=Math.min(width,Math.ceil((b.x+b.w+padX)*fx)),bottom=Math.min(height,Math.ceil((b.y+b.h+padY)*fy));
  const w=right-x,h=bottom-y,resize=Math.min(1,2400/Math.max(w,h));
  const c=document.createElement('canvas');c.width=Math.round(w*resize);c.height=Math.round(h*resize);
  const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,x,y,w,h,0,0,c.width,c.height);
  return {original:image,source:c,cropped:true};
}

export async function cropKtpCardImage(source) {
  try {
    const img = await loadImageElement(source);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const baseW = Math.max(320, Math.round(img.width * scale));
    const baseH = Math.max(200, Math.round(img.height * scale));

    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = baseW;
    baseCanvas.height = baseH;
    const baseCtx = baseCanvas.getContext('2d');
    baseCtx.imageSmoothingEnabled = true;
    baseCtx.imageSmoothingQuality = 'high';
    baseCtx.drawImage(img, 0, 0, baseW, baseH);

    const skewDeg = detectKtpSkewAngle(baseCanvas);
    let alignedCanvas = baseCanvas;

    if (skewDeg !== 0) {
      alignedCanvas = document.createElement('canvas');
      alignedCanvas.width = baseW;
      alignedCanvas.height = baseH;
      const aCtx = alignedCanvas.getContext('2d');
      aCtx.fillStyle = '#f8fafc';
      aCtx.fillRect(0, 0, baseW, baseH);
      aCtx.imageSmoothingEnabled = true;
      aCtx.imageSmoothingQuality = 'high';
      aCtx.translate(baseW / 2, baseH / 2);
      aCtx.rotate((-skewDeg * Math.PI) / 180);
      aCtx.drawImage(baseCanvas, -baseW / 2, -baseH / 2, baseW, baseH);
    }

    const card = detectKtpCardBounds(alignedCanvas);

    if (
      skewDeg === 0 &&
      card.w >= baseW * 0.93 &&
      card.h >= baseH * 0.93 &&
      source instanceof Blob
    ) {
      return source;
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = card.w;
    outCanvas.height = card.h;
    const outCtx = outCanvas.getContext('2d');
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(alignedCanvas, card.x, card.y, card.w, card.h, 0, 0, card.w, card.h);

    return await new Promise((resolve) => {
      outCanvas.toBlob((blob) => resolve(blob || source), 'image/jpeg', 0.92);
    });
  } catch (err) {
    console.warn('Auto-crop preview KTP fallback ke gambar asli:', err);
    return source;
  }
}

async function buildKtpPasses(source) {
  const img = await loadImageElement(source);

  const baseW = Math.min(1500, Math.max(1200, img.width));
  const baseH = Math.round(img.height * (baseW / img.width));

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = baseW;
  baseCanvas.height = baseH;
  const baseCtx = baseCanvas.getContext('2d');
  baseCtx.imageSmoothingEnabled = true;
  baseCtx.imageSmoothingQuality = 'high';
  baseCtx.drawImage(img, 0, 0, baseW, baseH);

  const skewDeg = detectKtpSkewAngle(baseCanvas);
  let alignedCanvas = baseCanvas;

  if (skewDeg !== 0) {
    alignedCanvas = document.createElement('canvas');
    alignedCanvas.width = baseW;
    alignedCanvas.height = baseH;
    const aCtx = alignedCanvas.getContext('2d');
    aCtx.fillStyle = '#ffffff';
    aCtx.fillRect(0, 0, baseW, baseH);
    aCtx.imageSmoothingEnabled = true;
    aCtx.imageSmoothingQuality = 'high';
    aCtx.translate(baseW / 2, baseH / 2);
    aCtx.rotate((-skewDeg * Math.PI) / 180);
    aCtx.drawImage(baseCanvas, -baseW / 2, -baseH / 2, baseW, baseH);
  }

  const card = detectKtpCardBounds(alignedCanvas);

  function extractMaxRgbFromCard(relX, relY, relW, relH, targetWidth, rotate90 = false, leftPadPx = 0) {
    const sx = Math.max(0, Math.round(card.x + card.w * relX));
    const sy = Math.max(0, Math.round(card.y + card.h * relY));
    const sw = Math.max(40, Math.min(alignedCanvas.width - sx, Math.round(card.w * relW)));
    const sh = Math.max(40, Math.min(alignedCanvas.height - sy, Math.round(card.h * relH)));

    const scale = targetWidth / (rotate90 ? sh : sw);
    const contentW = rotate90 ? Math.max(40, Math.round(sh * scale)) : targetWidth;
    const dstW = contentW + leftPadPx;
    const dstH = rotate90 ? targetWidth : Math.max(40, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dstW, dstH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (rotate90) {
      ctx.translate(dstW / 2, dstH / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(alignedCanvas, sx, sy, sw, sh, -dstH / 2, -contentW / 2, dstH, contentW);
    } else {
      ctx.drawImage(alignedCanvas, sx, sy, sw, sh, leftPadPx, 0, contentW, dstH);
    }

    const rgba = ctx.getImageData(0, 0, dstW, dstH).data;
    const cleanGray = new Uint8ClampedArray(dstW * dstH);
    for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
      cleanGray[p] = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]);
    }
    return { cleanGray, width: dstW, height: dstH };
  }

  // Pass 1: Blok Teks Kiri Lengkap
  const leftBlock = extractMaxRgbFromCard(0.01, 0.015, 0.705, 0.945, 1300, false, 16);
  const leftFlat = normalizeIlluminationFlatField(leftBlock.cleanGray, leftBlock.width, leftBlock.height, 34);
  const leftStretched = stretchContrast(leftFlat, 0.008, 0.86);
  const leftBlockUrl = grayToCanvasDataUrl(leftStretched, leftBlock.width, leftBlock.height);

  // Pass 2: Blok Teks Kiri Binarisasi Otsu Crisp
  const leftOtsu = applyOtsuThreshold(leftStretched, 2);
  const leftOtsuUrl = grayToCanvasDataUrl(leftOtsu, leftBlock.width, leftBlock.height);

  // Pass 2B: Strip Zoom khusus 16 digit NIK + matriks binar untuk analisis topologi
  const nikZoomData = buildZoomedNikStrips(leftStretched, leftBlock.width, leftBlock.height);

  // Pass 3: Value-Column Crop (kolom titik dua ':' sampai tepi foto)
  const valCol = extractMaxRgbFromCard(0.24, 0.195, 0.465, 0.74, 1200, false, 28);
  const valFlat = normalizeIlluminationFlatField(valCol.cleanGray, valCol.width, valCol.height, 30);
  const valStretched = stretchContrast(valFlat, 0.008, 0.86);
  const valueColumnUrl = grayToCanvasDataUrl(valStretched, valCol.width, valCol.height);

  // Pass 3B: Crop Zoom khusus area Nama + Tempat/Tgl Lahir (y = 21%..43%) untuk nama pendek & TTL 2 baris
  const identityBand = extractMaxRgbFromCard(0.02, 0.21, 0.69, 0.22, 1350, false, 20);
  const idFlat = normalizeIlluminationFlatField(identityBand.cleanGray, identityBand.width, identityBand.height, 26);
  const idStretched = stretchContrast(idFlat, 0.008, 0.86);
  const identityBandUrl = grayToCanvasDataUrl(idStretched, identityBand.width, identityBand.height);

  // Pass 4: Rotasi 90 derajat (hanya dipakai jika foto memang terbalik/vertikal)
  const getRotatedUrl = () => {
    const rot = extractMaxRgbFromCard(0, 0, 1, 1, 1250, true, 0);
    const rotFlat = normalizeIlluminationFlatField(rot.cleanGray, rot.width, rot.height, 34);
    const rotStretched = stretchContrast(rotFlat, 0.01, 0.86);
    return grayToCanvasDataUrl(rotStretched, rot.width, rot.height);
  };

  return {
    leftBlockUrl,
    leftOtsuUrl,
    nikZoomData,
    valueColumnUrl,
    identityBandUrl,
    getRotatedUrl,
  };
}

function prepareImagesForOCR(dataUrl, mode = 'rekening') {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (mode !== 'rekening') {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const maxW = Math.min(1000, img.width);
        const scale = maxW / img.width;
        canvas.width = maxW;
        canvas.height = Math.round(img.height * scale);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ primaryUrl: canvas.toDataURL('image/png'), secondaryUrl: null });
        return;
      }

      const cropW = img.width;
      const cropH = Math.round(img.height * 0.70);

      const targetWidth = Math.min(1150, Math.max(900, cropW));
      const scale = targetWidth / cropW;
      const w = targetWidth;
      const h = Math.round(cropH * scale);

      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = w;
      baseCanvas.height = h;
      const ctx = baseCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, cropW, cropH, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const redWeighted = new Uint8ClampedArray(w * h);

      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        redWeighted[p] = Math.round(0.55 * data[i] + 0.30 * data[i + 1] + 0.15 * data[i + 2]);
      }

      const smoothed = gaussianSmooth3x3(redWeighted, w, h);

      const binCanvas = document.createElement('canvas');
      binCanvas.width = w;
      binCanvas.height = h;
      const bCtx = binCanvas.getContext('2d');
      const bImgData = bCtx.createImageData(w, h);
      const bData = bImgData.data;
      const binary = applyLocalAdaptiveThreshold(smoothed, w, h, 22, 6, true);

      for (let i = 0, p = 0; i < bData.length; i += 4, p++) {
        const val = binary[p];
        bData[i] = val;
        bData[i + 1] = val;
        bData[i + 2] = val;
        bData[i + 3] = 255;
      }
      bCtx.putImageData(bImgData, 0, 0);

      const normCanvas = document.createElement('canvas');
      normCanvas.width = w;
      normCanvas.height = h;
      const nCtx = normCanvas.getContext('2d');
      const nImgData = nCtx.createImageData(w, h);
      const nData = nImgData.data;
      const normalized = normalizeLocalBackground(smoothed, w, h, 28);

      for (let i = 0, p = 0; i < nData.length; i += 4, p++) {
        const val = normalized[p];
        nData[i] = val;
        nData[i + 1] = val;
        nData[i + 2] = val;
        nData[i + 3] = 255;
      }
      nCtx.putImageData(nImgData, 0, 0);

      resolve({
        primaryUrl: binCanvas.toDataURL('image/png'),
        secondaryUrl: normCanvas.toDataURL('image/png'),
      });
    };
    img.onerror = () => resolve({ primaryUrl: dataUrl, secondaryUrl: null });
    img.src = dataUrl;
  });
}

function normalizeTokenLookalikes(token) {
  return (token || '')
    .replace(/[€£¥$%&*#@~^©®°•·]/g, '')
    .replace(/[OoQqD]/g, '0')
    .replace(/[Iil|!]/g, '1')
    .replace(/[Zz]/g, '2')
    .replace(/[A]/g, '4')
    .replace(/[Ss]/g, '5')
    .replace(/[G]/g, '6')
    .replace(/[B]/g, '8');
}

function extractPureDigitsFromToken(token) {
  const stripped = (token || '').replace(/[^A-Za-z0-9|!€£¥$%&*#@~^©®°•·]/g, '');
  if (!stripped) return '';
  const normalized = normalizeTokenLookalikes(stripped).replace(/\D/g, '');
  const rawMeaningfulLen = stripped.replace(/[^A-Za-z0-9]/g, '').length;
  if (!rawMeaningfulLen) return '';
  return normalized.length / rawMeaningfulLen >= 0.65 ? normalized : '';
}

function cleanKtpPunctuation(str) {
  return (str || '')
    .replace(/^['"‘’“”:;=\-—–.,|!€£¥$~©®°•·\s]+/, '')
    .replace(/['"‘’“”|!;:,.\-_—–~*+=<>[\]{}€£¥$©®°•·]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripNoiseChars(str) {
  return (str || '')
    .replace(/['"‘’“”|\\/=_—–~*+<>[\]{}:;€£¥$^`@#&%©®°•·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function segmentMergedIndonesianName(token) {
  if (!token || token.length < 7 || /[^A-Z]/.test(token)) return token;
  if (INDONESIAN_NAME_WORDS.has(token)) return token;

  const n = token.length;
  const dp = new Array(n + 1).fill(null);
  dp[0] = { score: 0, words: [] };

  for (let i = 0; i < n; i++) {
    if (!dp[i]) continue;
    for (let j = i + 2; j <= n; j++) {
      const sub = token.slice(i, j);
      const isValidLen = sub.length >= 3 || (i === 0 && sub === 'NI');
      if (!isValidLen || !INDONESIAN_NAME_WORDS.has(sub)) continue;

      const candScore = dp[i].score + sub.length * sub.length;
      if (!dp[j] || candScore > dp[j].score) {
        dp[j] = {
          score: candScore,
          words: dp[i].words.concat([sub]),
        };
      }
    }
  }

  if (dp[n] && dp[n].words.length >= 2) {
    const segmented = dp[n].words.join(' ');
    if (segmented.replace(/\s+/g, '') === token) {
      return segmented;
    }
  }

  return token;
}

function cleanAlphaField(str, enableNameDictionarySplit = false) {
  const recoveredI = (str || '')
    .replace(/([A-Za-z])[!|1]([A-Za-z])/g, '$1I$2')
    .replace(/([A-Za-z]{2,})[!|1](?=\s|$)/g, '$1I');

  let cleaned = stripNoiseChars(cleanKtpPunctuation(recoveredI));
  cleaned = cleaned.replace(/\s+[B-DF-HJ-NP-TV-Zb-df-hj-np-tv-z]$/, '');

  const words = cleaned
    .split(/\s+/)
    .map((word) => {
      const letterCount = (word.match(/[A-Za-z]/g) || []).length;
      if (letterCount >= 2) {
        return word
          .replace(/0/g, 'O')
          .replace(/1/g, 'I')
          .replace(/4/g, 'A')
          .replace(/5/g, 'S')
          .replace(/8/g, 'B')
          .replace(/[^A-Za-z.-]/g, '');
      }
      return word.replace(/[^A-Za-z.-]/g, '');
    })
    .filter((word) => {
      if (!word) return false;
      if (/([A-Za-z])\1\1/i.test(word)) return false;
      const lettersOnly = word.replace(/[^A-Za-z]/g, '');
      if (lettersOnly.length >= 6 && !/[AEIOUY]/i.test(lettersOnly)) return false;
      return true;
    })
    .map((word) => (enableNameDictionarySplit ? segmentMergedIndonesianName(word.toUpperCase()) : word));

  return words
    .join(' ')
    .replace(/^[.-]+|[.-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function containsKtpLabelWord(str) {
  const upper = (str || '').toUpperCase();
  return /\b(?:NIK|NAMA|NARNA|SAMA|TEMPAT|TORMPAT|TOMPAT|TAMPAT|TERNPA|TEMPA|TEMPAVTGL|TEMPAVTGI|LAHIR|LAHLR|LAHE|LAHER|LAHR|LHIR|TANGGAL|TGL|TGI|VTGL|VTGI|JENIS|KELAMIN|GOL|DARAH|ALAMAT|ALARNAT|AIAMAT|DESA|KECAMATAN|AGAMA|KEPERCAYAAN|STATUS|PERKAWINAN|PEKERJAAN|KEWARGANEGARAAN|BERLAKU|SEUMUR|HIDUP|PROVINSI|KABUPATEN|KOTA|WNI)\b/.test(
    upper
  );
}

function containsPlaceOrCityWord(str) {
  const upper = (str || '').toUpperCase();
  return /\b(?:BALIKPAPAN|BATAM|KOTABATAM|SERASAN|JAKARTA|BANDUNG|SURABAYA|MEDAN|MAKASSAR|SEMARANG|PALEMBANG|PEKANBARU|DENPASAR|YOGYAKARTA|SOLO|SURAKARTA|MALANG|BOGOR|DEPOK|TANGERANG|BEKASI|PONTIANAK|SAMARINDA|BANJARMASIN|MANADO|PALU|KENDARI|AMBON|JAYAPURA|KUPANG|MATARAM|SERANG|CILEGON|TANGERANG\s*SELATAN|KEDIRI|LEBAK|KARANGANYAR|KUNCIRAN|PINANG|NGADILUWIH|LEUWIDAMAR)\b/.test(
    upper
  );
}

function containsNonNameWord(str) {
  if (containsKtpLabelWord(str)) return true;
  if (containsPlaceOrCityWord(str)) return true;
  const upper = (str || '').toUpperCase();
  return /\b(?:PERUM|PERUMAHAN|BLOK|JL|JLN|JALAN|GG|GANG|KOMP|KOMPLEK|DUSUN|DSN|KP|KAMPUNG|LINGKUNGAN|BANJAR|JORONG|GAMPONG|RT|RW|KEL|KEC|KAB|NO|NOMOR|LAKI|PEREMPUAN|MALE|FEMALE|ISLAM|KRISTEN|CHRISTIAN|KATOLIK|CATHOLIC|HINDU|BUDDHA|KONGHUCU|KAWIN|BELUM|CERAI|PELAJAR|MAHASISWA|KARYAWAN|WIRASWASTA|PEDAGANG|PETANI|BURUH|NELAYAN|MENGURUS|RUMAH|TANGGA|SWASTA|NEGERI|HONORER|PENSIUNAN|TNI|POLRI)\b/.test(
    upper
  );
}

// Deteksi pola huruf acak hasil OCR (seperti "JOUTTHOU IOOUJUUC") agar tidak pernah menang atas nama asli
function isLikelyOcrGibberishName(name) {
  const words = (name || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  let suspiciousWords = 0;
  for (const w of words) {
    const clean = w.replace(/[^A-Z]/g, '');
    if (!clean) continue;
    if (INDONESIAN_NAME_WORDS.has(clean)) continue;

    // 3+ huruf vokal berturut-turut (seperti OUU, IOO, UJU) sangat jarang di nama Indonesia
    if (/[AEIOU]{3,}/.test(clean)) return true;
    // Gugus konsonan tidak wajar di bahasa Indonesia
    if (/[BCDFGHJKLMNPQRSTVWXYZ]{4,}/.test(clean)) return true;
    if (/(?:TT|JJ|QQ|VV|XX|ZZ|KK|PP|BB|GG|DD|FF|HH|MM|NN|RR|SS|WW){1}.*(?:TT|JJ|QQ|VV|XX|ZZ|KK|PP|BB|GG|DD|FF|HH|MM|NN|RR|SS|WW)/.test(clean)) {
      return true;
    }
    if (/[QXZ]/.test(clean) && !/(?:ZAIN|ZAK|ZUL|RIZ|AZIZ|FAIZ|HAFIZ|NAZ|MUZ|IZZ|QOM|FIQ|RIFQ|SYAFIQ|TAUFIQ|HAQ)/.test(clean)) {
      suspiciousWords++;
    }
    if (clean.length >= 6 && !INDONESIAN_NAME_WORDS.has(clean)) {
      suspiciousWords += 0.5;
    }
  }

  return suspiciousWords >= 1.5;
}

function scoreNameCandidate(name, authorityBonus = 0) {
  if (!name || name.length < 3 || name.length > 50) return -999;
  if (containsNonNameWord(name)) return -999;
  if (isLikelyOcrGibberishName(name)) return -999;

  const words = name.split(/\s+/);
  if (words.length > 6) return -999;
  const singleLetters = words.filter((w) => w.length === 1).length;
  if (singleLetters >= 2) return -999;

  if (words.length === 1 && name.length <= 3) return -999;

  let score = authorityBonus;
  score += Math.min(name.length, 24);
  if (words.length >= 2) score += 16;

  // Bonus besar jika kata-kata nama dikenali di kamus nama Indonesia (misalnya "KENTUT", "SAIDAN", "SULISTYONO")
  let knownWords = 0;
  for (const w of words) {
    if (INDONESIAN_NAME_WORDS.has(w)) {
      knownWords++;
      score += 45;
    }
  }
  if (words.length === 1 && knownWords === 1) {
    score += 25;
  }

  if (/[^A-Z\s.-]/.test(name)) score -= 30;
  if (name.includes('-')) score -= 10;
  return score;
}

function reconcileNameSpacingAcrossPasses(nameCandidates) {
  if (!Array.isArray(nameCandidates) || nameCandidates.length === 0) return '';

  const valid = nameCandidates
    .map((c) => ({
      name: cleanAlphaField(c.name, true),
      score: c.score,
    }))
    .filter(
      (c) =>
        c.name &&
        !containsPlaceOrCityWord(c.name) &&
        !isLikelyOcrGibberishName(c.name) &&
        scoreNameCandidate(c.name, 100) >= 0
    );

  if (valid.length === 0) return '';

  valid.sort((a, b) => b.score - a.score);
  const topName = valid[0].name;
  const targetCompact = topName.replace(/\s+/g, '');

  const sameLetterVariants = valid.filter((c) => c.name.replace(/\s+/g, '') === targetCompact);
  if (sameLetterVariants.length <= 1) return topName;

  function spacingQuality(nameStr) {
    const words = nameStr.split(/\s+/);
    let q = 0;
    for (const w of words) {
      if (w.length >= 2) q += 15;
      else q -= 25;
      if (INDONESIAN_NAME_WORDS.has(w)) q += 25;
    }
    return q;
  }

  sameLetterVariants.sort((a, b) => spacingQuality(b.name) - spacingQuality(a.name) || b.score - a.score);
  return sameLetterVariants[0].name;
}

function parseDateParts(dStr, mStr, yStr) {
  const dd = normalizeTokenLookalikes(dStr).replace(/\D/g, '').padStart(2, '0');
  const mm = normalizeTokenLookalikes(mStr).replace(/\D/g, '').padStart(2, '0');
  const yyyy = normalizeTokenLookalikes(yStr).replace(/\D/g, '');
  const dayNum = parseInt(dd, 10);
  const monthNum = parseInt(mm, 10);

  if (dayNum >= 1 && dayNum <= 31 && monthNum >= 1 && monthNum <= 12 && yyyy.length === 4) {
    return `${yyyy}-${mm}-${dd}`;
  }
  return '';
}

function cleanBirthPlaceValue(rawPlace) {
  let s = (rawPlace || '').trim();
  const sepIdx = Math.max(s.lastIndexOf(':'), s.lastIndexOf(';'));
  if (sepIdx !== -1) {
    s = s.slice(sepIdx + 1).trim();
  }

  // Hapus seluruh variasi label "Tempat/Tgl Lahir" yang menempel tanpa titik dua
  s = s.replace(
    /^.*?\b(?:T[eao]r?mp[ao][tv]?\s*[/\\|1lI.,\s-]*\s*(?:T[gq9][l1iI]\.?|T[ao]ngg[ao][l1]\.?)?\s*L[ao]?h[i1leEr]{0,3}|T[eao]r?mp[ao][tv]|T[gq9][l1iI]\.?|T[ao]ngg[ao][l1]\.?|L[ao]?h[i1leEr]{1,3})\b\s*[:;=\-.|]*\s*/i,
    ''
  );

  let cleaned = cleanAlphaField(s);
  cleaned = cleaned
    .replace(
      /^(?:T[EAO]R?MP[AO][TV]?|TEMPAVTGL|TEMPAVTGI|MPAT|PAT|VTGL|VTGI|T[GQ9][LI]|TANGGAL|L[AO]?H[ILER]{1,3}|AHIR|AHE|HIR|HER)\b\s*/i,
      ''
    )
    .replace(
      /^(?:T[EAO]R?MP[AO][TV]?|TEMPAVTGL|TEMPAVTGI|MPAT|PAT|VTGL|VTGI|T[GQ9][LI]|TANGGAL|L[AO]?H[ILER]{1,3}|AHIR|AHE|HIR|HER)\b\s*/i,
      ''
    )
    .trim();

  return cleaned;
}

function extractStandaloneDateFromLine(line) {
  const m = (line || '').match(
    /(?:^|[^0-9])([0-3OolI]\d)\s*[-/.=~—–_\s]+\s*([01OolI]\d)\s*[-/.=~—–_\s]+\s*((?:19|20)[0-9OolI]{2})(?:$|[^0-9])/
  );
  if (!m) return '';
  return parseDateParts(m[1], m[2], m[3]);
}

function extractKtpBirthInfo(lines) {
  let ttlLineIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /(?:T[eao]r?mp[ao][tv]?\s*[/\\|1lI.,\s-]*\s*(?:T[gq9][l1iI]\.?|T[ao]ngg[ao][l1]\.?)\s*L[ao]?h[i1leEr]{0,3}|T[eao]r?mp[ao][tv]\s+L[ao]?h[i1leEr]{0,3}|(?:T[gq9][l1iI]\.?|T[ao]ngg[ao][l1]\.?)\s*L[ao]?h[i1leEr]{0,3})\s*[:;=\-.|]*\s*(.*)$/i
    );
    if (!m) continue;

    ttlLineIdx = i;
    const val = m[1].trim();
    const dateMatch = val.match(
      /[,;./]?\s*([0-3OolI]\d)\s*[-/.=~—–_\s]+\s*([01OolI]\d)\s*[-/.=~—–_\s]+\s*((?:19|20)[0-9OolI]{2})/
    );

    if (dateMatch) {
      const rawPlace = val.slice(0, dateMatch.index);
      const birthPlace = cleanBirthPlaceValue(rawPlace);
      const birthDate = parseDateParts(dateMatch[1], dateMatch[2], dateMatch[3]);
      if (birthPlace && birthPlace.length >= 3 && !containsKtpLabelWord(birthPlace)) {
        return { birthPlace, birthDate, ttlLineIdx };
      }
    }

    // Kasus 2 baris: Baris ini berisi "Tempat/Tgl Lahir : KARANGANYAR", baris berikutnya berisi "13-09-1988"
    const partialDateMatch = val.match(/[,;./]?\s*\d{2}\s*[-/.=~—–_]\s*\d{2}/);
    const rawPlace = partialDateMatch ? val.slice(0, partialDateMatch.index) : val;
    const birthPlace = cleanBirthPlaceValue(rawPlace);

    let nextLineBirthDate = '';
    for (let step = 1; step <= 2 && i + step < lines.length; step++) {
      if (/Jenis\s*Kelamin|LAKI|PEREMPUAN|Alamat/i.test(lines[i + step])) break;
      const foundDate = extractStandaloneDateFromLine(lines[i + step]);
      if (foundDate) {
        nextLineBirthDate = foundDate;
        break;
      }
    }

    if (birthPlace && birthPlace.length >= 3 && !containsKtpLabelWord(birthPlace)) {
      return { birthPlace, birthDate: nextLineBirthDate, ttlLineIdx };
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const pattern = line.match(
      /([A-Za-z:;=\-.|/][A-Za-z\s:;=|.'/-]{2,45})[,;./]\s*([0-3OolI]\d)\s*[-/.=~—–_\s]+\s*([01OolI]\d)\s*[-/.=~—–_\s]+\s*((?:19|20)[0-9OolI]{2})/
    );
    if (!pattern) continue;

    const birthPlace = cleanBirthPlaceValue(pattern[1]);
    const birthDate = parseDateParts(pattern[2], pattern[3], pattern[4]);

    if (birthPlace.length >= 3 && !containsKtpLabelWord(birthPlace)) {
      return { birthPlace, birthDate, ttlLineIdx: i };
    }
  }

  // Fallback Value-Column Crop: baris kota tepat di atas baris tanggal berdiri sendiri (13-09-1988)
  for (let i = 1; i < lines.length; i++) {
    if (/Berlaku|LAKI|PEREMPUAN/i.test(lines[i])) continue;
    const foundDate = extractStandaloneDateFromLine(lines[i]);
    if (!foundDate) continue;
    const prevClean = cleanBirthPlaceValue(lines[i - 1]);
    if (prevClean.length >= 3 && !containsKtpLabelWord(prevClean) && !/\d/.test(prevClean)) {
      return { birthPlace: prevClean, birthDate: foundDate, ttlLineIdx: i - 1 };
    }
  }

  return { birthPlace: '', birthDate: '', ttlLineIdx };
}

function stripTrailingFieldBleed(rawVal) {
  return (rawVal || '').replace(
    /\s+(?:T[eao]r?mp[ao][tv]?|T[gq9][l1iI]|L[ao]?h[i1leEr]{1,3}|J[eo]n[i1l]s|K[eo]l[ao]m[i1l]n|A[l1I][ao][mn][ao]t|G[o0][l1I]\.?\s*D[ao]r[ao]h).*$/i,
    ''
  );
}

function extractKtpName(lines, nikLineIdx, ttlLineIdx, isValueColumnCrop = false) {
  let bestName = '';
  let bestScore = -999;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /(?:^|[^A-Za-z])(?:N[aA][rnm]{1,2}[aA]|H[aA][rnm][aA]|N[aA]m[oae])(?:\s+Lengkap)?\s*([:;=\-.]?)\s*(.+)$/i
    );
    if (!m) continue;
    const hasCleanSeparator = Boolean(m[1]);
    let rawVal = stripTrailingFieldBleed(m[2].trim());

    if (!hasCleanSeparator && /^[RBIl1|;]\s*[A-Z]{3,}/i.test(rawVal)) {
      rawVal = rawVal.replace(/^[RBIl1|;]\s*/i, '');
    }

    const singleLineCand = cleanAlphaField(rawVal, true);
    const singleScore = scoreNameCandidate(singleLineCand, hasCleanSeparator ? 210 : 175);
    if (singleScore > bestScore) {
      bestScore = singleScore;
      bestName = singleLineCand;
    }

    if (i + 1 < lines.length && (ttlLineIdx === -1 || i + 1 < ttlLineIdx)) {
      const nextLineRaw = stripTrailingFieldBleed(lines[i + 1].trim());
      if (nextLineRaw && !/\d/.test(nextLineRaw) && !containsNonNameWord(nextLineRaw)) {
        const multiLineCand = cleanAlphaField(`${rawVal} ${nextLineRaw}`, true);
        const multiScore = scoreNameCandidate(multiLineCand, (hasCleanSeparator ? 210 : 175) + 8);
        if (multiScore > bestScore) {
          bestScore = multiScore;
          bestName = multiLineCand;
        }
      }
    }
  }

  if (bestName) {
    return { name: bestName, score: bestScore };
  }

  const dateLineIdx = lines.findIndex((l) =>
    /(?:\d{2}\s*[-/.]\s*\d{2}\s*[-/.]\s*(?:19|20)\d{2}|[A-Za-z]{3,}\s*,\s*\d{1,2}\s*[-/.])/.test(l)
  );

  for (let i = 0; i < lines.length; i++) {
    const rawLine = stripTrailingFieldBleed(lines[i].trim());
    if (!/^['"‘’“”:|]/.test(rawLine)) continue;
    if (dateLineIdx > 0 && i >= dateLineIdx) continue;
    const candidate = cleanAlphaField(rawLine, true);
    const sc = scoreNameCandidate(candidate, 145);
    if (sc > bestScore) {
      bestScore = sc;
      bestName = candidate;
    }
  }

  if (dateLineIdx > 0) {
    const beforeDateLine = stripTrailingFieldBleed(lines[dateLineIdx - 1].trim());
    const candidate = cleanAlphaField(beforeDateLine, true);
    const sc = scoreNameCandidate(candidate, 130);
    if (sc > bestScore) {
      bestScore = sc;
      bestName = candidate;
    }
  }

  if (bestName) {
    return { name: bestName, score: bestScore };
  }

  if (isValueColumnCrop) {
    if (ttlLineIdx > 0) {
      const candidate = cleanAlphaField(stripTrailingFieldBleed(lines[ttlLineIdx - 1]), true);
      const sc = scoreNameCandidate(candidate, 125);
      if (sc > bestScore) {
        bestScore = sc;
        bestName = candidate;
      }
    }
    if (!bestName) {
      for (let i = 0; i < Math.min(2, lines.length); i++) {
        if (/\d{2}[-/.]\d{2}[-/.]\d{4}/.test(lines[i])) break;
        const candidate = cleanAlphaField(stripTrailingFieldBleed(lines[i]), true);
        const sc = scoreNameCandidate(candidate, 105);
        if (sc > bestScore) {
          bestScore = sc;
          bestName = candidate;
        }
      }
    }
    return { name: bestName, score: bestScore };
  }

  const candidateIndices = [];
  if (ttlLineIdx > 0) candidateIndices.push(ttlLineIdx - 1);
  if (nikLineIdx >= 0 && nikLineIdx + 1 < lines.length && nikLineIdx + 1 !== ttlLineIdx) {
    candidateIndices.push(nikLineIdx + 1);
  }

  for (const idx of candidateIndices) {
    const rawLine = lines[idx].trim();
    if (!rawLine) continue;

    const colonSplit = rawLine.split(/[:;=]/);
    const valuePart = colonSplit.length >= 2 ? colonSplit.slice(1).join(' ') : rawLine;
    const candidate = cleanAlphaField(stripTrailingFieldBleed(valuePart), true);
    const sc = scoreNameCandidate(candidate, 55);
    if (sc > bestScore) {
      bestScore = sc;
      bestName = candidate;
    }
  }

  return { name: bestName, score: bestScore };
}

function extractKtpGender(lines) {
  for (const line of lines) {
    if (/PEREMPUAN|WANITA|\bFEMALE\b/i.test(line)) return 'Perempuan';
    if (/LAKI|\bMALE\b/i.test(line)) return 'Laki-laki';
  }
  return '';
}

function normalizeAddressAreaWords(text) {
  return (text || '')
    .replace(/\b([A-Z]{4,})(BARAT|TIMUR|UTARA|SELATAN|TENGAH|RAYA|BARU|LAMA|INDAH|PERMAI)\b/g, '$1 $2')
    .replace(/\bDURIPU[LO]\b/g, 'DURI PULO')
    .replace(/\bDURI\s+PU[LO]\b/g, 'DURI PULO');
}

function cleanStreetText(raw) {
  let cleaned = stripNoiseChars(cleanKtpPunctuation(raw))
    .replace(/^\s*\d{1,2}\s+(?=[A-Za-z]{2,})/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  cleaned = cleaned.replace(/^(?:CJA|JA|J[1LI]|JLN)\.?\s+/, 'JL. ');
  cleaned = normalizeAddressAreaWords(cleaned);
  cleaned = cleaned
    .replace(/([A-Z])NO\.?\s*(\d+)\b/g, '$1 NO. $2')
    .replace(/\bNO\.?\s*(\d+)\b/g, 'NO. $1')
    .replace(/\s+[-–—\s]*$/g, '')
    .trim();
  return cleaned;
}

function extractKtpAddress(lines, isValueColumnCrop = false) {
  let alamatIdx = -1;
  let firstStreet = '';

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/(?:^|[^A-Za-z])(?:A[l1I][ao][mn][ao]t|AIamat)\s*[:;=\-.]?\s*(.*)$/i);
    if (m) {
      alamatIdx = i;
      firstStreet = cleanStreetText(m[1]);
      break;
    }
  }

  if (alamatIdx === -1 && isValueColumnCrop) {
    for (let i = 0; i < lines.length; i++) {
      if (/PEREMPUAN|WANITA|\bFEMALE\b|LAKI|\bMALE\b/i.test(lines[i]) && i + 1 < lines.length) {
        alamatIdx = i + 1;
        firstStreet = cleanStreetText(lines[alamatIdx]);
        break;
      }
    }
  }

  const streetParts = firstStreet ? [firstStreet] : [];
  const subParts = [];

  const startIdx = alamatIdx !== -1 ? alamatIdx + 1 : 0;
  const endIdx = alamatIdx !== -1 ? Math.min(lines.length - 1, alamatIdx + 5) : lines.length - 1;

  for (let j = startIdx; j <= endIdx; j++) {
    const line = lines[j].trim();
    if (!line) continue;

    if (
      alamatIdx !== -1 &&
      /(?:^|[^A-Za-z])(?:Agama|Kepercayaan|Status|Perkawinan|Pekerjaan|Kewarganegaraan|Berlaku|ISLAM|KRISTEN|CHRISTIAN|KATOLIK|HINDU|BUDDHA|KONGHUCU|KAWIN|BELUM|CERAI)\b/i.test(
        line
      )
    ) {
      break;
    }

    const rtMatch = line.match(/(?:^|[^A-Za-z])(?:RT\s*[/\\|1lI]?\s*RW|RITRW|RTIRW)\s*[:;=\-.]?\s*(.*)$/i);
    if (rtMatch) {
      const rawRt = normalizeTokenLookalikes(rtMatch[1]);
      const pair = rawRt.match(/(\d{1,3})\s*[/\\|1lI-]?\s*(\d{1,3})/);
      if (pair) {
        subParts.push(`RT/RW ${pair[1].padStart(3, '0')}/${pair[2].padStart(3, '0')}`);
      } else {
        const cleanedRt = extractPureDigitsFromToken(rtMatch[1]);
        if (cleanedRt && cleanedRt.length >= 2) {
          subParts.push(`RT/RW ${cleanedRt}`);
        }
      }
      continue;
    }

    if (isValueColumnCrop) {
      const bareRt = normalizeTokenLookalikes(line).match(/^[:;=\-.|\s]*(\d{2,3})\s*[/\\|1lI-]\s*(\d{2,3})$/);
      if (bareRt) {
        subParts.push(`RT/RW ${bareRt[1].padStart(3, '0')}/${bareRt[2].padStart(3, '0')}`);
        continue;
      }
    }

    const kelMatch = line.match(
      /(?:^|[^A-Za-z])(?:Ke[l1I]\s*[/\\|1lI]?\s*Desa|KevDesa|KelDesa|Kelurahan|Desa)\s*[:;=\-.]?\s*(.+)$/i
    );
    if (kelMatch) {
      const kelVal = normalizeAddressAreaWords(cleanAlphaField(kelMatch[1]));
      if (kelVal && !containsKtpLabelWord(kelVal)) subParts.push(`KEL. ${kelVal}`);
      continue;
    }

    const kecMatch = line.match(/(?:^|[^A-Za-z])(?:Kecamatan|Kec\.?)\s*[:;=\-.]?\s*(.+)$/i);
    if (kecMatch) {
      const kecVal = normalizeAddressAreaWords(cleanAlphaField(kecMatch[1]));
      if (kecVal && !containsKtpLabelWord(kecVal)) subParts.push(`KEC. ${kecVal}`);
      continue;
    }

    if (isValueColumnCrop && subParts.length >= 1 && !containsKtpLabelWord(line)) {
      const bareArea = normalizeAddressAreaWords(cleanAlphaField(line));
      if (bareArea.length >= 3) {
        if (subParts.length === 1) {
          subParts.push(`KEL. ${bareArea}`);
          continue;
        }
        if (subParts.length === 2) {
          subParts.push(`KEC. ${bareArea}`);
          continue;
        }
      }
    }

    if (
      alamatIdx !== -1 &&
      j === alamatIdx + 1 &&
      subParts.length === 0 &&
      !containsKtpLabelWord(line) &&
      !/\bRT\b|\bRW\b/i.test(line)
    ) {
      const cont = cleanStreetText(line);
      if (cont.length >= 3) {
        streetParts.push(cont);
      }
    }
  }

  const fullStreet = streetParts.join(' ').replace(/\s+/g, ' ').trim();
  return [fullStreet, ...subParts].filter(Boolean).join(', ');
}

function cleanOccupationValue(rawVal) {
  const rawUpper = (rawVal || '').toUpperCase();

  for (const entry of STANDARD_KTP_OCCUPATIONS) {
    if (entry.pattern.test(rawUpper)) {
      return entry.label;
    }
  }

  let cleaned = cleanKtpPunctuation(rawVal)
    .replace(/['"‘’“”|=_—–~*+<>[\]{}:;€£¥$^`@#&%©®°•·]/g, ' ')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  cleaned = cleaned
    .replace(/^[A-Z]\s+(?=[A-Z]{3,})/, '')
    .replace(/\s+(?:[A-Z0-9]{1,2}|[0-9]+[A-Z]*)\s*$/, '')
    .trim();

  const parts = cleaned
    .split('/')
    .map((seg) => cleanAlphaField(seg))
    .filter(Boolean);

  return parts.join('/');
}

function extractKtpOccupation(lines) {
  let statusIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/Status\s*Perkawinan|Perkawinan|\b(?:KAWIN|BELUM\s*KAWIN|CERAI)\b/i.test(line)) {
      statusIdx = i;
    }

    const m = line.match(/(?:^|[^A-Za-z])P[eo]k[eo]rj[ao]{1,2}n\s*[:;=\-.]?\s*(.+)$/i);
    if (!m) continue;

    const val = cleanOccupationValue(m[1]);
    if (val.length >= 3 && !containsKtpLabelWord(val)) {
      return val;
    }
  }

  if (statusIdx >= 0 && statusIdx + 1 < lines.length) {
    const nextLine = lines[statusIdx + 1].trim();
    if (nextLine && !/Kewarganegaraan|WNI|WNA|Berlaku/i.test(nextLine)) {
      const colonSplit = nextLine.split(/[:;=]/);
      const rawVal = colonSplit.length >= 2 ? colonSplit.slice(1).join(' ') : nextLine;
      const val = cleanOccupationValue(rawVal);
      if (val.length >= 3 && !containsKtpLabelWord(val)) {
        return val;
      }
    }
  }

  return '';
}

function parseKtpFieldsFromText(
  rawText,
  knownHeaderProvCode = '',
  knownHeaderKabCode = '',
  knownDateParts = { expectedDateCode: '', expectedMonthYear: '', expectedDayMod40: '' },
  isValueColumnCrop = false
) {
  const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);
  const { provCode, kabCode } = extractHeaderLocationCodes(rawText);
  const headerProvCode = provCode || knownHeaderProvCode;
  const headerKabCode = kabCode || knownHeaderKabCode;

  const { birthPlace, birthDate, ttlLineIdx } = extractKtpBirthInfo(lines);
  const gender = extractKtpGender(lines);
  const builtDateParts = buildExpectedNikDateParts(birthDate, gender);
  const effectiveDateParts = {
    expectedDateCode: builtDateParts.expectedDateCode || knownDateParts.expectedDateCode || '',
    expectedMonthYear: builtDateParts.expectedMonthYear || knownDateParts.expectedMonthYear || '',
    expectedDayMod40: builtDateParts.expectedDayMod40 || knownDateParts.expectedDayMod40 || '',
  };

  let bestValidNik = '';
  let bestNikScore = -999;
  let fallback16 = '';
  let nikLineIdx = -1;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const labelMatch = line.match(/(?:N[I1l|]K|HIK)\s*[:;=\-.]?\s*(.+)$/i);
    if (!labelMatch) continue;

    const rawAfter = labelMatch[1].trim();
    const variants = [rawAfter];
    if (/^[lIi|!1]\s+/.test(rawAfter)) {
      variants.push(rawAfter.replace(/^[lIi|!1]\s+/, ''));
    }

    for (const afterLabel of variants) {
      const tokens = afterLabel.trim().split(/\s+/);
      const digitTokens = tokens.map(extractPureDigitsFromToken).filter(Boolean);
      const joined = digitTokens.join('');

      const { valid, fallback, score } = extractBestNikFromDigitStream(
        joined,
        headerProvCode,
        headerKabCode,
        effectiveDateParts.expectedDateCode,
        effectiveDateParts.expectedMonthYear,
        effectiveDateParts.expectedDayMod40,
        true
      );
      if (valid && score > bestNikScore) {
        bestNikScore = score;
        bestValidNik = valid;
        nikLineIdx = idx;
      }
      if (fallback && !fallback16) {
        fallback16 = fallback;
        if (nikLineIdx === -1) nikLineIdx = idx;
      }
    }
  }

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const tokens = line.trim().split(/\s+/);
    const digitTokens = tokens
      .map(extractPureDigitsFromToken)
      .filter((d) => d.length >= 2);

    const joined = digitTokens.join('');
    const { valid, fallback, score } = extractBestNikFromDigitStream(
      joined,
      headerProvCode,
      headerKabCode,
      effectiveDateParts.expectedDateCode,
      effectiveDateParts.expectedMonthYear,
      effectiveDateParts.expectedDayMod40,
      false
    );
    if (valid && score > bestNikScore) {
      bestNikScore = score;
      bestValidNik = valid;
      if (nikLineIdx === -1) nikLineIdx = idx;
    }
    if (fallback && !fallback16) {
      fallback16 = fallback;
      if (nikLineIdx === -1) nikLineIdx = idx;
    }
  }

  const { name: customerName, score: nameScore } = extractKtpName(
    lines,
    nikLineIdx,
    ttlLineIdx,
    isValueColumnCrop
  );
  const address = extractKtpAddress(lines, isValueColumnCrop);
  const occupation = extractKtpOccupation(lines);

  return {
    nik: bestValidNik || fallback16 || '',
    nikScore: bestNikScore,
    headerProvCode,
    headerKabCode,
    dateParts: effectiveDateParts,
    customerName,
    nameScore,
    birthPlace,
    birthDate,
    gender,
    address,
    occupation,
  };
}

function cleanAndFixAccountCandidate(rawDigits) {
  if (!rawDigits) return '';
  let acc = rawDigits;

  if (acc.length === 14 && acc.startsWith('11')) {
    acc = acc.slice(1);
  }
  if (acc.length === 14 && (acc.startsWith('1') || acc.startsWith('0'))) {
    acc = acc.slice(0, 13);
  }
  if (acc.length === 13 && acc.startsWith('19')) {
    acc = '13' + acc.slice(2);
  }

  return acc;
}

function parseRekeningFromText(rawText) {
  let detectedProduct = '';
  if (/simpel|pelajar/i.test(rawText)) {
    detectedProduct = 'Tabungan Simpanan Pelajar';
  } else if (/payroll/i.test(rawText)) {
    detectedProduct = 'Tabungan Payroll';
  } else if (/now/i.test(rawText)) {
    detectedProduct = 'Tabungan Now';
  }

  const lines = rawText.split('\n');
  let best13 = '';
  let fallbackDigits = '';

  for (const line of lines) {
    if (/rp/i.test(line)) continue;
    const tokens = line.trim().split(/\s+/);

    for (const rawToken of tokens) {
      const normalized = extractPureDigitsFromToken(rawToken);
      if (normalized.length < 10) continue;

      const fixed = cleanAndFixAccountCandidate(normalized);
      if (fixed.length === 13 && (fixed.startsWith('1') || fixed.startsWith('0'))) {
        best13 = fixed;
        break;
      }
      if (!fallbackDigits && fixed.length >= 10 && fixed.length <= 13) {
        fallbackDigits = fixed;
      }
    }
    if (best13) break;
  }

  if (!best13) {
    for (const line of lines) {
      if (/rp/i.test(line)) continue;
      const filteredTokens = line
        .trim()
        .split(/\s+/)
        .map(extractPureDigitsFromToken)
        .filter((d) => d.length >= 2);

      const joined = filteredTokens.join('');
      if (joined.length >= 10) {
        const fixed = cleanAndFixAccountCandidate(joined);
        if (fixed.length === 13 && (fixed.startsWith('1') || fixed.startsWith('0'))) {
          best13 = fixed;
          break;
        }
        if (!fallbackDigits && fixed.length >= 10) {
          fallbackDigits = fixed;
        }
      }
    }
  }

  return {
    accountNumber: best13 || fallbackDigits || '',
    detectedProduct,
  };
}

export async function extractTextFromImage(imageSource, mode = 'rekening', onProgress, options = {}) {
  let worker = null;
  let prepared = null;
  let progress = 0;
  const report = (p, stage) => { progress=Math.max(progress,Math.min(99,Math.round(p))); onProgress?.(progress,stage); };
  try {
    const localAssets=new URL(import.meta.env.BASE_URL+'ocr-assets/'+OCR_ASSET_VERSION+'/tess/',location.origin).href;
    if(mode==='ktp'){
      report(4,'Mempersiapkan foto');
      prepared=options.camera?await prepareMobileKtp(imageSource):{original:await loadImageElement(imageSource),cropped:false};
      prepared.source ||= prepared.original;
      report(8,'Memuat OCR engine');
    }
    const workerPromise = createWorker('eng', 1, {
      workerPath: localAssets+'worker.min.js',
      corePath: localAssets+'core/',
      langPath: localAssets+'lang/',
      workerBlobURL: false,
      cachePath: OCR_CACHE_PATH,
      logger: (m) => {
        if (mode !== 'ktp' && m.status === 'recognizing text' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      },
    });

    if (mode === 'ktp') {
      // A failed or stalled initialization must not prevent the independent ONNX engine.
      let timer, expired=false;
      try {
        worker=await Promise.race([workerPromise,new Promise((_,reject)=>{
          timer=setTimeout(()=>{expired=true;reject(new Error('OCR initialization timeout'));},45000);
        })]);
      } finally {
        clearTimeout(timer);
        if(expired)workerPromise.then(w=>w.terminate()).catch(()=>{});
      }
      console.info('[L-Rekap OCR '+APP_RELEASE+'] Tesseract initialized');
      report(15,'Memproses gambar KTP');
      const primary=prepared.cropped?(p,label)=>report(15+p*.74,label):(p,label)=>report(15+p*.83,label);
      let result=await extractKtpV2(worker,prepared.source,primary);
      // A suspicious or incomplete crop never replaces the proven original-image pipeline.
      if(prepared.cropped&&(!result.nik||!result.customerName||!result.birthDate||
          result.warnings.some(w=>/NIK|Nama|Tanggal lahir|model lokal/i.test(w)))){
        report(89,'Memeriksa ulang foto asli');
        result=await extractKtpV2(worker,prepared.original,(p,label)=>report(89+p*.09,'Foto asli: '+label),false);
      }
      report(99,'Menyelesaikan hasil');
      return result;
    }
    worker=await workerPromise;

    const { primaryUrl, secondaryUrl } = await prepareImagesForOCR(imageSource, mode);

    if (mode === 'rekening') {
      const res1 = await worker.recognize(primaryUrl);
      let parsed = parseRekeningFromText(res1.data.text || '');

      if (parsed.accountNumber.length !== 13 && secondaryUrl) {
        const res2 = await worker.recognize(secondaryUrl);
        const parsed2 = parseRekeningFromText(res2.data.text || '');

        if (parsed2.accountNumber.length === 13) {
          parsed.accountNumber = parsed2.accountNumber;
        } else if (parsed2.accountNumber.length > parsed.accountNumber.length) {
          parsed.accountNumber = parsed2.accountNumber;
        }
        if (!parsed.detectedProduct && parsed2.detectedProduct) {
          parsed.detectedProduct = parsed2.detectedProduct;
        }
      }

      return parsed;
    }

    if (mode === 'outlet') {
      const { data } = await worker.recognize(primaryUrl);
      const rawText = data.text || '';
      const lines = rawText.split('\n').map((l) => l.trim().toUpperCase());
      const patternMatch = rawText.toUpperCase().match(/[A-Z]{2,5}-[A-Z0-9]{2,5}-\d{2,5}/);
      if (patternMatch) return patternMatch[0];

      const fallbackLine = lines.find((l) => l.length >= 5 && l.length <= 20 && /[A-Z0-9-]/.test(l));
      return fallbackLine || '';
    }

    return '';
  } catch (error) {
    if (mode === 'ktp') {
      console.warn('[L-Rekap OCR '+APP_RELEASE+'] Tesseract pipeline failed; trying ONNX independently');
      const result={nik:'',customerName:'',birthPlace:'',birthDate:'',gender:'',address:'',occupation:'',warnings:['Tesseract tidak berhasil; periksa hasil model lokal dengan foto asli.']};
      report(90,'Mencoba model OCR lokal');
      try{
        const modelContext={suggestionEvidence:[]};
        await v3LocalEnhance(prepared?.source||imageSource,result,modelContext);
        if(result.nik&&!isValidIndonesianNIKStructure(result.nik))result.nik='';
        if(result.nik&&result.birthDate&&!v24DateMatchesNik(result.birthDate,result.nik))result.warnings.push('NIK dan tanggal lahir berbeda; periksa keduanya.');
        attachKtpSuggestions(result,[],{},modelContext.suggestionEvidence);
      }catch{result.warnings.push('Model OCR lokal juga gagal; isi manual atau foto ulang.');}
      report(99,'Menyelesaikan hasil');
      return result;
    }
    console.error('OCR Error:', error);
    return mode === 'rekening' ? { accountNumber: '', detectedProduct: '' } : '';
  } finally {
    if (worker) {
      try { await worker.terminate(); } catch { /* do not discard a completed OCR result */ }
    }
  }
}
// L'Rekap OCR V2 — add to the existing src/utils/ocr.js module.
// No extra dependencies. Confidence thresholds are heuristics, not probabilities.
const V2_LABELS = {
  nik: /^\s*(?:N[I1L|]K|HIK)\b\s*[:;=.]?\s*/i,
  customerName: /^\s*(?:NAMA(?:\s+LENGKAP)?|NAME)\b\s*[:;=.]?\s*/i,
  birthDate: /^\s*(?:TEMPAT\s*[/,]?\s*TGL\.?\s*LAHIR|TEMPAT\s*[/,]?\s*TANGGAL\s*LAHIR|PLACE\s*[/,]?\s*DATE\s*OF\s*BIRTH)\s*[:;=.]?\s*/i
};
const V2_FIELD = /^(?:NIK|NAMA|NAME|TEMPAT|JENIS|GOL\.?\s*DARAH|ALAMAT|RT\s*\/|KEL\.?\s*\/|KECAMATAN|AGAMA|STATUS|PEKERJAAN|KEWARGANEGARAAN|BERLAKU|PROVINSI|KABUPATEN|KOTA)\b/i;
const v2Norm = x => String(x ?? '').normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
function v2Name(raw) {
  const s = v2Norm(raw).replace(/^[:;=|*#~_"\s]+|[:;=|*#~_"\s]+$/g, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toUpperCase();
  if (!s || s.length > 120 || V2_FIELD.test(s) || !/^\p{L}+(?:[ .'-]\p{L}+)*\.?$/u.test(s)) return '';
  return s; // Do not silently drop digits, insert letters, or apply a name dictionary.
}
function v2Nik(raw) {
  const s = v2Norm(raw).replace(/^[:;=\s]+|[:;=\s]+$/g, '').replace(/[ \t]/g, '');
  return /^\d{16}$/.test(s) ? s : '';
}
function v2Date(raw) {
  const matches = [...v2Norm(raw).matchAll(/(?<!\d)(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4})(?!\d)/g)];
  if (matches.length !== 1) return '';
  const [,d,m,y] = matches[0];
  const day=+d, month=+m, year=+y, dt=new Date(Date.UTC(year,month-1,day));
  if(year<1900 || dt>new Date() || dt.getUTCDate()!==day || dt.getUTCMonth()!==month-1) return '';
  return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
}
function v2Lines(data) {
  if (Array.isArray(data.lines) && data.lines.length) return data.lines.map(l => ({...l,text:v2Norm(l.text)})).filter(l=>l.text);
  return String(data.text || '').split(/\r?\n/).map(text=>({text:v2Norm(text),confidence:data.confidence})).filter(l=>l.text);
}
function v2Read(data) {
  const lines=v2Lines(data), out=[];
  for(let i=0;i<lines.length;i++) {
    const l=lines[i];
    for(const [field,rx] of Object.entries(V2_LABELS)) {
      if(!rx.test(l.text)) continue;
      let value=l.text.replace(rx,'');
      if(field==='customerName') value=value.split(/\s+(?:TEMPAT\s*[/,]?\s*TGL\.?\s*LAHIR|JENIS\s*KELAMIN|ALAMAT)\s*[:;]/i)[0];
      const clean=field==='nik'?v2Nik:field==='customerName'?v2Name:v2Date;
      let result=clean(value), target=l;
      const next=lines[i+1];
      if(!result && next && !V2_FIELD.test(next.text) && ((field==='birthDate' && !/\d{1,2}\s*[-/.]\s*\d/.test(value)) || !value.trim())) {
        result=clean(next.text); if(result) target=next;
      }
      out.push({field,value:result,line:target,anchor:l,conf:target.confidence??data.confidence??0});
    }
  }
  return out;
}
function v2Pick(rows,field) {
  const pool=rows.filter(r=>r.field===field && r.value && Number.isFinite(r.conf));
  const groups=new Map();
  for(const r of pool) {
    if(!groups.has(r.value)) groups.set(r.value,new Map());
    const g=groups.get(r.value), prev=g.get(r.family);
    if(!prev || r.conf>prev.conf) g.set(r.family,r);
  }
  const ranked=[...groups].map(([value,g])=>{
    const a=[...g.values()];
    const good=a.filter(r=>r.conf>=55).length;
    const high=Math.max(...a.map(r=>r.conf));
    return {value,good,high,score:a.reduce((s,r)=>s+Math.max(0,r.conf-35),0)};
  }).sort((a,b)=>b.score-a.score);
  const [a,b]=ranked;
  if(!a) return '';
  // Require agreement across preprocessing/crop families.
  if(b && (a.good<2 || a.score-b.score<45 || b.high>=80)) return '';
  if(a.good>=2 && a.high>=65) return a.value;
  // A single pass can be clean but is not sufficiently corroborated for auto-fill.
  return '';
}
async function v2Focus(worker,url,line,field) {
  const b=line?.bbox;
  if(!b || b.x1-b.x0<12 || b.y1-b.y0<5) return [];
  const img=await loadImageElement(url);
  const h=b.y1-b.y0, x=Math.max(0,Math.floor(b.x0-h*.35)), y=Math.max(0,Math.floor(b.y0-h*.22));
  const w=Math.min(img.width-x,Math.ceil(b.x1-x+h*.35)), sh=Math.min(img.height-y,Math.ceil(b.y1-y+h*.22));
  if(w<12 || sh<5) return [];
  const scale=Math.min(4,Math.max(1,64/sh),2000/w), pad=20;
  const c=document.createElement('canvas'); c.width=Math.ceil(w*scale)+2*pad;c.height=Math.ceil(sh*scale)+2*pad;
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(img,x,y,w,sh,pad,pad,w*scale,sh*scale);
  const out=[];
  for(const psm of ['7','13']) {
    await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:'',preserve_interword_spaces:'1'});
    const {data}=await worker.recognize(c);
    // Only accept the known field label, or a date on an anchored continuation line.
    const hit=v2Read(data).find(r=>r.field===field && r.value);
    const direct=field==='birthDate'&&!V2_LABELS.birthDate.test(line.text)?v2Date(data.text):'';
    if(hit || direct) out.push({field,value:hit?.value||direct,conf:hit?.conf??data.confidence??0,family:'focus'});
  }
  return out;
}
// Expose observed alternatives only, without changing the selected OCR result.
function attachKtpSuggestions(best,evidence=[],other={},model=[]){
  const fields=['nik','customerName','birthDate','birthPlace','gender','address','occupation'];
  const suggestions={};
  for(const field of fields){
    const rows=[...evidence.filter(r=>r.field===field),...model.filter(r=>r.field===field),...(other[field]||[]).map(r=>({...r,family:'secondary'}))];
    const groups=new Map();
    for(const r of rows){
      const value=String(r.value||'').trim().replace(/\s+/g,' ');
      const conf=Number(r.conf);
      if(!value||!Number.isFinite(conf)||conf<55||value.length>240)continue;
      if(field==='nik'&&!isValidIndonesianNIKStructure(value))continue;
      if(field==='birthDate'&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value))continue;
      if(field==='gender'&&!['Laki-laki','Perempuan'].includes(value))continue;
      const key=value.toUpperCase(),g=groups.get(key)||{value,score:0,families:new Map()};
      const family=r.family||'unknown';
      g.families.set(family,Math.max(g.families.get(family)||0,conf));
      g.score=[...g.families.values()].reduce((a,b)=>a+b,0);
      groups.set(key,g);
    }
    const ranked=[...groups.values()].sort((a,b)=>b.score-a.score);
    // A matching single result needs no UI. A missing result or genuine
    // disagreement remains selectable and requires manual review.
    const current=String(best[field]||'').trim().toUpperCase();
    if(ranked.some(r=>r.value.toUpperCase()!==current)){
      const options=ranked.slice(0,3).map(r=>r.value);
      if(options.length)suggestions[field]=options;
    }
  }
  best.suggestions=suggestions;
  return best;
}

async function extractKtpV2(worker,imageSource,report=()=>{},allowFast=true) {
  report(2,'Menyiapkan potongan teks');
  const p=await buildKtpPasses(imageSource);
  report(12,'Membaca identitas');
  const best={nik:'',customerName:'',birthPlace:'',birthDate:'',gender:'',address:'',occupation:'',warnings:[]};
  const evidence=[], targets={}, digitSources=[], other={birthPlace:[],gender:[],address:[],occupation:[]};
  const passes=[['gray',p.leftBlockUrl,false],['binary',p.leftOtsuUrl,false],['identity',p.identityBandUrl,false],['values',p.valueColumnUrl,true]];
  for(const [index,[family,url,isValue]] of passes.entries()) {
    if(!url) continue;
    report(13+index*7,'Membaca identitas ('+(index+1)+'/'+passes.length+')');
    await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'',preserve_interword_spaces:'1'});
    const {data}=await worker.recognize(url);
    for(const hit of v2Read(data)) {
      if(hit.value) evidence.push({...hit,family});
      if(!isValue && hit.line?.bbox && (!targets[hit.field] || hit.conf>targets[hit.field].conf)) targets[hit.field]={...hit,url};
    }
    // Keep existing parser for secondary fields only. Never consume its repaired NIK/name/DOB.
    if(family!=='identity') {
      const parsed=parseKtpFieldsFromText(data.text||'', '', '', undefined, isValue);
      for(const key of Object.keys(other)) if(parsed[key]) other[key].push({value:parsed[key],conf:data.confidence??0});
    }
  }
  if(!evidence.length && p.getRotatedUrl) {
    const rotatedUrl=p.getRotatedUrl();
    await worker.setParameters({tessedit_pageseg_mode:'3',tessedit_char_whitelist:''});
    const {data}=await worker.recognize(rotatedUrl);
    for(const hit of v2Read(data)) {if(hit.value)evidence.push({...hit,family:'rotated'});if(hit.line?.bbox)targets[hit.field]={...hit,url:rotatedUrl};}
  }
  // Fast path only when multiple Tesseract passes AND independent ONNX agree exactly.
  // Single-word names and any ambiguous evidence retain the full recovery path.
  if(allowFast){
    const probe={...best,warnings:[]};
    for(const field of Object.keys(V2_LABELS))probe[field]=v2Pick(evidence,field);
    const strong=Object.keys(V2_LABELS).every(field=>{
      const rows=evidence.filter(r=>r.field===field&&r.value);
      return probe[field]&&rows.every(r=>r.value===probe[field])&&
        new Set(rows.filter(r=>r.conf>=80).map(r=>r.family)).size>=2;
    });
    if(strong&&probe.customerName.includes(' ')&&isValidIndonesianNIKStructure(probe.nik)&&v24DateMatchesNik(probe.birthDate,probe.nik)){
      report(41,'Memverifikasi identitas dengan model lokal');
      try{
        const modelContext={suggestionEvidence:[]};
        const verified=await v3LocalEnhance(imageSource,probe,modelContext);
        if(verified===3&&!probe.warnings.length){
          for(const [key,arr] of Object.entries(other)){
            const sorted=arr.sort((a,b)=>arr.filter(x=>x.value===b.value).length-arr.filter(x=>x.value===a.value).length||b.conf-a.conf);
            probe[key]=v2Norm(sorted[0]?.value).replace(/^[*|:;=_~]+\s*|\s*[*|:;=_~]+$/g,'').replace(/\s+/g,' ');
          }
          console.info('[L-Rekap OCR '+APP_RELEASE+'] Verified fast path');
          report(100,'Identitas terverifikasi');
          return attachKtpSuggestions(probe,evidence,other,modelContext.suggestionEvidence);
        }
      }catch{/* retain the full recovery path */}
    }
  }
  report(45,'Memeriksa digit NIK');
  for(const strip of (p.nikZoomData?.strips||[])) {
    try {
      await worker.setParameters({tessedit_pageseg_mode:strip.psm||'7',tessedit_char_whitelist:'0123456789',preserve_interword_spaces:'1'});
      const {data}=await worker.recognize(strip.url);
      const value=v2Nik(data.text);
      if(value) {
        evidence.push({field:'nik',value,conf:data.confidence??0,family:'nik-strip'});
        const symbols=(data.symbols||[]).filter(x=>/^\d$/.test(x.text));
        if(symbols.length===16 && symbols.map(x=>x.text).join('')===value && symbols.every(x=>x.bbox && x.bbox.x1-x.bbox.x0>=3 && x.bbox.y1-x.bbox.y0>=7)) digitSources.push({url:strip.url,symbols});
      }
    } catch { /* other passes remain available */ }
  }
  report(55,'Memverifikasi field utama');
  for(const field of Object.keys(V2_LABELS)) {
    if(!v2Pick(evidence,field) && targets[field]) {
      try { evidence.push(...await v2Focus(worker,targets[field].url,targets[field].line,field)); } catch { /* leave unresolved */ }
    }
    best[field]=v2Pick(evidence,field);
  }
  if(!best.nik) {
    try { best.nik=await v2ResolveDigits(worker,evidence,digitSources); } catch { /* leave unresolved */ }
  }
  report(65,'Memulihkan hasil yang belum terbaca');
  const missing=['nik','customerName','birthDate'].filter(key=>!best[key]);
  if(missing.length) {
    try { evidence.push(...await v22Recover(worker,imageSource,missing)); } catch { /* existing evidence remains */ }
    // Date first: use printed date as weak corroboration, never as digit repair.
    for(const field of ['birthDate','customerName','nik']) {
      if(best[field]) continue;
      const picked=v22Choose(evidence,field,best.birthDate);
      if(picked) {
        best[field]=picked;
        const label=field==='nik'?'NIK':field==='customerName'?'Nama':'Tanggal lahir';
        best.warnings.push(label+' hasil OCR sementara; cocokkan dengan foto asli.');
      }
    }
  }
  // V2.3: recover missing NIK and restore name spacing from original pixels.
  const v24Context={scans:[],suggestionEvidence:[]};
  report(75,'Memeriksa digit dan spasi nama');
  try { await v23Enhance(worker,imageSource,evidence,best,v24Context); } catch { /* retain V2.2 output */ }
  report(84,'Memperjelas karakter yang meragukan');
  try { await v24Enhance(worker,imageSource,evidence,best,v24Context); } catch { /* retain V2.3 output */ }
  report(92,'Verifikasi model OCR lokal');
  try { await v3LocalEnhance(imageSource,best,v24Context); } catch { console.warn('[L-Rekap OCR '+APP_RELEASE+'] Local model failed; Tesseract fallback'); best.warnings.push('Model OCR lokal belum tersedia; menggunakan Tesseract lokal.'); }
  best.warnings=[...new Set(best.warnings)];
  if(best.nik && !isValidIndonesianNIKStructure(best.nik)) best.warnings.push('Struktur NIK tidak sesuai; periksa foto asli.');
  if(best.nik && best.birthDate) {
    const [y,m,d]=best.birthDate.split('-'), day=+best.nik.slice(6,8);
    if((day>40?day-40:day)!==+d || best.nik.slice(8,10)!==m || best.nik.slice(10,12)!==y.slice(-2)) best.warnings.push('NIK dan tanggal lahir berbeda; periksa keduanya.');
  }
  for(const [key,arr] of Object.entries(other)) {
    const sorted=arr.sort((a,b)=>arr.filter(x=>x.value===b.value).length-arr.filter(x=>x.value===a.value).length||b.conf-a.conf);
    best[key]=v2Norm(sorted[0]?.value).replace(/^[*|:;=_~]+\s*|\s*[*|:;=_~]+$/g,'').replace(/\s+/g,' ');
  }
  for(const [key,label] of [['nik','NIK'],['customerName','Nama'],['birthDate','Tanggal lahir']]) if(!best[key]) best.warnings.push(`${label} belum cukup konsisten; isi atau periksa manual.`);
  report(100,'Hasil pembacaan siap');
  return attachKtpSuggestions(best,evidence,other,v24Context.suggestionEvidence);
}

// Re-read only disputed digits, using padded glyph crops from two distinct strip images.
async function v2ResolveDigits(worker,evidence,sources) {
  const candidates=[...new Set(evidence.filter(r=>r.field==='nik'&&r.conf>=55).map(r=>r.value))];
  const distinct=[...new Map(sources.map(s=>[s.url,s])).values()];
  if(candidates.length<2 || distinct.length<2) return '';
  const positions=Array.from({length:16},(_,i)=>i).filter(i=>new Set(candidates.map(n=>n[i])).size>1);
  if(!positions.length || positions.length>4) return '';
  const confirmed={};
  for(const pos of positions) {
    const votes=[];
    for(const source of distinct.slice(0,3)) {
      const img=await loadImageElement(source.url), b=source.symbols[pos].bbox;
      const x=Math.max(0,b.x0),y=Math.max(0,b.y0),w=Math.min(img.width-x,b.x1-x),h=Math.min(img.height-y,b.y1-y);
      if(w<3||h<7) continue;
      const scale=72/h, c=document.createElement('canvas');c.width=Math.ceil(w*scale)+40;c.height=112;
      const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=true;ctx.drawImage(img,x,y,w,h,20,20,w*scale,72);
      await worker.setParameters({tessedit_pageseg_mode:'10',tessedit_char_whitelist:'0123456789'});
      const {data}=await worker.recognize(c);const digit=v2Norm(data.text);
      if(/^\d$/.test(digit)&&(data.confidence??0)>=70) votes.push(digit);
    }
    if(votes.length<2 || new Set(votes).size!==1) return '';
    confirmed[pos]=votes[0];
  }
  const remaining=candidates.filter(n=>positions.every(i=>n[i]===confirmed[i]));
  return remaining.length===1?remaining[0]:''; // Never synthesize a NIK from disconnected glyphs.
}

// L'Rekap V2.1 — NIK recovery, local only, no new dependencies.
function v21RankNik(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!/^\d{16}$/.test(row.value || '')) continue;
    const g = groups.get(row.value) || new Map();
    g.set(row.family, Math.max(g.get(row.family) ?? -1, row.conf || 0));
    groups.set(row.value, g);
  }
  return [...groups].map(([value,g]) => ({value, count:g.size,
    high:Math.max(...g.values()), score:[...g.values()].reduce((s,v)=>s+1+v/100,0)}))
    .sort((a,b)=>b.score-a.score || b.high-a.high);
}
function v21PickNik(rows) {
  const [a,b] = v21RankNik(rows);
  // Low-confidence repeated readings are suggestions only, not verified values.
  return a && a.count>=2 && a.high>=65 && (!b || (a.score-b.score>=1.5 && b.high<80)) ? a.value : '';
}
function v21FindStrip(data, W, H) {
  const words=(data.words||[]).filter(w=>w.bbox && w.text);
  const anchors=words.filter(w=>/^(?:N[I1L|]K|HIK)[:.]?$/i.test(w.text.trim()));
  for(const a of anchors) {
    const b=a.bbox, h=b.y1-b.y0, cy=(b.y0+b.y1)/2;
    if(h<5) continue;
    const near=words.filter(w=>w.bbox.x0>=b.x1 && Math.abs((w.bbox.y0+w.bbox.y1)/2-cy)<=h*.55 && /^[0-9OQDILSBZ|!\s:;.-]+$/i.test(w.text.trim()) && /\d/.test(w.text));
    near.sort((x,y)=>x.bbox.x0-y.bbox.x0);
    if(!near.length) continue;
    const chunks=[];
    for(const w of near) {
      if(chunks.length && w.bbox.x0-chunks.at(-1).bbox.x1>h*1.3) break;
      chunks.push(w);
    }
    const text=chunks.map(w=>w.text).join('');
    if((text.match(/\d/g)||[]).length<9) continue;
    const x0=Math.min(...chunks.map(w=>w.bbox.x0)), y0=Math.min(...chunks.map(w=>w.bbox.y0));
    const x1=Math.max(...chunks.map(w=>w.bbox.x1)), y1=Math.max(...chunks.map(w=>w.bbox.y1));
    if(x1-x0<h*6 || x1-x0>h*25) continue;
    const x=Math.max(0,Math.floor(x0-h*.20)), y=Math.max(0,Math.floor(y0-h*.24));
    const right=Math.min(W,Math.ceil(x1+h*.28)), bottom=Math.min(H,Math.ceil(y1+h*.24));
    if(right-x>=60 && bottom-y>=8) return {x,y,w:right-x,h:bottom-y};
  }
  return null;
}
async function v21RecoverNik(worker, imageSource) {
  const img=await loadImageElement(imageSource);
  const base=document.createElement('canvas');
  const ratio=Math.min(1,1800/Math.max(img.width,img.height));
  base.width=Math.round(img.width*ratio);base.height=Math.round(img.height*ratio);
  const ctx=base.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,base.width,base.height);
  await worker.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:''});
  const {data}=await worker.recognize(base);
  const box=v21FindStrip(data,base.width,base.height);
  if(!box) return [];
  const pixels=ctx.getImageData(box.x,box.y,box.w,box.h);
  const strip=document.createElement('canvas');strip.width=box.w;strip.height=box.h;
  const sc=strip.getContext('2d'); const out=sc.createImageData(box.w,box.h);
  const readings=[];
  // Each threshold counts once. Nearest-neighbor enlargement preserves binary strokes.
  for(const [threshold,scale] of [[110,3],[190,2],[130,3],[150,4],[170,2],[210,4]]) {
    for(let i=0;i<pixels.data.length;i+=4){
      const v=pixels.data[i+2]<threshold?0:255;
      out.data[i]=out.data[i+1]=out.data[i+2]=v;out.data[i+3]=255;
    }
    sc.putImageData(out,0,0);
    const c=document.createElement('canvas');c.width=box.w*scale+40;c.height=box.h*scale+40;
    const cc=c.getContext('2d');cc.fillStyle='#fff';cc.fillRect(0,0,c.width,c.height);cc.imageSmoothingEnabled=false;
    cc.drawImage(strip,20,20,box.w*scale,box.h*scale);
    await worker.setParameters({tessedit_pageseg_mode:'13',tessedit_char_whitelist:'0123456789'});
    const {data:r}=await worker.recognize(c);
    const value=v2Nik(r.text);
    if(value) readings.push({field:'nik',value,conf:r.confidence??0,family:'blue-'+threshold});
  }
  return readings;
}

// L'Rekap V2.2: recover clean candidates, retain review warnings.
function v22Rank(rows,field,birthDate='') {
  const groups=new Map();
  for(const r of rows) {
    if(r.field!==field) continue;
    const value=field==='nik'?v2Nik(r.value):field==='customerName'?v2Name(r.value):r.value;
    if(!value) continue;
    const g=groups.get(value)||new Map(), conf=Math.max(0,Math.min(100,Number(r.conf)||0));
    g.set(r.family||'unknown',Math.max(g.get(r.family||'unknown')??-1,conf));groups.set(value,g);
  }
  return [...groups].map(([value,g])=>{
    const a=[...g.values()], high=Math.max(...a), count=a.length;
    // Color thresholds are correlated; cap their aggregate weight.
    const color=[...g].filter(([k])=>k.startsWith('blue-'));
    const nonColor=[...g].filter(([k])=>!k.startsWith('blue-'));
    let score=nonColor.reduce((s,[,c])=>s+18+c*.6,0)+color.sort((a,b)=>b[1]-a[1]).slice(0,2).reduce((s,[,c])=>s+18+c*.6,0);
    if(field==='nik'&&birthDate&&/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      const [y,m,d]=birthDate.split('-'), day=Number(value.slice(6,8));
      if((day>40?day-40:day)===+d&&value.slice(8,10)===m&&value.slice(10,12)===y.slice(-2)) score+=12;
    }
    return {value,score,high,count};
  }).sort((a,b)=>b.score-a.score||b.high-a.high);
}
function v22Choose(rows,field,birthDate='') {
  const [a,b]=v22Rank(rows,field,birthDate);
  if(!a) return '';
  // An unopposed clean candidate is useful as a draft, even at low confidence.
  // Conflicting near-ties remain blank; never manufacture a digit or letter.
  if(!b) return a.value;
  if(a.score-b.score>=15 && (a.count>=2||a.high>=70)) return a.value;
  return '';
}
function v22Box(words,W,H) {
  const anchors=words.filter(w=>w.bbox&&/^(?:N[I1L|]K|HIK)[:.]?$/i.test(w.text.trim()));
  for(const a of anchors) {
    const b=a.bbox,h=b.y1-b.y0,cy=(b.y0+b.y1)/2;
    if(h<5) continue;
    const near=words.filter(w=>w.bbox&&w.bbox.x0>=b.x1&&Math.abs((w.bbox.y0+w.bbox.y1)/2-cy)<=Math.max(h*.65,8)&&/^[0-9OQDILSBZC|!\s:;.-]+$/i.test(w.text.trim())&&/\d/.test(w.text)).sort((a,b)=>a.bbox.x0-b.bbox.x0);
    const long=near.filter(w=>w.bbox.x1-w.bbox.x0>=h*3);
    if(long.length){
      const x=Math.min(...long.map(w=>w.bbox.x0)),y=Math.min(...long.map(w=>w.bbox.y0)),r=Math.max(...long.map(w=>w.bbox.x1)),bottom=Math.max(...long.map(w=>w.bbox.y1));
      if(r-x>=60&&bottom-y>=8&&r<=W&&bottom<=H)return {x,y,w:r-x,h:bottom-y};
    }
    // Label is present even if all digits were missed. The next pass will read its row.
    const x=Math.max(0,Math.round(b.x1+h*.65)), y=Math.max(0,Math.round(b.y0-h*.15));
    const w=Math.min(W-x,Math.round(h*23)), sh=Math.min(H-y,Math.round(h*1.35));
    if(w>=60&&sh>=8)return {x,y,w,h:sh};
  }
  return null;
}
async function v22Recover(worker,source,fields) {
  const img=await loadImageElement(source), c=document.createElement('canvas');
  const scale=Math.min(1,1800/Math.max(img.width,img.height));c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);
  const rows=[];let box=null;
  for(const [family,psm] of [['original-block','6'],['original-sparse','11']]) {
    try {
      await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:'',preserve_interword_spaces:'1'});
      const {data}=await worker.recognize(c);
      rows.push(...v2Read(data).filter(r=>r.value&&fields.includes(r.field)).map(r=>({...r,family})));
      if(!box)box=v22Box(data.words||[],c.width,c.height);
      // Sparse OCR may separate label and value into different lines.
      const words=(data.words||[]).filter(w=>w.bbox&&w.text);
      for(const a of words.filter(w=>/^(?:NAMA|NAME)[:.]?$/i.test(w.text.trim()))) {
        const b=a.bbox,h=b.y1-b.y0,cy=(b.y0+b.y1)/2;
        const next=words.filter(w=>w.bbox.x0>=b.x1&&Math.abs((w.bbox.y0+w.bbox.y1)/2-cy)<=h*.55).sort((a,b)=>a.bbox.x0-b.bbox.x0);
        const value=v2Name(next.map(w=>w.text).join(' '));
        if(value&&fields.includes('customerName'))rows.push({field:'customerName',value,conf:Math.min(...next.map(w=>Number(w.confidence)||0)),family});
      }
    } catch { /* keep prior evidence */ }
  }
  if(fields.includes('customerName')||fields.includes('birthDate')) {
    try {
      const b=detectKtpCardBounds(c);
      if(b.w>=200&&b.h>=120) {
        const left=document.createElement('canvas'), w=Math.round(b.w*.72), h=Math.round(b.h*.94), up=Math.min(2,1500/w);
        left.width=Math.round(w*up);left.height=Math.round(h*up);
        const lc=left.getContext('2d',{willReadFrequently:true});lc.drawImage(c,b.x,b.y,w,h,0,0,left.width,left.height);
        const px=lc.getImageData(0,0,left.width,left.height);
        for(let i=0;i<px.data.length;i+=4){const v=px.data[i+2];px.data[i]=px.data[i+1]=px.data[i+2]=v;}lc.putImageData(px,0,0);
        await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'',preserve_interword_spaces:'1'});
        const {data}=await worker.recognize(left);
        rows.push(...v2Read(data).filter(r=>r.value&&r.field!=='nik'&&fields.includes(r.field)).map(r=>({...r,family:'color-left'})));
      }
    }catch{}
  }
  if(!box&&fields.includes('nik')) {
    // Only use a geometrical fallback when the existing card detector returns a card-like rectangle.
    try {const b=detectKtpCardBounds(c);if(b.w/b.h>1.35&&b.w/b.h<1.85&&b.w>=240&&b.h>=140)box={x:Math.round(b.x+b.w*.25),y:Math.round(b.y+b.h*.16),w:Math.round(b.w*.47),h:Math.round(b.h*.085)};}catch{}
  }
  if(box&&fields.includes('nik')) {
    for(const [margin,threshold,up] of [[0,110,3],[0,190,2],[.15,150,3],[.15,110,3],[.25,190,2],[.25,150,3]]) {
      try {
        const pad=Math.round(box.h*margin),x=Math.max(0,box.x-pad),y=Math.max(0,box.y-pad),w=Math.min(c.width-x,box.w+2*pad),h=Math.min(c.height-y,box.h+2*pad);
        if(w<60||h<8)continue;
        const pixels=ctx.getImageData(x,y,w,h),strip=document.createElement('canvas');strip.width=w;strip.height=h;
        const sc=strip.getContext('2d');for(let i=0;i<pixels.data.length;i+=4){const v=pixels.data[i+2]<threshold?0:255;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255;}sc.putImageData(pixels,0,0);
        const out=document.createElement('canvas');out.width=w*up+40;out.height=h*up+40;const oc=out.getContext('2d');oc.fillStyle='#fff';oc.fillRect(0,0,out.width,out.height);oc.imageSmoothingEnabled=false;oc.drawImage(strip,20,20,w*up,h*up);
        await worker.setParameters({tessedit_pageseg_mode:'13',tessedit_char_whitelist:'0123456789'});
        const {data}=await worker.recognize(out),value=v2Nik(data.text);
        if(value)rows.push({field:'nik',value,conf:data.confidence??0,family:'blue-'+threshold});
      }catch{}
    }
  }
  return rows;
}


// L'Rekap OCR V2.3 — source-color row recovery and geometric name spacing.
const v23Med = a => {const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0;};
const v23ValidBox = b => b&&[b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)&&b.x1>b.x0&&b.y1>b.y0;
const v23Height = b => b.y1-b.y0;
const v23CY = b => (b.y0+b.y1)/2;
const v23Compact = s => s.replace(/\s+/g,'');
function v23GlyphName(symbols) {
  const glyphs=(symbols||[]).filter(s=>v23ValidBox(s.bbox)&&String(s.text||'').trim()).sort((a,b)=>a.bbox.x0-b.bbox.x0);
  if(glyphs.length<2||glyphs.some(s=>!/^\p{L}$|^[.'’\-]$/u.test(s.text)))return null;
  const h=v23Med(glyphs.filter(s=>/^\p{L}$/u.test(s.text)).map(s=>v23Height(s.bbox)));
  const cy=v23Med(glyphs.map(s=>v23CY(s.bbox)));
  if(h<5||glyphs.some(s=>Math.abs(v23CY(s.bbox)-cy)>h*.65))return null;
  const gaps=glyphs.slice(1).map((s,i)=>s.bbox.x0-glyphs[i].bbox.x1);
  const base=v23Med(gaps.filter(g=>g>=0&&g<h*.24));
  const limit=Math.max(h*.30,base*2.5,base+h*.16);
  let text=glyphs[0].text, spaces=0;
  for(let i=1;i<glyphs.length;i++){
    if(gaps[i-1]>=limit){text+=' ';spaces++;}
    text+=glyphs[i].text;
  }
  const value=v2Name(text);
  return value?{value,spaces}:null;
}
function v23NameDecision(rows,previous='') {
  const pool=rows.filter(r=>r.field==='customerName'&&v2Name(r.value));
  // Compare spellings separately from whitespace. Count each source family once.
  const groups=new Map();
  for(const r of pool){const value=v2Name(r.value),key=v23Compact(value);const g=groups.get(key)||new Map();const family=r.family||'unknown';const old=g.get(family);if(!old||r.conf>old.conf)g.set(family,{...r,value});groups.set(key,g);}
  const sorted=[...groups].map(([key,g])=>({key,rows:[...g.values()],score:[...g.values()].reduce((s,r)=>s+Math.max(10,Number(r.conf)||0),0)})).sort((a,b)=>b.score-a.score);
  const prevKey=v23Compact(previous), a=sorted[0], b=sorted[1];
  if(!a)return previous;
  // Do not replace an existing spelling unless stronger evidence supports the new one.
  const picked=previous&&a.key!==prevKey&&(!a.rows.some(r=>r.family.startsWith('v23-name'))||a.rows.length<2||a.score-(sorted.find(x=>x.key===prevKey)?.score||0)<45)?sorted.find(x=>x.key===prevKey):a;
  if(!picked)return previous;
  if(!previous&&b&&a.score-b.score<20)return '';
  if(!previous&&a.rows.length===1&&a.rows[0].conf<35)return '';
  const variants=pool.filter(r=>v23Compact(v2Name(r.value))===picked.key);
  const visual=variants.filter(r=>r.geometry&&r.conf>=35&&r.family.startsWith('v23-name'));
  // Spacing correction requires actual glyph gaps, never a dictionary or guessed word boundary.
  const votes=new Map();
  for(const r of visual){const s=v2Name(r.value),g=votes.get(s)||new Set();g.add(r.family.split('-')[2]);votes.set(s,g);}
  const spatial=[...votes].sort((a,b)=>b[1].size-a[1].size);
  if(spatial.length&&spatial[0][1].size>=2&&(!spatial[1]||spatial[0][1].size>spatial[1][1].size))return spatial[0][0];
  // A single clear geometric split can restore spacing only when OCR text independently has that same spelling and spacing.
  if(spatial.length===1&&variants.some(r=>!r.geometry&&v2Name(r.value)===spatial[0][0]&&!spatial[0][1].has(r.family.split('-')[2])))return spatial[0][0];
  const explicit=new Map();
  for(const r of variants.filter(r=>!r.geometry&&r.family.startsWith('v23-name')&&r.conf>=45)){const value=v2Name(r.value), modes=explicit.get(value)||new Set();modes.add(r.family.split('-')[2]);explicit.set(value,modes);}
  const spaced=[...explicit].sort((a,b)=>b[1].size-a[1].size);
  if(spaced[0]?.[1].size>=2&&(!spaced[1]||spaced[0][1].size>spaced[1][1].size))return spaced[0][0];
  if(previous&&picked.key===prevKey)return previous;
  return [...picked.rows].sort((a,b)=>b.conf-a.conf)[0].value;
}
function v23NikDecision(rows,previous='',birth=''){
  const pool=rows.filter(r=>r.field==='nik'&&v2Nik(r.value));
  const groups=new Map();
  for(const r of pool){const value=v2Nik(r.value),g=groups.get(value)||new Map(),family=r.family||'unknown';const conf=Math.max(0,Math.min(100,Number(r.conf)||0));g.set(family,Math.max(g.get(family)??-1,conf));groups.set(value,g);}
  const ranked=[...groups].map(([value,g])=>{
    const extra=[...g].filter(([k])=>k.startsWith('v23-nik')), legacy=[...g].filter(([k])=>!k.startsWith('v23-nik'));
    // At most two new views contribute. Multiple thresholds on one crop are correlated.
    const a=extra.sort((a,b)=>b[1]-a[1]).slice(0,2), old=legacy.sort((a,b)=>b[1]-a[1]).slice(0,3);
    let score=[...a,...old].reduce((s,[,c])=>s+18+c*.65,0);
    if(birth&&/^\d{4}-\d{2}-\d{2}$/.test(birth)){const [y,m,d]=birth.split('-');const day=+value.slice(6,8);if((day>40?day-40:day)===+d&&value.slice(8,10)===m&&value.slice(10,12)===y.slice(-2))score+=8;}
    return {value,score,high:Math.max(...g.values()),count:g.size,extra:extra.length};
  }).sort((a,b)=>b.score-a.score||b.high-a.high);
  const [a,b]=ranked;if(!a)return previous;
  if(previous&&a.value!==previous){const prior=ranked.find(r=>r.value===previous);if(a.extra<2||a.score-(prior?.score||0)<35||a.high<45)return previous;}
  if(previous&&a.value===previous)return previous;
  if(!b)return a.value; // draft, flagged for review by caller
  if(a.score-b.score>=18&&(a.count>=2||a.high>=75))return a.value;
  return previous;
}
function v23RowBox(words,label,W,H){
  const rx=label==='nik'?/^(?:N[I1L|]K|HIK)[:.]?$/i:/^(?:NAMA|NAME)[:.]?$/i;
  const clean=words.filter(w=>v23ValidBox(w.bbox)&&w.text);
  for(const a of clean.filter(w=>rx.test(w.text.trim())).sort((a,b)=>a.bbox.y0-b.bbox.y0)){
    const b=a.bbox,h=v23Height(b),cy=v23CY(b);if(h<5)continue;
    const same=clean.filter(w=>w.bbox.x0>=b.x1&&Math.abs(v23CY(w.bbox)-cy)<=h*.65).sort((a,b)=>a.bbox.x0-b.bbox.x0);
    const colon=same.find(w=>/^[:;=]$/.test(w.text.trim()));
    const next=clean.filter(w=>w.bbox.x0<b.x1+h&&w.bbox.y0>b.y0+h*.65&&w.bbox.y0<b.y0+h*4).sort((a,b)=>a.bbox.y0-b.bbox.y0)[0];
    const x=Math.max(0,Math.floor(colon?colon.bbox.x1+1:b.x1+h*.15));
    const y=Math.max(0,Math.floor(b.y0-h*.30));
    const end=Math.min(H,Math.ceil(next?Math.min(next.bbox.y0-1,b.y1+h*.45):b.y1+h*.40));
    // Retain room for missed first/last glyphs instead of trusting the OCR value's width.
    const right=Math.min(W,Math.max(x+h*(label==='nik'?24:26),...same.map(w=>w.bbox.x1+h*.5)));
    if(right-x>=h*3&&end-y>=5)return {x,y,w:right-x,h:end-y};
  }
  return null;
}
function v23Crop(c,b,mode,scale){
  const x=Math.max(0,Math.floor(b.x)),y=Math.max(0,Math.floor(b.y)),w=Math.min(c.width-x,Math.ceil(b.w)),h=Math.min(c.height-y,Math.ceil(b.h));if(w<12||h<5)return null;
  const raw=document.createElement('canvas');raw.width=w;raw.height=h;const rc=raw.getContext('2d',{willReadFrequently:true});rc.drawImage(c,x,y,w,h,0,0,w,h);
  if(mode!=='original'){
    const p=rc.getImageData(0,0,w,h),v=p.data;
    for(let i=0;i<v.length;i+=4){const b=v[i+2];const n=mode==='blue'?b:b<Number(mode)?0:255;v[i]=v[i+1]=v[i+2]=n;v[i+3]=255;}rc.putImageData(p,0,0);
  }
  const s=Math.min(scale,2200/w,180/h),out=document.createElement('canvas');out.width=Math.ceil(w*s)+40;out.height=Math.ceil(h*s)+40;
  const oc=out.getContext('2d');oc.fillStyle='#fff';oc.fillRect(0,0,out.width,out.height);oc.imageSmoothingEnabled=mode==='original'||mode==='blue';oc.imageSmoothingQuality='high';oc.drawImage(raw,20,20,w*s,h*s);return out;
}
async function v23Enhance(worker,source,evidence,best,context={scans:[]}){
  const image=await loadImageElement(source),c=document.createElement('canvas');const s=Math.min(1,2200/Math.max(image.width,image.height));c.width=Math.round(image.width*s);c.height=Math.round(image.height*s);if(!c.width||!c.height)return;
  c.getContext('2d').drawImage(image,0,0,c.width,c.height);
  let card=null;try{card=detectKtpCardBounds(c);}catch{}
  const plausible=card&&card.w>=180&&card.h>=100&&card.w/card.h>1.25&&card.w/card.h<2.05;
  context.canvas=c;context.card=plausible?card:null;
  const wantsNik=!best.nik||new Set(evidence.filter(r=>r.field==='nik'&&r.value).map(r=>r.value)).size>1;
  const found={nik:[],customerName:[]};
  // Locate labels on original color, avoiding the processed grayscale/Otsu coordinates.
  for(const mode of ['11','6']){
    try{
      await worker.setParameters({tessedit_pageseg_mode:mode,tessedit_char_whitelist:'',preserve_interword_spaces:'1',tessedit_enable_doc_dict:'0'});
      const {data}=await worker.recognize(c);
      context.scans.push(data);
      for(const hit of v2Read(data))if(hit.value)evidence.push({...hit,family:'v23-original-'+mode});
      for(const key of ['nik','customerName']){const b=v23RowBox(data.words||[],key,c.width,c.height);if(b)found[key].push(b);}
      if(found.customerName.length&&(!wantsNik||found.nik.length))break;
    }catch{}
  }
  // Name: value-only crop. Stop before the portrait when card bounds are reliable.
  for(const box of found.customerName.slice(0,1)){
    const b={...box};if(plausible){const right=card.x+card.w*.735;if(right>b.x+b.h*2)b.w=Math.min(b.w,right-b.x);}
    for(const [mode,psm] of [['original','7'],['blue','7'],['original','13']]){
      try{
        const crop=v23Crop(c,b,mode,3);if(!crop)continue;
        await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:'',preserve_interword_spaces:'1',tessedit_enable_doc_dict:'0'});
        const {data}=await worker.recognize(crop);const family='v23-name-'+mode+'-'+psm;
        const raw=String(data.text||'').trim();if(!raw||raw.split(/\r?\n/).filter(x=>x.trim()).length!==1)continue;
        const value=v2Name(raw);if(value)evidence.push({field:'customerName',value,conf:data.confidence??0,family});
        const geom=v23GlyphName(data.symbols||[]);
        if(value&&geom&&v23Compact(geom.value)===v23Compact(value))evidence.push({field:'customerName',value:geom.value,conf:data.confidence??0,family,geometry:true});
      }catch{}
    }
  }
  const name=v23NameDecision(evidence,best.customerName);
  if(name&&name!==best.customerName){best.customerName=name;best.warnings.push('Nama hasil pembacaan ulang; cocokkan ejaan dan spasi dengan foto asli.');}
  if(!wantsNik)return;
  // Use anchored value row, plus overlapping layout windows to recover lost leading/trailing digits.
  const boxes=found.nik.slice(0,1).map(b=>({...b}));
  if(plausible){for(const [x,y,w,h] of [[.235,.145,.51,.11],[.235,.175,.51,.10],[.235,.17,.51,.075]])boxes.push({x:card.x+card.w*x,y:card.y+card.h*y,w:card.w*w,h:card.h*h});}
  for(let bi=0;bi<boxes.length;bi++){
    const b=boxes[bi];if(plausible){const right=card.x+card.w*.755;if(right>b.x+b.h*3)b.w=Math.min(b.w,right-b.x);}
    for(const [mode,psm,up] of [['blue','7',3],['110','13',3],['190','13',2],['original','7',3],['150','13',3]]){
      try{
        const crop=v23Crop(c,b,mode,up);if(!crop)continue;
        await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:'0123456789',preserve_interword_spaces:'1'});
        const {data}=await worker.recognize(crop);const text=String(data.text||'').trim();if(text.split(/\r?\n/).filter(x=>x.trim()).length!==1)continue;
        const value=v2Nik(text);if(value)evidence.push({field:'nik',value,conf:data.confidence??0,family:'v23-nik-'+(found.nik.length&&bi===0?'anchor':'layout')+'-'+(mode==='original'||mode==='blue'?mode:'binary')});
      }catch{}
    }
    const newRows=evidence.filter(r=>r.field==='nik'&&r.family.startsWith('v23-nik'));
    if(new Set(newRows.map(r=>r.value)).size===1&&new Set(newRows.map(r=>r.family)).size>=2)break;
  }
  const nik=v23NikDecision(evidence,best.nik,best.birthDate);
  if(nik&&nik!==best.nik){best.nik=nik;best.warnings.push('NIK hasil recovery; periksa seluruh 16 digit pada foto asli.');}
  if(best.nik&&new Set(evidence.filter(r=>r.field==='nik'&&r.value).map(r=>r.value)).size>1)best.warnings.push('Terdapat perbedaan pembacaan digit NIK; periksa angka pada foto asli.');
}


// L'Rekap V2.4 — local contrast, vertical denoising, anchored recovery.
function v24MedianVertical(src,w,h,radius=1) {
  const out=new Uint8Array(src.length);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const a=[];for(let d=-radius;d<=radius;d++)a.push(src[Math.max(0,Math.min(h-1,y+d))*w+x]);
    a.sort((a,b)=>a-b);out[y*w+x]=a[radius];
  }return out;
}

function v24Local(src,w,h,r,mode,bias=7){
  const stride=w+1, sum=new Float64Array(stride*(h+1));
  for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){row+=src[y*w+x];sum[(y+1)*stride+x+1]=row+sum[y*stride+x+1];}}
  const out=new Uint8Array(src.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=Math.max(0,x-r),b=Math.min(w,x+r+1),c=Math.max(0,y-r),d=Math.min(h,y+r+1);
    const mean=(sum[d*stride+b]-sum[c*stride+b]-sum[d*stride+a]+sum[c*stride+a])/((b-a)*(d-c));
    const delta=mean-src[y*w+x];
    out[y*w+x]=mode==='contrast'?Math.max(0,Math.min(255,205-delta*4)):delta>bias?0:255;
  }return out;
}

function v24Crop(c,b,mode,up=3){
  const x=Math.max(0,Math.floor(b.x)),y=Math.max(0,Math.floor(b.y)),right=Math.min(c.width,Math.ceil(b.x+b.w)),bottom=Math.min(c.height,Math.ceil(b.y+b.h)),w=right-x,h=bottom-y;
  if(w<25||h<7)return null;
  const raw=document.createElement('canvas');raw.width=w;raw.height=h;
  const rc=raw.getContext('2d',{willReadFrequently:true});rc.drawImage(c,x,y,w,h,0,0,w,h);
  const p=rc.getImageData(0,0,w,h),gray=new Uint8Array(w*h);
  for(let i=0;i<gray.length;i++){const k=i*4;gray[i]=mode.includes('blue')?p.data[k+2]:Math.round(.299*p.data[k]+.587*p.data[k+1]+.114*p.data[k+2]);}
  const radius=h>=45?2:1, denoised=mode.includes('raw')?gray:v24MedianVertical(gray,w,h,radius);
  const local=v24Local(denoised,w,h,Math.max(4,Math.round(h*.48)),mode.includes('contrast')?'contrast':'binary',mode.includes('strong')?12:6);
  for(let i=0;i<local.length;i++){const k=i*4;p.data[k]=p.data[k+1]=p.data[k+2]=local[i];p.data[k+3]=255;}rc.putImageData(p,0,0);
  const scale=Math.min(up,2300/w,170/h),out=document.createElement('canvas');out.width=Math.ceil(w*scale)+40;out.height=Math.ceil(h*scale)+40;
  const oc=out.getContext('2d');oc.fillStyle='#fff';oc.fillRect(0,0,out.width,out.height);oc.imageSmoothingEnabled=mode.includes('contrast');oc.drawImage(raw,20,20,w*scale,h*scale);return out;
}

function v24CanonicalDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return '';
  const [y,m,d]=value.split('-').map(Number),dt=new Date(Date.UTC(y,m-1,d));
  return y>=1900&&dt<=new Date()&&dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?value:'';
}

function v24DateMatchesNik(date,nik){
  if(!v24CanonicalDate(date)||!/^\d{16}$/.test(nik||''))return false;
  const [y,m,d]=date.split('-'),day=Number(nik.slice(6,8));
  return (day>40?day-40:day)===Number(d)&&nik.slice(8,10)===m&&nik.slice(10,12)===y.slice(-2);
}

function v24Rank(rows,field){
  const groups=new Map();
  for(const r of rows){
    if(r.field!==field)continue;
    const value=field==='nik'?(/^\d{16}$/.test(r.value||'')?r.value:''):v24CanonicalDate(r.value);
    if(!value)continue;
    const g=groups.get(value)||new Map(),family=r.family||'unknown',conf=Math.max(0,Math.min(100,Number(r.conf)||0));
    // Repeated thresholds / PSMs from one preprocessing family are not independent votes.
    const key=family.startsWith('v24-')?family.split('-').slice(0,3).join('-'):family.startsWith('blue-')?'legacy-blue':family.startsWith('v23-nik')?'legacy-v23-'+family.split('-').at(-1):family;
    const prev=g.get(key);if(!prev||conf>prev.conf)g.set(key,{...r,conf});groups.set(value,g);
  }
  return [...groups].map(([value,g])=>{
    const all=[...g.values()],fresh=all.filter(r=>r.family.startsWith('v24-')),old=all.filter(r=>!r.family.startsWith('v24-')).sort((a,b)=>b.conf-a.conf).slice(0,3);
    const score=fresh.reduce((s,r)=>s+24+r.conf*.55,0)+old.reduce((s,r)=>s+15+r.conf*.40,0);
    return {value,score,fresh:fresh.length,anchored:fresh.some(r=>r.anchored),old:old.length,high:Math.max(...all.map(r=>r.conf)),count:all.length};
  }).sort((a,b)=>b.score-a.score||b.high-a.high);
}

function v24Choose(rows,field,previous='',other=''){
  const ranked=v24Rank(rows,field);
  const eligible=ranked.filter(r=>r.fresh>0&&(r.anchored||r.old>0));
  const [a]=eligible;if(!a)return previous;
  const competitor=ranked.find(r=>r.value!==a.value),prior=ranked.find(r=>r.value===previous);
  if(previous===a.value)return previous;
  // A matching printed DOB is corroboration only, never an excuse to synthesize a digit.
  const agrees=field==='nik'?v24DateMatchesNik(other,a.value):v24DateMatchesNik(a.value,other);
  const strong=a.fresh>=2&&(a.anchored||a.old>0)&&(a.high>=35||a.fresh>=3||a.old>0);
  const corroborated=a.fresh>=1&&a.old>=1&&a.high>=45;
  const margin=a.score-(competitor?.score||0);
  if(previous){
    if(strong&&a.score-(prior?.score||0)>=26&&margin>=18)return a.value;
    return previous;
  }
  if(!competitor&&((a.anchored&&a.high>=50)||strong||corroborated))return a.value;
  if((strong||corroborated)&&margin>=(agrees?14:20))return a.value;
  return '';
}

function v24BoxKey(b){return [b.x,b.y,b.w,b.h].map(v=>Math.round(v/5)).join(':');}

function v24DateBoxes(data,W,H){
  const out=[];
  // An explicitly recognised birth label (and its continuation if available).
  for(const hit of v2Read(data)){
    if(hit.field!=='birthDate')continue;
    for(const line of [hit.anchor,hit.line]){
      if(!v23ValidBox(line?.bbox))continue;
      const b=line.bbox,h=b.y1-b.y0;
      out.push({x:Math.max(0,b.x0-h*.2),y:Math.max(0,b.y0-h*.15),w:Math.min(W-b.x0+h*.2,b.x1-b.x0+h*2),h:Math.min(H-b.y0+h*.15,h*1.3),anchored:true,label:true});
    }
  }
  const words=(data.words||[]).filter(w=>v23ValidBox(w.bbox)&&w.text);
  for(const a of words.filter(w=>/^(?:LAHIR|BIRTH)[:.]?$/i.test(w.text.trim()))){
    const b=a.bbox,h=b.y1-b.y0,cy=v23CY(b);
    if(h<5)continue;
    const left=words.filter(w=>w.bbox.x1<=b.x0+2&&b.x0-w.bbox.x1<h*13&&Math.abs(v23CY(w.bbox)-cy)<h*.7);
    if(!left.some(w=>/TGL|TANGGAL|TEMPAT|DATE|PLACE/i.test(w.text)))continue;
    const right=words.filter(w=>w.bbox.x0>=b.x1&&Math.abs(v23CY(w.bbox)-cy)<h*.65).sort((a,b)=>a.bbox.x0-b.bbox.x0);
    const colon=right.find(w=>/^[:;=]$/.test(w.text.trim()));
    const x=Math.max(0,colon?colon.bbox.x1:b.x1+h*.25);
    const end=Math.min(W,x+h*34);
    if(end-x>h*4)out.unshift({x,y:Math.max(0,b.y0-h*.25),w:end-x,h:Math.min(H-b.y0+h*.25,h*1.5),anchored:true,label:false});
    // KTPs with a printed date on the next line: only accept a date-shaped OCR token near the value column.
    const continuation=words.filter(w=>w.bbox.x0>=x-h&&w.bbox.x0<x+h*15&&v23CY(w.bbox)>cy+h*.65&&v23CY(w.bbox)<cy+h*2.0&&/\d{1,2}[-/.]\d{1,2}/.test(w.text));
    for(const q of continuation){const z=q.bbox;out.push({x:Math.max(0,z.x0-h*.2),y:Math.max(0,z.y0-h*.2),w:Math.min(W-z.x0+h*.2,z.x1-z.x0+h*2),h:z.y1-z.y0+h*.4,anchored:true,label:false});}
  }
  return out;
}

function v24NikBoxes(data,W,H,card){
  const out=[],words=(data.words||[]).filter(w=>v23ValidBox(w.bbox)&&w.text);
  for(const a of words.filter(w=>/^(?:N[I1L|]K|HIK)[:.]?$/i.test(w.text.trim()))){
    const b=a.bbox,h=b.y1-b.y0,cy=v23CY(b);if(h<5)continue;
    const same=words.filter(w=>w.bbox.x0>=b.x1&&Math.abs(v23CY(w.bbox)-cy)<=h*.65).sort((a,b)=>a.bbox.x0-b.bbox.x0);
    const colon=same.find(w=>/^[:;=]$/.test(w.text.trim()));
    const numeric=same.filter(w=>/^[0-9OQDILSBZC|!.\s]+$/i.test(w.text.trim())&&/\d/.test(w.text));
    const n=numeric.find(w=>w.text.replace(/\D/g,'').length>=6);
    const start=colon?colon.bbox.x1+h*.1:n?Math.max(b.x1,n.bbox.x0-h*.75):b.x1+h*.6;
    const end=n?Math.max(...numeric.map(w=>w.bbox.x1))+h*.65:start+h*23;
    const right=Math.min(W,card?card.x+card.w*.755:W,Math.max(end,start+h*14));
    const y=Math.max(0,b.y0-h*.32),bottom=Math.min(H,b.y1+h*.38);
    if(right-start>=h*6&&bottom-y>=7)out.push({x:start,y,w:right-start,h:bottom-y,anchored:true});
    if(n){const z=n.bbox,xx=Math.max(start,z.x0-h*.38),rr=Math.min(W,card?card.x+card.w*.755:W,Math.max(end,z.x1+h*.7));if(rr-xx>=h*6)out.unshift({x:xx,y:Math.max(0,Math.min(b.y0,z.y0)-h*.18),w:rr-xx,h:Math.max(b.y1,z.y1)-Math.min(b.y0,z.y0)+h*.36,anchored:true});}
  }
  // A long numeric run in the upper identity band provides an anchor even if the NIK label is lost.
  if(card)for(const q of words){const z=q.bbox,h=z.y1-z.y0,cy=v23CY(z),digits=q.text.replace(/\D/g,'');if(digits.length<10||digits.length>18||!/^[0-9OQDILSBZC|!.\s]+$/i.test(q.text)||cy<card.y+card.h*.12||cy>card.y+card.h*.31||z.x0<card.x+card.w*.16||z.x1>card.x+card.w*.79)continue;
    const x=Math.max(card.x+card.w*.17,z.x0-h*.9),right=Math.min(card.x+card.w*.76,z.x1+h*.9);if(right-x>=h*6)out.push({x,y:Math.max(0,z.y0-h*.25),w:right-x,h:h*1.5,anchored:true});
  }
  return out;
}

function v24UniqueBoxes(boxes,cap){return [...new Map(boxes.map(b=>[v24BoxKey(b),b])).values()].slice(0,cap);}

async function v24Enhance(worker,source,evidence,best,context){
  let c=context.canvas;
  if(!c){const image=await loadImageElement(source),s=Math.min(1,2200/Math.max(image.width,image.height));c=document.createElement('canvas');c.width=Math.round(image.width*s);c.height=Math.round(image.height*s);c.getContext('2d').drawImage(image,0,0,c.width,c.height);}
  let card=context.card||null;if(!card)try{const b=detectKtpCardBounds(c);if(b.w>=180&&b.h>=100&&b.w/b.h>1.25&&b.w/b.h<2.05)card=b;}catch{}
  const scans=context.scans||[];
  if(!scans.length){try{await worker.setParameters({tessedit_pageseg_mode:'11',tessedit_char_whitelist:'',preserve_interword_spaces:'1'});const {data}=await worker.recognize(c);scans.push(data);}catch{}}
  const wantsNik=!best.nik||new Set(evidence.filter(r=>r.field==='nik'&&r.value).map(r=>r.value)).size>1;
  const wantsDate=!best.birthDate||new Set(evidence.filter(r=>r.field==='birthDate'&&r.value).map(r=>r.value)).size>1||(best.nik&&!v24DateMatchesNik(best.birthDate,best.nik));
  const modes=[['blue-adaptive','13'],['gray-contrast','7'],['gray-adaptive-strong','13']];
  if(wantsDate){
    const boxes=v24UniqueBoxes(scans.flatMap(d=>v24DateBoxes(d,c.width,c.height)).map(b=>({...b,w:card&&card.x+card.w*.74>b.x+25?Math.min(b.w,card.x+card.w*.74-b.x):b.w})),3);
    for(const b of boxes){
      for(const [mode,psm] of modes.slice(0,2)){try{
        const crop=v24Crop(c,b,mode);if(!crop)continue;
        await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:'',preserve_interword_spaces:'1'});
        const {data}=await worker.recognize(crop);
        const raw=String(data.text||'').trim();if(raw.split(/\r?\n/).filter(x=>x.trim()).length!==1)continue;
        // No date from unanchored layout, NIK-derived value, or issue date.
        const value=v2Date(raw);if(value)evidence.push({field:'birthDate',value,conf:data.confidence??0,family:'v24-date-'+mode,anchored:true});
      }catch{}}
      if(evidence.filter(r=>r.field==='birthDate'&&r.family.startsWith('v24-')).length>=4)break;
    }
    const date=v24Choose(evidence,'birthDate',best.birthDate,best.nik);
    if(date&&date!==best.birthDate){best.birthDate=date;best.warnings.push('Tanggal lahir hasil pembacaan ulang; cocokkan dengan foto asli.');}
  }
  if(wantsNik){
    const boxes=scans.flatMap(d=>v24NikBoxes(d,c.width,c.height,card));
    if(card)for(const [x,y,w,h] of [[.235,.145,.51,.11],[.23,.18,.52,.085],[.245,.165,.49,.095]])boxes.push({x:card.x+card.w*x,y:card.y+card.h*y,w:card.w*w,h:card.h*h,anchored:false});
    for(const b of v24UniqueBoxes(boxes,5)){
      for(const [mode,psm] of modes){try{
        const crop=v24Crop(c,b,mode);if(!crop)continue;
        await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:'0123456789',preserve_interword_spaces:'1'});
        const {data}=await worker.recognize(crop),raw=String(data.text||'').trim();
        if(raw.split(/\r?\n/).filter(x=>x.trim()).length!==1)continue;
        const value=v2Nik(raw);if(value)evidence.push({field:'nik',value,conf:data.confidence??0,family:'v24-nik-'+mode,anchored:b.anchored});
      }catch{}}
      const candidate=v24Choose(evidence,'nik',best.nik,best.birthDate);
      const rank=v24Rank(evidence,'nik').find(r=>r.value===candidate);
      if(candidate&&rank?.fresh>=2&&rank.anchored)break;
    }
    const nik=v24Choose(evidence,'nik',best.nik,best.birthDate);
    if(nik&&nik!==best.nik){best.nik=nik;best.warnings.push('NIK hasil denoising/recovery; periksa semua 16 digit pada foto asli.');}
    if(best.nik&&new Set(evidence.filter(r=>r.field==='nik'&&r.value).map(r=>r.value)).size>1)best.warnings.push('Terdapat perbedaan pembacaan digit NIK; periksa angka pada foto asli.');
  }
  // Keep V2.3 spelling protection and use new local contrast views only when names are missing,
  // merged, or disagree. No dictionary or character insertion.
  const nameRows=evidence.filter(r=>r.field==='customerName'&&r.value);
  if(!best.customerName||!best.customerName.includes(' ')||new Set(nameRows.map(r=>r.value)).size>1){
    const boxes=v24UniqueBoxes(scans.map(d=>v23RowBox(d.words||[],'customerName',c.width,c.height)).filter(Boolean),2);
    for(const box of boxes){
      const b={...box};if(card&&card.x+card.w*.735>b.x+b.h*2)b.w=Math.min(b.w,card.x+card.w*.735-b.x);
      for(const mode of ['blue-contrast','gray-adaptive']){try{
        const crop=v24Crop(c,b,mode);if(!crop)continue;
        await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'',preserve_interword_spaces:'1',tessedit_enable_doc_dict:'0'});
        const {data}=await worker.recognize(crop),raw=String(data.text||'').trim();if(raw.split(/\r?\n/).filter(x=>x.trim()).length!==1)continue;
        const value=v2Name(raw),family='v23-name-v24'+mode.replace(/-/g,'')+'-7';
        if(value)evidence.push({field:'customerName',value,conf:data.confidence??0,family});
        const geom=v23GlyphName(data.symbols||[]);
        if(value&&geom&&v23Compact(geom.value)===v23Compact(value))evidence.push({field:'customerName',value:geom.value,conf:data.confidence??0,family,geometry:true});
      }catch{}}
    }
    const name=v23NameDecision(evidence,best.customerName);
    if(name&&name!==best.customerName){best.customerName=name;best.warnings.push('Nama hasil pembacaan ulang; cocokkan ejaan dan spasi dengan foto asli.');}
  }
}

async function v3LocalEnhance(source,best,context){
  const {localModelRead}=await import('./localModel.js');
  let c=context.canvas;
  if(!c){const img=await loadImageElement(source);c=document.createElement('canvas');const scale=Math.min(1,1800/Math.max(img.width,img.height));c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);}
  const card=context.card||detectKtpCardBounds(c);
  const rows=await localModelRead(c,card);
  console.info('[L-Rekap OCR '+APP_RELEASE+'] Local model inference completed', { rows: rows.length });
  const pool={nik:[],customerName:[],birthDate:[]};
  let verified=0;
  for(const r of rows){
    const text=String(r.text||'').trim(), parent=String(r.rowText||text).trim();
    const confidence=Number(r.confidence)||0;
    if(confidence<.75)continue;
    for(const hit of v2Read({text,confidence:confidence*100}))if(hit.value&&pool[hit.field])pool[hit.field].push({value:hit.value,confidence});
    if(r.nikBand&&confidence>=.94){const v=v2Nik(text);if(v&&isValidIndonesianNIKStructure(v))pool.nik.push({value:v,confidence});}
    if(r.kind!=='value')continue;
    if(V2_LABELS.nik.test(parent)){const v=v2Nik(text);if(v)pool.nik.push({value:v,confidence});}
    if(V2_LABELS.customerName.test(parent)){const v=v2Name(text);if(v)pool.customerName.push({value:v,confidence});}
    if(V2_LABELS.birthDate.test(parent)){const v=v2Date(text);if(v)pool.birthDate.push({value:v,confidence});}
  }
  for(const [field,label] of [['nik','NIK'],['customerName','Nama'],['birthDate','Tanggal lahir']]){
    const candidates=[...new Map(pool[field].sort((a,b)=>a.confidence-b.confidence).map(r=>[r.value,r])).values()].sort((a,b)=>b.confidence-a.confidence);
    if(context.suggestionEvidence)for(const r of candidates)context.suggestionEvidence.push({field,value:r.value,conf:r.confidence*100,family:'onnx'});
    const a=candidates[0];if(!a)continue;
    if(candidates.length>1){best.warnings.push(label+' memiliki konflik pembacaan model lokal; periksa foto asli.');continue;}
    if(best[field]===a.value){if(a.confidence>=(field==='nik'?.94:.90))verified++;continue;}
    if(!best[field]&&a.confidence>=.85){best[field]=a.value;best.warnings.push(label+' hasil model lokal; cocokkan dengan foto asli.');}
    else if(best[field])best.warnings.push(label+' berbeda antara model lokal dan Tesseract; periksa foto asli.');
  }
  return verified;
}
