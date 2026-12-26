/** Theme word lists. Vietnamese words are written in capitals without tone marks and without spaces (DUAHAU = dưa hấu). */
export interface Theme { name: string; words: string[] }
export const THEMES: Record<'en' | 'vi', Theme[]> = {
  en: [
    { name: 'Animals', words: ['TIGER', 'PANDA', 'OTTER', 'EAGLE', 'SHARK', 'ZEBRA', 'CAMEL', 'KOALA', 'RABBIT', 'TURTLE', 'PARROT', 'DOLPHIN', 'MONKEY', 'GIRAFFE', 'BEAVER', 'FALCON'] },
    { name: 'Fruit', words: ['APPLE', 'MANGO', 'LEMON', 'MELON', 'GRAPE', 'PEACH', 'CHERRY', 'BANANA', 'ORANGE', 'PAPAYA', 'GUAVA', 'LYCHEE', 'COCONUT', 'KIWI', 'PLUM', 'DURIAN'] },
    { name: 'Space', words: ['COMET', 'ORBIT', 'GALAXY', 'PLANET', 'ROCKET', 'METEOR', 'NEBULA', 'SATURN', 'MARS', 'MOON', 'STAR', 'COSMOS', 'LUNAR', 'SOLAR', 'ALIEN', 'CRATER'] },
    { name: 'Kitchen', words: ['SPOON', 'KNIFE', 'FORK', 'PLATE', 'BOWL', 'OVEN', 'KETTLE', 'PAN', 'WHISK', 'LADLE', 'TOASTER', 'BLENDER', 'GRATER', 'APRON', 'TEAPOT', 'SKILLET'] },
    { name: 'Sports', words: ['SOCCER', 'TENNIS', 'HOCKEY', 'RUGBY', 'GOLF', 'BOXING', 'ROWING', 'SKIING', 'KARATE', 'CHESS', 'CYCLING', 'DIVING', 'ARCHERY', 'SURFING', 'BASEBALL', 'JUDO'] },
    { name: 'Weather', words: ['RAIN', 'SNOW', 'STORM', 'CLOUD', 'SUNNY', 'WINDY', 'FOGGY', 'THUNDER', 'BREEZE', 'FROST', 'HAIL', 'RAINBOW', 'TORNADO', 'DRIZZLE', 'HUMID', 'MIST'] },
    { name: 'Music', words: ['PIANO', 'GUITAR', 'VIOLIN', 'DRUMS', 'FLUTE', 'TRUMPET', 'CELLO', 'HARP', 'MELODY', 'RHYTHM', 'CHORD', 'TEMPO', 'SONG', 'CHOIR', 'BANJO', 'OPERA'] },
    { name: 'Ocean', words: ['WAVE', 'CORAL', 'REEF', 'TIDE', 'WHALE', 'SQUID', 'OYSTER', 'SHELL', 'ANCHOR', 'HARBOR', 'ISLAND', 'LAGOON', 'SEAWEED', 'STARFISH', 'CRAB', 'PEARL'] },
  ],
  vi: [
    { name: 'Con vật', words: ['MEO', 'CHO', 'VIT', 'TRAU', 'VOI', 'GAU', 'NGUA', 'THO', 'KHI', 'CUU', 'CHUOT', 'RUA', 'CASAU', 'SOC', 'HUOU', 'DOI'] },
    { name: 'Trái cây', words: ['DUAHAU', 'XOAI', 'CHUOI', 'NHAN', 'VAI', 'MIT', 'OI', 'BUOI', 'CAM', 'QUYT', 'DUA', 'MANGCUT', 'SAURIENG', 'CHOMCHOM', 'THANHLONG', 'DUDU'] },
    { name: 'Món ăn', words: ['PHO', 'BANHMI', 'BUNCHA', 'COMTAM', 'NEMRAN', 'CHAGIO', 'BANHXEO', 'BUNBO', 'HUTIEU', 'XOI', 'CHE', 'GOICUON', 'CANHCHUA', 'BANHCHUNG', 'MIQUANG', 'CAOLAU'] },
    { name: 'Thiên nhiên', words: ['NUI', 'SONG', 'BIEN', 'RUNG', 'DONG', 'SUOI', 'THAC', 'HO', 'DAO', 'MAY', 'GIO', 'MUA', 'NANG', 'TROI', 'SAO', 'TRANG'] },
    { name: 'Trường học', words: ['THAYGIAO', 'COGIAO', 'HOCSINH', 'BANGDEN', 'PHAN', 'BUTCHI', 'VO', 'SACH', 'THUOC', 'CAP', 'BANGHE', 'LOPHOC', 'BAITAP', 'KIEMTRA', 'GIOCHOI', 'TRONG'] },
    { name: 'Gia đình', words: ['BOME', 'ONGBA', 'ANHTRAI', 'CHIGAI', 'EMTRAI', 'EMGAI', 'CHU', 'BAC', 'CO', 'DI', 'CAU', 'MO', 'THIM', 'CHAU', 'CONCAI', 'HOHANG'] },
    { name: 'Thể thao', words: ['BONGDA', 'BONGRO', 'CAULONG', 'BOI', 'CHAY', 'VO', 'COVUA', 'COTUONG', 'BONGBAN', 'XEDAP', 'NHAYCAO', 'DABONG', 'THEDUC', 'YOGA', 'QUANVOT', 'BIDA'] },
    { name: 'Nghề nghiệp', words: ['BACSI', 'KYSU', 'NONGDAN', 'CONGNHAN', 'GIAOVIEN', 'LAIXE', 'DAUBEP', 'THOMAY', 'CASI', 'HOASI', 'NHABAO', 'LUATSU', 'YTA', 'PHICONG', 'THUYTHU', 'BANHANG'] },
  ],
};
