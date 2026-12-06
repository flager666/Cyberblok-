export const ASSETS = {
  titleBg: '/src/assets/images/title_bg_1795100297689.jpg',
  portraits: {
    fagatka: '/src/assets/images/portrait_fagatka_1795100295374.jpg',
    flager: '/src/assets/images/portrait_flager_1795100296685.jpg',
    kondzio: '/src/assets/images/portrait_kondzio_1795100296469.jpg',
    witek: '/src/assets/images/portrait_witek_1795100296932.jpg',
    melci: '/src/assets/images/portrait_melci_1795510216849.jpg',
  },
} as const;

export type SpeakerId =
  | 'fagatka'
  | 'flager'
  | 'kondzio'
  | 'witek'
  | 'melci'
  | 'rysiek'
  | 'danek'
  | 'sasiad'
  | 'ghost88'
  | 'system';

export interface SpeakerMeta {
  name: string;
  role: string;
  accentHex: string;
  image?: string;
}

export const SPEAKERS: Record<SpeakerId, SpeakerMeta> = {
  fagatka: {
    name: 'FAGATKA',
    role: 'Mieszkaniec Poziomu -2 · Netrunner',
    accentHex: '#38bdf8',
    image: ASSETS.portraits.fagatka,
  },
  flager: {
    name: 'FLAGER',
    role: 'Mentor · Łącze Implantowe',
    accentHex: '#f59e0b',
    image: ASSETS.portraits.flager,
  },
  kondzio: {
    name: 'KONDZIO',
    role: 'Hologram · Sektor Alfa',
    accentHex: '#a78bfa',
    image: ASSETS.portraits.kondzio,
  },
  witek: {
    name: 'WITEK-OMEGA',
    role: 'Proces Rdzeniowy · Anomalia',
    accentHex: '#ea580c',
    image: ASSETS.portraits.witek,
  },
  melci: {
    name: 'MYSZKA MELCI',
    role: 'Ulica przed CyberBlokiem 4 · Poziom 0',
    accentHex: '#c084fc',
    image: ASSETS.portraits.melci,
  },
  rysiek: {
    name: 'RYSIEK „BGA”',
    role: 'Handlarz Złomem · Zaułek za CyberBlokiem 4',
    accentHex: '#a855f7',
  },
  danek: {
    name: 'DANEK JASNOWIDZ',
    role: 'Suszarnia przy Piwnicy · Wydział Prewencji Czasoprzestrzennej',
    accentHex: '#a855f7',
  },
  sasiad: {
    name: 'SĄSIAD Z CELI 4B',
    role: 'Sektor -2 · Słuchacz Podcastów',
    accentHex: '#94a3b8',
  },
  ghost88: {
    name: 'CYBER_GHOST_88',
    role: 'Widz · Sektor Gamma',
    accentHex: '#cbd5e1',
  },
  system: {
    name: 'SYSTEM IMPLANTU',
    role: 'CyberBlok 4 · Powiadomienie',
    accentHex: '#22d3ee',
  },
};
