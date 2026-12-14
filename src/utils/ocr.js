import { createWorker } from 'tesseract.js';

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

// Pemetaan nama provinsi & wilayah/kecamatan utama di KTP ke 2 digit awal NIK
const PROVINCE_NAME_TO_CODE = [
  { pattern: /AC[E3]H/i, code: '11' },
  { pattern: /SUM[AO]T[E3]R[AO]\s*UT[AO]R[AO]|SUMUT|M[E3]D[AO]N/i, code: '12' },
  { pattern: /SUM[AO]T[E3]R[AO]\s*B[AO]R[AO]T|SUMB[AO]R|P[AO]D[AO]NG/i, code: '13' },
  { pattern: /K[E3]PU[L1I][AO]U[AO]N\s*R[I1L][AO]U|K[E3]PR[I1L]|B[AO]T[AO]M/i, code: '21' },
  { pattern: /\bR[I1L][AO]U\b|P[E3]K[AO]NB[AO]RU/i, code: '14' },
  { pattern: /J[AO]MB[I1L]/i, code: '15' },
  { pattern: /SUM[AO]T[E3]R[AO]\s*S[E3][L1I][AO]T[AO]N|SUMS[E3][L1I]|P[AO][L1I][E3]MB[AO]NG/i, code: '16' },
  { pattern: /B[E3]NGKU[L1I]U/i, code: '17' },
  { pattern: /[L1I][AO]MPUNG/i, code: '18' },
  { pattern: /B[AO]NGK[AO]\s*B[E3][L1I][I1L]TUNG|B[AO]B[E3][L1I]/i, code: '19' },
  {
    pattern:
      /J[AO]K[AO]RT[AO]|G[AO]MB[I1L]R|DUR[I1L]\s*PU[L1I][O0]|P[E3]T[O0]J[O0]|M[E3]NT[E3]NG|T[AO]N[AO]H\s*AB[AO]NG|S[E3]N[E3]N|K[E3]M[AO]Y[O0]R[AO]N|GR[O0]G[O0][L1I]|T[AO]NJUNG\s*PR[I1L][O0]K|K[E3]B[AO]Y[O0]R[AO]N|T[E3]B[E3]T|J[AO]T[I1L]N[E3]G[AO]R[AO]|C[E3]NGK[AO]R[E3]NG/i,
    code: '31',
  },
  { pattern: /J[AO]W[AO]\s*B[AO]R[AO][TI1]|B[AO]NDUNG|B[E3]K[AO]S[I1L]|D[E3]P[O0]K|B[O0]G[O0]R|C[I1L]M[AO]H[I1L]|T[AO]S[I1L]KM[AO][L1I][AO]Y[AO]|C[I1L]R[E3]B[O0]N/i, code: '32' },
  { pattern: /J[AO]W[AO]\s*T[E3]NG[AO]H|J[AO]T[E3]NG|S[E3]M[AO]R[AO]NG|SUR[AO]K[AO]RT[AO]/i, code: '33' },
  { pattern: /Y[O0]GY[AO]K[AO]RT[AO]|S[L1I][E3]M[AO]N|B[AO]NTU[L1I]/i, code: '34' },
  { pattern: /J[AO]W[AO]\s*T[I1L]MUR|J[AO]T[I1L]M|SUR[AO]B[AO]Y[AO]|M[AO][L1I][AO]NG|S[I1L]D[O0][AO]RJ[O0]/i, code: '35' },
  { pattern: /B[AO]NT[E3]N|T[AO]NG[E3]R[AO]NG|S[E3]R[AO]NG|C[I1L][L1I][E3]G[O0]N/i, code: '36' },
  { pattern: /\bB[AO][L1I][I1L]\b|D[E3]NP[AO]S[AO]R|B[AO]DUNG/i, code: '51' },
  { pattern: /NUS[AO]\s*T[E3]NGG[AO]R[AO]\s*B[AO]R[AO]T|\bNTB\b|M[AO]T[AO]R[AO]M/i, code: '52' },
  { pattern: /NUS[AO]\s*T[E3]NGG[AO]R[AO]\s*T[I1L]MUR|\bNTT\b|KUP[AO]NG/i, code: '53' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*B[AO]R[AO]T|K[AO][L1I]B[AO]R|P[O0]NT[I1L][AO]N[AO]K/i, code: '61' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*T[E3]NG[AO]H|K[AO][L1I]T[E3]NG|P[AO][L1I][AO]NGK[AO]R[AO]Y[AO]/i, code: '62' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*S[E3][L1I][AO]T[AO]N|K[AO][L1I]S[E3][L1I]|B[AO]NJ[AO]RM[AO]S[I1L]N/i, code: '63' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*T[I1L]MUR|K[AO][L1I]T[I1L]M|S[AO]M[AO]R[I1L]ND[AO]|B[AO][L1I][I1L]KP[AO]P[AO]N/i, code: '64' },
  { pattern: /K[AO][L1I][I1L]M[AO]NT[AO]N\s*UT[AO]R[AO]|K[AO][L1I]T[AO]R[AO]|T[AO]R[AO]K[AO]N/i, code: '65' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*UT[AO]R[AO]|SU[L1I]UT|M[AO]N[AO]D[O0]/i, code: '71' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*T[E3]NG[AO]H|SU[L1I]T[E3]NG|P[AO][L1I]U/i, code: '72' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*S[E3][L1I][AO]T[AO]N|SU[L1I]S[E3][L1I]|M[AO]K[AO]SS[AO]R/i, code: '73' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*T[E3]NGG[AO]R[AO]|SU[L1I]TR[AO]|K[E3]ND[AO]R[I1L]/i, code: '74' },
  { pattern: /G[O0]R[O0]NT[AO][L1I][O0]/i, code: '75' },
  { pattern: /SU[L1I][AO]W[E3]S[I1L]\s*B[AO]R[AO]T|SU[L1I]B[AO]R|M[AO]MUJU/i, code: '76' },
  { pattern: /M[AO][L1I]UKU\s*UT[AO]R[AO]|M[AO][L1I]UT|T[E3]RN[AO]T[E3]/i, code: '82' },
  { pattern: /\bM[AO][L1I]UKU\b|AMB[O0]N/i, code: '81' },
  { pattern: /P[AO]PU[AO]\s*B[AO]R[AO]T\s*D[AO]Y[AO]|S[O0]R[O0]NG/i, code: '96' },
  { pattern: /P[AO]PU[AO]\s*B[AO]R[AO]T|M[AO]N[O0]KW[AO]R[I1L]/i, code: '92' },
  { pattern: /P[AO]PU[AO]\s*S[E3][L1I][AO]T[AO]N|M[E3]R[AO]UK[E3]/i, code: '93' },
  { pattern: /P[AO]PU[AO]\s*T[E3]NG[AO]H|N[AO]B[I1L]R[E3]/i, code: '94' },
  { pattern: /P[AO]PU[AO]\s*P[E3]GUNUNG[AO]N|W[AO]M[E3]N[AO]/i, code: '95' },
  { pattern: /\bP[AO]PU[AO]\b|J[AO]Y[AO]PUR[AO]/i, code: '91' },
];

// Kamus kata nama baku Indonesia untuk pemisahan tepat pada token nama yang tergabung tanpa spasi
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
  'KARTIKA', 'KARTINI', 'KASIM', 'KASMIR', 'KEISHA', 'KEMAL', 'KENNY', 'KETUT', 'KEVIN',
  'KHAERUL', 'KHAIRUL', 'KHAIRUNNISA', 'KHALID', 'KHARISMA', 'KHODIJAH', 'KHOLIL',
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
  'NETI', 'NI', 'NIA', 'NICHOLAS', 'NICO', 'NIKEN', 'NIKMAH', 'NILA', 'NINA', 'NINGRUM',
  'NINGSIH', 'NISA', 'NISRINA', 'NITA', 'NOER', 'NOOR', 'NORA', 'NOVA', 'NOVI', 'NOVIA',
  'NOVIANA', 'NOVIANTI', 'NOVITA', 'NOVITASARI', 'NUGRAHA', 'NUGROHO', 'NUNUNG', 'NUR',
  'NURAENI', 'NURAINI', 'NURDIN', 'NURFADILAH', 'NURHALIMAH', 'NURHALIZA', 'NURHASANAH',
  'NURHAYATI', 'NURHIDAYAH', 'NURHIDAYAT', 'NURJANAH', 'NURLAELA', 'NURLAILA', 'NURMA',
  'NURMALASARI', 'NURUL', 'NYOMAN',
  'OCTAVIA', 'OCTAVIANI', 'OKTA', 'OKTAVIA', 'OKTAVIAN', 'OKTAVIANA', 'OKTAVIANI',
  'OKTAVIANUS', 'OLIVIA', 'OMAR', 'ONGKY', 'OSCAR', 'OTONG',
  'PAMUNGKAS', 'PANDU', 'PANGESTU', 'PANJI', 'PARAMITA', 'PARDEDE', 'PATRICIA', 'PAUL',
  'PAULUS', 'PEBRIANI', 'PERMATA', 'PERMATASARI', 'PETER', 'PETRUS', 'PIETER', 'PIPIT',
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
  'SAIFUL', 'SAIFULLAH', 'SAKTI', 'SALAM', 'SALAMAH', 'SALEH', 'SALIM', 'SALMA', 'SALMAN',
  'SALSABILA', 'SAMUEL', 'SAMSUL', 'SANDI', 'SANDRA', 'SANDY', 'SANI', 'SANJAYA', 'SANTI',
  'SANTIKA', 'SANTOSO', 'SAPUTRA', 'SAPUTRI', 'SARAH', 'SARI', 'SARIPUDIN', 'SARTIKA',
  'SASMITA', 'SATRIA', 'SATRIO', 'SEKAR', 'SELAMET', 'SELVI', 'SELVIA', 'SELVIANA',
  'SEPTI', 'SEPTIAN', 'SEPTIANA', 'SEPTIANI', 'SEPTIANTO', 'SETIA', 'SETIADI', 'SETIAWAN',
  'SETIAWATI', 'SETYO', 'SETYOWATI', 'SHAFIRA', 'SHAHAB', 'SHANIA', 'SHEILA', 'SHERLY',
  'SHINTA', 'SHINTIA', 'SIDIK', 'SIGIT', 'SILVA', 'SILVI', 'SILVIA', 'SILVIANA', 'SIMON',
  'SINAGA', 'SINTA', 'SINTIA', 'SISCA', 'SISKA', 'SISWANTO', 'SITI', 'SLAMET', 'SOFI',
  'SOFIA', 'SOFIAN', 'SOFYAN', 'SOLEH', 'SOLEHA', 'SOLEHAH', 'SOLIHIN', 'SONI', 'SONIA',
  'SONNY', 'SONY', 'SRI', 'STEFANI', 'STEFANUS', 'STELLA', 'STEPHANIE', 'STEPHEN',
  'STEVEN', 'SUARDI', 'SUCI', 'SUCIATI', 'SUDARMAN', 'SUDARSO', 'SUDARSONO', 'SUDRAJAT',
  'SUGENG', 'SUGIARTO', 'SUGIHARTO', 'SUGIONO', 'SUHADA', 'SUHARDI', 'SUHARNO', 'SUHARTI',
  'SUHARTO', 'SUHENDRA', 'SUHENDRI', 'SUHERMAN', 'SUKARNO', 'SUKMA', 'SUKMAWATI',
  'SULAEMAN', 'SULAIMAN', 'SULASTRI', 'SULIS', 'SULISTIAWATI', 'SULISTYO',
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

// Bangun 3 strip zoom 3.0x khusus pita angka NIK
function buildZoomedNikStrips(leftStretched, width, height) {
  const y0 = Math.floor(height * 0.10);
  const y1 = Math.floor(height * 0.30);
  const x0 = Math.floor(width * 0.21);
  const x1 = width - 4;
  const srcW = x1 - x0;
  const srcH = y1 - y0;
  if (srcW < 150 || srcH < 20) return [];

  const subGray = new Uint8ClampedArray(srcW * srcH);
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      subGray[y * srcW + x] = leftStretched[(y0 + y) * width + (x0 + x)];
    }
  }

  const sharpGray = unsharpMaskGray(subGray, srcW, srcH, 0.75);
  const crispOtsu = applyOtsuThreshold(sharpGray, -8);
  const adaptiveBin = applyLocalAdaptiveThreshold(sharpGray, srcW, srcH, 16, 11, false);

  const scale = 3.0;
  const dstW = Math.round(srcW * scale);
  const dstH = Math.round(srcH * scale);

  function renderStrip(buffer) {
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
    dCtx.imageSmoothingEnabled = true;
    dCtx.imageSmoothingQuality = 'high';
    dCtx.drawImage(srcCanvas, 0, 0, dstW, dstH);
    return dstCanvas.toDataURL('image/png');
  }

  return [
    { label: 'NIK Strip Zoom (Sharp Gray)', url: renderStrip(sharpGray) },
    { label: 'NIK Strip Zoom (Crisp Otsu)', url: renderStrip(crispOtsu) },
    { label: 'NIK Strip Zoom (Adaptive)', url: renderStrip(adaptiveBin) },
  ];
}

// Segmentasi presisi 16 slot digit OCR-A dengan analisis tiang tengah (1 vs 3) dan celah kiri bawah (5 vs 6)
function analyzeOcrADigitSlots(nikGrayData) {
  if (!nikGrayData?.gray) return null;
  const { gray, width, height } = nikGrayData;
  if (width < 400 || height < 200) return null;

  const yScanStart = Math.floor(height * 0.08);
  const yScanEnd = Math.floor(height * 0.32);
  const xScanStart = Math.floor(width * 0.19);
  const xScanEnd = width - 2;

  const localThresh = applyLocalRectOtsu(gray, width, xScanStart, yScanStart, xScanEnd, yScanEnd, -5);
  const binary = new Uint8ClampedArray(width * height);
  for (let y = yScanStart; y <= yScanEnd; y++) {
    const rowOff = y * width;
    for (let x = xScanStart; x <= xScanEnd; x++) {
      binary[rowOff + x] = gray[rowOff + x] < localThresh ? 0 : 255;
    }
  }

  const minRowInk = Math.max(25, Math.round((xScanEnd - xScanStart) * 0.08));
  const bands = [];
  let startY = -1;
  for (let y = yScanStart; y <= yScanEnd; y++) {
    let cnt = 0;
    for (let x = xScanStart; x <= xScanEnd; x++) {
      if (binary[y * width + x] === 0) cnt++;
    }
    if (cnt >= minRowInk) {
      if (startY === -1) startY = y;
    } else if (startY !== -1) {
      if (y - startY >= 14) bands.push([startY, y - 1]);
      startY = -1;
    }
  }
  if (startY !== -1 && yScanEnd - startY >= 14) bands.push([startY, yScanEnd]);
  if (bands.length === 0) return null;

  let bestBand = bands[0];
  let bestSpan = -1;
  for (const [by0, by1] of bands) {
    let lx = xScanEnd;
    let rx = xScanStart;
    for (let y = by0; y <= by1; y++) {
      for (let x = xScanStart; x <= xScanEnd; x++) {
        if (binary[y * width + x] === 0) {
          if (x < lx) lx = x;
          if (x > rx) rx = x;
        }
      }
    }
    if (rx - lx > bestSpan) {
      bestSpan = rx - lx;
      bestBand = [by0, by1];
    }
  }

  const [yTop, yBottom] = bestBand;
  const bandH = yBottom - yTop + 1;
  if (bandH < 14 || bandH > 90) return null;

  const minColInk = Math.max(4, Math.round(bandH * 0.22));
  const runs = [];
  let rStart = -1;
  for (let x = xScanStart; x <= xScanEnd; x++) {
    let cnt = 0;
    for (let y = yTop; y <= yBottom; y++) {
      if (binary[y * width + x] === 0) cnt++;
    }
    if (cnt >= minColInk) {
      if (rStart === -1) rStart = x;
    } else if (rStart !== -1) {
      if (x - rStart >= 3) runs.push([rStart, x - 1]);
      rStart = -1;
    }
  }
  if (rStart !== -1 && xScanEnd - rStart + 1 >= 3) runs.push([rStart, xScanEnd]);
  if (runs.length === 0) return null;

  // Pisahkan cluster dengan celah ketat (<= 0.42 * bandH) agar titik dua ':' tidak ikut tergabung
  const clusters = [];
  let cur = [...runs[0]];
  for (let i = 1; i < runs.length; i++) {
    if (runs[i][0] - cur[1] <= bandH * 0.42) {
      cur[1] = runs[i][1];
    } else {
      clusters.push(cur);
      cur = [...runs[i]];
    }
  }
  clusters.push(cur);

  let digitCluster = clusters[clusters.length - 1];
  for (const c of clusters) {
    if (c[1] - c[0] > digitCluster[1] - digitCluster[0]) {
      digitCluster = c;
    }
  }

  let clusterRuns = runs.filter(
    ([a, b]) => a >= digitCluster[0] && b <= digitCluster[1] && b - a + 1 <= bandH * 1.15
  );

  // Buang titik dua ':' di ujung kiri jika tingginya pendek (< 0.65 * bandH)
  while (clusterRuns.length > 16) {
    const [fx0, fx1] = clusterRuns[0];
    let fy0 = yBottom;
    let fy1 = yTop;
    for (let y = yTop; y <= yBottom; y++) {
      for (let x = fx0; x <= fx1; x++) {
        if (binary[y * width + x] === 0) {
          if (y < fy0) fy0 = y;
          if (y > fy1) fy1 = y;
        }
      }
    }
    if (fy1 - fy0 + 1 < bandH * 0.68) {
      clusterRuns.shift();
    } else {
      break;
    }
  }

  let digitBoxes = [];
  if (clusterRuns.length === 16) {
    digitBoxes = clusterRuns;
  } else {
    const xLeft = clusterRuns.length > 0 ? clusterRuns[0][0] : digitCluster[0];
    const xRight = clusterRuns.length > 0 ? clusterRuns[clusterRuns.length - 1][1] : digitCluster[1];
    const span = xRight - xLeft + 1;
    const slotW = span / 16;
    if (slotW < bandH * 0.40 || slotW > bandH * 1.15) return null;
    for (let k = 0; k < 16; k++) {
      digitBoxes.push([
        Math.round(xLeft + k * slotW),
        Math.min(width - 1, Math.round(xLeft + (k + 1) * slotW)),
      ]);
    }
  }

  function zoneInkDensity(sx, ex, cyTop, cyBottom, u0, u1, v0, v1, skipMidBar = false) {
    const w = ex - sx + 1;
    const h = cyBottom - cyTop + 1;
    const xStart = sx + Math.floor(w * u0);
    const xEnd = Math.min(ex, sx + Math.ceil(w * u1));
    const yStart = cyTop + Math.floor(h * v0);
    const yEnd = Math.min(cyBottom, cyTop + Math.ceil(h * v1));

    let activeRows = 0;
    let totalRows = 0;
    for (let y = yStart; y <= yEnd; y++) {
      const relY = (y - cyTop) / h;
      if (skipMidBar && relY >= 0.44 && relY <= 0.56) continue;
      totalRows++;
      for (let x = xStart; x <= xEnd; x++) {
        if (binary[y * width + x] === 0) {
          activeRows++;
          break;
        }
      }
    }
    return totalRows > 0 ? activeRows / totalRows : 0;
  }

  function zoneDarkness(sx, ex, cyTop, cyBottom, u0, u1, v0, v1) {
    const w = ex - sx + 1;
    const h = cyBottom - cyTop + 1;
    const xStart = sx + Math.floor(w * u0);
    const xEnd = Math.min(ex, sx + Math.ceil(w * u1));
    const yStart = cyTop + Math.floor(h * v0);
    const yEnd = Math.min(cyBottom, cyTop + Math.ceil(h * v1));

    let rowMinsSum = 0;
    let rows = 0;
    for (let y = yStart; y <= yEnd; y++) {
      let minVal = 255;
      for (let x = xStart; x <= xEnd; x++) {
        const g = gray[y * width + x];
        if (g < minVal) minVal = g;
      }
      rowMinsSum += 255 - minVal;
      rows++;
    }
    return rows > 0 ? rowMinsSum / rows : 0;
  }

  return digitBoxes.map(([sx, ex]) => {
    const slotW = ex - sx + 1;
    if (slotW < 6) return null;

    let cyTop = yBottom;
    let cyBottom = yTop;
    for (let y = yTop; y <= yBottom; y++) {
      for (let x = sx; x <= ex; x++) {
        if (binary[y * width + x] === 0) {
          if (y < cyTop) cyTop = y;
          if (y > cyBottom) cyBottom = y;
          break;
        }
      }
    }
    if (cyBottom - cyTop + 1 < 12) {
      cyTop = yTop;
      cyBottom = yBottom;
    }

    // 1 vs 3: berhenti di v=0.76 agar kaki horizontal OCR-A '1' tidak mengotori kuadran bawah
    const centerStem = zoneInkDensity(sx, ex, cyTop, cyBottom, 0.38, 0.62, 0.22, 0.76, true);
    const upperRight = zoneInkDensity(sx, ex, cyTop, cyBottom, 0.68, 0.94, 0.22, 0.44, false);
    const lowerRight = zoneInkDensity(sx, ex, cyTop, cyBottom, 0.68, 0.94, 0.54, 0.76, false);
    const upperLeftMid = zoneInkDensity(sx, ex, cyTop, cyBottom, 0.06, 0.34, 0.24, 0.44, false);
    const lowerLeftMid = zoneInkDensity(sx, ex, cyTop, cyBottom, 0.06, 0.34, 0.54, 0.74, false);

    if (centerStem >= 0.54 && upperRight <= 0.32 && lowerRight <= 0.32 && lowerLeftMid <= 0.34) {
      return '1';
    }
    if (centerStem <= 0.36 && upperRight >= 0.45 && lowerRight >= 0.45 && upperLeftMid <= 0.32 && lowerLeftMid <= 0.32) {
      return '3';
    }

    // 5 vs 6: cek dinding kiri atas (v=0.20..0.42) vs celah kiri tepat di bawah palang tengah (v=0.55..0.71)
    const upperLeftWall = zoneInkDensity(sx, ex, cyTop, cyBottom, 0.05, 0.38, 0.20, 0.42, false);
    const lowerLeftGap = zoneInkDensity(sx, ex, cyTop, cyBottom, 0.05, 0.38, 0.55, 0.71, false);
    const upperLeftDark = zoneDarkness(sx, ex, cyTop, cyBottom, 0.05, 0.38, 0.20, 0.42);
    const lowerLeftDark = zoneDarkness(sx, ex, cyTop, cyBottom, 0.05, 0.38, 0.55, 0.71);

    if (
      upperLeftWall >= 0.50 &&
      upperRight <= 0.35 &&
      lowerRight >= 0.45 &&
      (lowerLeftGap <= 0.32 || (upperLeftDark > 45 && lowerLeftDark < upperLeftDark * 0.58))
    ) {
      return '5';
    }
    if (
      upperLeftWall >= 0.50 &&
      upperRight <= 0.36 &&
      lowerRight >= 0.45 &&
      lowerLeftGap >= 0.52 &&
      lowerLeftDark >= upperLeftDark * 0.65
    ) {
      return '6';
    }
    if (upperLeftWall >= 0.48 && lowerLeftGap >= 0.48 && upperRight >= 0.46 && lowerRight >= 0.46) {
      return '8';
    }

    return null;
  });
}

function isPlausibleKtpBirthYear2(yy2) {
  const currentYear2 = new Date().getFullYear() % 100;
  const maxYoungYear2 = Math.max(0, currentYear2 - 17);
  return yy2 >= 20 || yy2 <= maxYoungYear2;
}

// Perbaiki 1 digit tertukar (6<->5, 3<->1, 8<->6) jika kandidat NIK belum lolos struktur resmi Dukcapil
function repairStructuralDigitConfusion(nik16, slotHints = null) {
  if (!/^\d{16}$/.test(nik16)) return nik16;
  if (isValidIndonesianNIKStructure(nik16)) return nik16;

  const confusionMap = {
    '6': ['5', '8'],
    '5': ['6', '8'],
    '3': ['1', '8'],
    '1': ['3', '7'],
    '8': ['6', '5', '3'],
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
      if (Array.isArray(slotHints) && slotHints[i] === alt) sc += 40;
      if (i === 2 || i === 4) sc += 25;
      if (sc > bestScore) {
        bestScore = sc;
        bestRepaired = cand;
      }
    }
  }

  return bestRepaired;
}

function resolveBestNik(
  nikCandidates,
  headerProvCode = '',
  expectedDateCode = '',
  expectedMonthYear = '',
  expectedDayMod40 = '',
  nikGrayData = null
) {
  const slotHints = analyzeOcrADigitSlots(nikGrayData);

  const validList = nikCandidates
    .map((n) => applyHeaderGuidedProvinceRepair(n, headerProvCode))
    .map((n) => repairStructuralDigitConfusion(n, slotHints))
    .filter((n) => /^\d{16}$/.test(n));

  if (validList.length === 0) return '';

  const structuredList = validList.filter((n) => isValidIndonesianNIKStructure(n));
  const pool = structuredList.length > 0 ? structuredList : validList;

  pool.sort(
    (a, b) =>
      scoreNikCandidate(b, headerProvCode, expectedDateCode, expectedMonthYear, expectedDayMod40, true) -
      scoreNikCandidate(a, headerProvCode, expectedDateCode, expectedMonthYear, expectedDayMod40, true)
  );
  const baseline = pool[0];

  const chars = baseline.split('');
  for (let k = 0; k < 16; k++) {
    if (k < 2 && /^\d{2}$/.test(headerProvCode)) {
      chars[k] = headerProvCode[k];
      continue;
    }

    if (
      k >= 6 &&
      k <= 11 &&
      /^\d{6}$/.test(expectedDateCode) &&
      baseline.slice(6, 12) === expectedDateCode
    ) {
      chars[k] = expectedDateCode[k - 6];
      continue;
    }

    if (k >= 8 && k <= 11 && /^\d{4}$/.test(expectedMonthYear)) {
      const testWithMy = chars.slice(0, 8).concat(expectedMonthYear.split(''), chars.slice(12)).join('');
      if (isValidIndonesianNIKStructure(testWithMy)) {
        chars[k] = expectedMonthYear[k - 8];
        continue;
      }
    }
    if (k >= 6 && k <= 7 && /^\d{2}$/.test(expectedDayMod40)) {
      const curDay = parseInt(chars[6] + chars[7], 10);
      const isFemale = curDay > 40;
      const targetDayStr = String(parseInt(expectedDayMod40, 10) + (isFemale ? 40 : 0)).padStart(2, '0');
      const testWithDay = chars.slice(0, 6).concat(targetDayStr.split(''), chars.slice(8)).join('');
      if (isValidIndonesianNIKStructure(testWithDay)) {
        chars[k] = targetDayStr[k - 6];
        continue;
      }
    }

    const votes = new Map();
    for (const cand of pool) {
      const ch = cand[k];
      votes.set(ch, (votes.get(ch) || 0) + 1);
    }

    const hint = Array.isArray(slotHints) ? slotHints[k] : null;
    const involvesOneThree = votes.has('1') || votes.has('3') || chars[k] === '1' || chars[k] === '3';
    const involvesFiveSixEight =
      votes.has('5') ||
      votes.has('6') ||
      votes.has('8') ||
      chars[k] === '5' ||
      chars[k] === '6' ||
      chars[k] === '8';

    if (
      (involvesOneThree && (hint === '1' || hint === '3')) ||
      (involvesFiveSixEight && (hint === '5' || hint === '6' || hint === '8'))
    ) {
      const candidate = chars.slice(0, k).concat([hint], chars.slice(k + 1)).join('');
      if (isValidIndonesianNIKStructure(candidate)) {
        if (k === 10 || k === 11) {
          const candYy = parseInt(candidate.slice(10, 12), 10);
          const curYy = parseInt(chars.slice(10, 12).join(''), 10);
          if (isPlausibleKtpBirthYear2(candYy) || !isPlausibleKtpBirthYear2(curYy)) {
            chars[k] = hint;
            continue;
          }
        } else {
          chars[k] = hint;
          continue;
        }
      }
    }

    let bestChar = chars[k];
    let bestScore = -999;
    for (const [ch, cnt] of votes.entries()) {
      const testCand = chars.slice(0, k).concat([ch], chars.slice(k + 1)).join('');
      if (!isValidIndonesianNIKStructure(testCand)) continue;
      let sc = cnt * 10;
      if ((k === 10 || k === 11) && isPlausibleKtpBirthYear2(parseInt(testCand.slice(10, 12), 10))) {
        sc += 25;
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

  // Pass 1: Blok Teks Kiri Lengkap (lebar 0.705 agar bingkai foto/tanda tangan kanan tidak ikut)
  const leftBlock = extractMaxRgbFromCard(0.01, 0.015, 0.705, 0.945, 1300, false, 16);
  const leftFlat = normalizeIlluminationFlatField(leftBlock.cleanGray, leftBlock.width, leftBlock.height, 34);
  const leftStretched = stretchContrast(leftFlat, 0.008, 0.86);
  const leftBlockUrl = grayToCanvasDataUrl(leftStretched, leftBlock.width, leftBlock.height);

  // Pass 2: Blok Teks Kiri Binarisasi Otsu Crisp
  const leftOtsu = applyOtsuThreshold(leftStretched, 2);
  const leftOtsuUrl = grayToCanvasDataUrl(leftOtsu, leftBlock.width, leftBlock.height);

  // Pass 2B: 3 Strip Zoom 3.0x khusus pita angka NIK
  const nikZoomStrips = buildZoomedNikStrips(leftStretched, leftBlock.width, leftBlock.height);

  // Pass 3: Value-Column Crop (lebar 0.48 agar bersih dari bingkai kanan)
  const valCol = extractMaxRgbFromCard(0.225, 0.195, 0.48, 0.74, 1150, false, 24);
  const valFlat = normalizeIlluminationFlatField(valCol.cleanGray, valCol.width, valCol.height, 30);
  const valStretched = stretchContrast(valFlat, 0.008, 0.86);
  const valueColumnUrl = grayToCanvasDataUrl(valStretched, valCol.width, valCol.height);

  // Pass 4: Rotasi 90 derajat
  const rot = extractMaxRgbFromCard(0, 0, 1, 1, 1250, true, 0);
  const rotFlat = normalizeIlluminationFlatField(rot.cleanGray, rot.width, rot.height, 34);
  const rotStretched = stretchContrast(rotFlat, 0.01, 0.86);
  const rotatedUrl = grayToCanvasDataUrl(rotStretched, rot.width, rot.height);

  return {
    leftBlockUrl,
    leftOtsuUrl,
    nikZoomStrips,
    valueColumnUrl,
    rotatedUrl,
    nikGrayData: {
      gray: leftStretched,
      width: leftBlock.width,
      height: leftBlock.height,
    },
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

function applyHeaderGuidedProvinceRepair(nik16, headerProvCode = '') {
  if (!/^\d{16}$/.test(nik16) || !/^\d{2}$/.test(headerProvCode)) return nik16;
  const currentProv = nik16.slice(0, 2);
  if (currentProv === headerProvCode) return nik16;

  const diffCount =
    (currentProv[0] !== headerProvCode[0] ? 1 : 0) +
    (currentProv[1] !== headerProvCode[1] ? 1 : 0);

  if (diffCount === 1) {
    const repaired = headerProvCode + nik16.slice(2);
    if (isValidIndonesianNIKStructure(repaired)) {
      return repaired;
    }
  }

  return nik16;
}

function extractProvinceCodeFromHeader(rawText) {
  for (const entry of PROVINCE_NAME_TO_CODE) {
    if (entry.pattern.test(rawText)) {
      return entry.code;
    }
  }
  return '';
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
  expectedDateCode,
  expectedMonthYear,
  expectedDayMod40,
  isExplicitLine
) {
  if (!/^\d{16}$/.test(nik16)) return -999;
  let score = 0;
  if (isValidIndonesianNIKStructure(nik16)) score += 100;
  if (isKnownIndonesianProvince(nik16)) score += 45;
  if (isExplicitLine) score += 30;
  if (headerProvCode && nik16.slice(0, 2) === headerProvCode) score += 70;
  if (expectedDateCode && nik16.slice(6, 12) === expectedDateCode) {
    score += 75;
  } else {
    if (expectedMonthYear && nik16.slice(8, 12) === expectedMonthYear) score += 45;
    if (expectedDayMod40) {
      const dayVal = parseInt(nik16.slice(6, 8), 10);
      const modDay = String(dayVal > 40 ? dayVal - 40 : dayVal).padStart(2, '0');
      if (modDay === expectedDayMod40) score += 30;
    }
  }
  if (isPlausibleKtpBirthYear2(parseInt(nik16.slice(10, 12), 10))) score += 15;
  return score;
}

function extractBestNikFromDigitStream(
  digitStream,
  headerProvCode = '',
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
    const provRepaired = applyHeaderGuidedProvinceRepair(rawSub, headerProvCode);
    const candidate = repairStructuralDigitConfusion(provRepaired, null);
    const sc = scoreNikCandidate(
      candidate,
      headerProvCode,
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
  return /\b(?:NIK|NAMA|NARNA|SAMA|TEMPAT|TORMPAT|TAMPAT|LAHIR|LAHLR|TANGGAL|TGL|JENIS|KELAMIN|GOL|DARAH|ALAMAT|ALARNAT|AIAMAT|DESA|KECAMATAN|AGAMA|STATUS|PERKAWINAN|PEKERJAAN|KEWARGANEGARAAN|BERLAKU|SEUMUR|HIDUP|PROVINSI|KABUPATEN|KOTA|WNI)\b/.test(
    upper
  );
}

function containsPlaceOrCityWord(str) {
  const upper = (str || '').toUpperCase();
  return /\b(?:BALIKPAPAN|BATAM|KOTABATAM|SERASAN|JAKARTA|BANDUNG|SURABAYA|MEDAN|MAKASSAR|SEMARANG|PALEMBANG|PEKANBARU|DENPASAR|YOGYAKARTA|SOLO|SURAKARTA|MALANG|BOGOR|DEPOK|TANGERANG|BEKASI|PONTIANAK|SAMARINDA|BANJARMASIN|MANADO|PALU|KENDARI|AMBON|JAYAPURA|KUPANG|MATARAM|SERANG|CILEGON|TANGERANG\s*SELATAN)\b/.test(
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

function scoreNameCandidate(name, authorityBonus = 0) {
  if (!name || name.length < 3 || name.length > 50) return -999;
  if (containsNonNameWord(name)) return -999;

  const words = name.split(/\s+/);
  if (words.length > 6) return -999;
  const singleLetters = words.filter((w) => w.length === 1).length;
  if (singleLetters >= 2) return -999;

  if (words.length === 1 && name.length <= 3) return -999;

  let score = authorityBonus;
  score += Math.min(name.length, 26);
  if (words.length >= 2) score += 20;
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
    .filter((c) => c.name && !containsPlaceOrCityWord(c.name) && scoreNameCandidate(c.name, 100) >= 0);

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
      if (INDONESIAN_NAME_WORDS.has(w)) q += 20;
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

function extractKtpBirthInfo(lines) {
  let ttlLineIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /(?:T[eo]mp[ao]t\s*[/\\|1lI]?\s*(?:T[gq9][l1iI]|T[ao]ngg[ao][l1])\s*L[ao]h[i1l]r|T[eo]mp[ao]t\s+L[ao]h[i1l]r|T[gq9][l1iI]\s*L[ao]h[i1l]r)\s*[:;=\-.]?\s*(.+)$/i
    );
    if (!m) continue;

    ttlLineIdx = i;
    const val = m[1].trim();
    const dateMatch = val.match(
      /[,;./]?\s*([0-3OolI]\d)\s*[-/. ]\s*([01OolI]\d)\s*[-/. ]\s*((?:19|20)[0-9OolI]{2})/
    );

    if (dateMatch) {
      const rawPlace = val.slice(0, dateMatch.index);
      const birthPlace = cleanAlphaField(rawPlace);
      const birthDate = parseDateParts(dateMatch[1], dateMatch[2], dateMatch[3]);
      if (birthPlace && !containsKtpLabelWord(birthPlace)) {
        return { birthPlace, birthDate, ttlLineIdx };
      }
    }

    const partialDateMatch = val.match(/[,;./]?\s*\d{2}\s*[-/.]\s*\d{2}/);
    const rawPlace = partialDateMatch ? val.slice(0, partialDateMatch.index) : val;
    const birthPlace = cleanAlphaField(rawPlace);
    if (birthPlace && !containsKtpLabelWord(birthPlace)) {
      return { birthPlace, birthDate: '', ttlLineIdx };
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const pattern = line.match(
      /([A-Za-z][A-Za-z\s.'-]{2,25})[,;./]\s*([0-3OolI]\d)\s*[-/. ]\s*([01OolI]\d)\s*[-/. ]\s*((?:19|20)[0-9OolI]{2})/
    );
    if (!pattern) continue;

    const placePart = pattern[1].replace(/^.*(?:LAHIR|LAHLR|TGL|TANGGAL|TEMPAT|TORMPAT)\s*[:;=\-.]?\s*/i, '');
    const birthPlace = cleanAlphaField(placePart);
    const birthDate = parseDateParts(pattern[2], pattern[3], pattern[4]);

    if (birthPlace.length >= 3 && !containsKtpLabelWord(birthPlace)) {
      return { birthPlace, birthDate, ttlLineIdx: i };
    }
  }

  return { birthPlace: '', birthDate: '', ttlLineIdx };
}

function stripTrailingFieldBleed(rawVal) {
  return (rawVal || '').replace(
    /\s+(?:T[eo]mp[ao]t|T[gq9][l1iI]|L[ao]h[i1l]r|J[eo]n[i1l]s|K[eo]l[ao]m[i1l]n|A[l1I][ao][mn][ao]t|G[o0][l1I]\.?\s*D[ao]r[ao]h).*$/i,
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
      const sc = scoreNameCandidate(candidate, 115);
      if (sc > bestScore) {
        bestScore = sc;
        bestName = candidate;
      }
    }
    if (!bestName) {
      for (let i = 0; i < Math.min(2, lines.length); i++) {
        if (/\d{2}[-/.]\d{2}[-/.]\d{4}/.test(lines[i])) break;
        const candidate = cleanAlphaField(stripTrailingFieldBleed(lines[i]), true);
        const sc = scoreNameCandidate(candidate, 95);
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
    const sc = scoreNameCandidate(candidate, 45);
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
      /(?:^|[^A-Za-z])(?:Agama|Status|Perkawinan|Pekerjaan|Kewarganegaraan|Berlaku|ISLAM|KRISTEN|CHRISTIAN|KATOLIK|HINDU|BUDDHA|KONGHUCU|KAWIN|BELUM|CERAI)\b/i.test(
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
  knownDateParts = { expectedDateCode: '', expectedMonthYear: '', expectedDayMod40: '' },
  isValueColumnCrop = false
) {
  const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);
  const headerProvCode = extractProvinceCodeFromHeader(rawText) || knownHeaderProvCode;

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

export async function extractTextFromImage(imageSource, mode = 'rekening', onProgress) {
  let worker = null;
  try {
    worker = await createWorker('eng', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      },
    });

    if (mode === 'ktp') {
      const {
        leftBlockUrl,
        leftOtsuUrl,
        nikZoomStrips,
        valueColumnUrl,
        rotatedUrl,
        nikGrayData,
      } = await buildKtpPasses(imageSource);

      const best = {
        nik: '',
        customerName: '',
        birthPlace: '',
        birthDate: '',
        gender: '',
        address: '',
        occupation: '',
      };
      let headerProvCode = '';
      let knownDateParts = { expectedDateCode: '', expectedMonthYear: '', expectedDayMod40: '' };
      const nikCandidates = [];
      const nameCandidates = [];

      const passes = [
        { name: 'Full Left Block', url: leftBlockUrl, psm: '6', whitelist: '', isValueCol: false },
        { name: 'Full Left Block (Otsu)', url: leftOtsuUrl, psm: '6', whitelist: '', isValueCol: false },
        { name: 'Value Column (Full Margin)', url: valueColumnUrl, psm: '6', whitelist: '', isValueCol: true },
        { name: 'Rotated 90deg', url: rotatedUrl, psm: '3', whitelist: '', isValueCol: false },
      ];

      for (const pass of passes) {
        if (
          pass.name === 'Rotated 90deg' &&
          nameCandidates.length > 0 &&
          best.birthDate &&
          nikCandidates.length > 0
        ) {
          break;
        }

        try {
          await worker.setParameters({
            tessedit_pageseg_mode: pass.psm,
            tessedit_char_whitelist: pass.whitelist,
            preserve_interword_spaces: '1',
          });
        } catch (_e) {
          // Abaikan jika parameter tidak didukung
        }

        const { data } = await worker.recognize(pass.url);
        console.log(`[L-Rekap OCR KTP - ${pass.name}]:`, data.text);
        const parsed = parseKtpFieldsFromText(
          data.text || '',
          headerProvCode,
          knownDateParts,
          pass.isValueCol
        );

        if (parsed.headerProvCode && !headerProvCode) {
          headerProvCode = parsed.headerProvCode;
        }
        if (parsed.dateParts.expectedDateCode && !knownDateParts.expectedDateCode) {
          knownDateParts.expectedDateCode = parsed.dateParts.expectedDateCode;
        }
        if (parsed.dateParts.expectedMonthYear && !knownDateParts.expectedMonthYear) {
          knownDateParts.expectedMonthYear = parsed.dateParts.expectedMonthYear;
        }
        if (parsed.dateParts.expectedDayMod40 && !knownDateParts.expectedDayMod40) {
          knownDateParts.expectedDayMod40 = parsed.dateParts.expectedDayMod40;
        }

        if (parsed.nik && /^\d{16}$/.test(parsed.nik)) {
          nikCandidates.push(parsed.nik);
        }

        if (parsed.customerName) {
          nameCandidates.push({ name: parsed.customerName, score: parsed.nameScore });
        }
        if (parsed.birthPlace && !best.birthPlace) {
          best.birthPlace = parsed.birthPlace;
        }
        if (parsed.birthDate && !best.birthDate) {
          best.birthDate = parsed.birthDate;
        }
        if (parsed.gender && !best.gender) {
          best.gender = parsed.gender;
        }
        if (parsed.address && parsed.address.length > best.address.length) {
          best.address = parsed.address;
        }
        if (parsed.occupation && !best.occupation) {
          best.occupation = parsed.occupation;
        }
      }

      for (const strip of nikZoomStrips) {
        try {
          await worker.setParameters({
            tessedit_pageseg_mode: '7',
            tessedit_char_whitelist: '0123456789',
          });
          const { data } = await worker.recognize(strip.url);
          console.log(`[L-Rekap OCR KTP - ${strip.label}]:`, data.text);
          const stream = (data.text || '').replace(/\D/g, '');
          const { valid } = extractBestNikFromDigitStream(
            stream,
            headerProvCode,
            knownDateParts.expectedDateCode,
            knownDateParts.expectedMonthYear,
            knownDateParts.expectedDayMod40,
            true
          );
          if (valid) nikCandidates.push(valid);
        } catch (_e) {
          // Abaikan jika gagal
        }
      }

      best.customerName = reconcileNameSpacingAcrossPasses(nameCandidates);

      const finalDateParts = buildExpectedNikDateParts(best.birthDate, best.gender);
      best.nik = resolveBestNik(
        nikCandidates,
        headerProvCode,
        finalDateParts.expectedDateCode || knownDateParts.expectedDateCode,
        finalDateParts.expectedMonthYear || knownDateParts.expectedMonthYear,
        finalDateParts.expectedDayMod40 || knownDateParts.expectedDayMod40,
        nikGrayData
      );

      return best;
    }

    const { primaryUrl, secondaryUrl } = await prepareImagesForOCR(imageSource, mode);

    if (mode === 'rekening') {
      const res1 = await worker.recognize(primaryUrl);
      console.log('[L-Rekap OCR Pass 1]:', res1.data.text);
      let parsed = parseRekeningFromText(res1.data.text || '');

      if (parsed.accountNumber.length !== 13 && secondaryUrl) {
        const res2 = await worker.recognize(secondaryUrl);
        console.log('[L-Rekap OCR Pass 2]:', res2.data.text);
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
    console.error('OCR Error:', error);
    if (mode === 'ktp') {
      return {
        nik: '',
        customerName: '',
        birthPlace: '',
        birthDate: '',
        gender: '',
        address: '',
        occupation: '',
      };
    }
    return mode === 'rekening' ? { accountNumber: '', detectedProduct: '' } : '';
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}