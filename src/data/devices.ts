// Modelos y capacidades para el cotizador. Agrega aquí los modelos nuevos.
type Catalog = Record<string, string[]>;

const C = {
  a: ['64 GB', '128 GB', '256 GB'],
  b: ['64 GB', '256 GB', '512 GB'],
  c: ['128 GB', '256 GB', '512 GB'],
  d: ['128 GB', '256 GB', '512 GB', '1 TB'],
  e: ['256 GB', '512 GB', '1 TB'],
  f: ['256 GB', '512 GB'],
  g: ['256 GB', '512 GB', '1 TB', '2 TB'],
};

export const DEVICES: Record<'iPhone' | 'MacBook' | 'iPad', Catalog> = {
  iPhone: {
    'iPhone 11': C.a, 'iPhone 11 Pro': C.b, 'iPhone 11 Pro Max': C.b,
    'iPhone 12 mini': C.a, 'iPhone 12': C.a, 'iPhone 12 Pro': C.c, 'iPhone 12 Pro Max': C.c,
    'iPhone 13 mini': C.c, 'iPhone 13': C.c, 'iPhone 13 Pro': C.d, 'iPhone 13 Pro Max': C.d,
    'iPhone 14': C.c, 'iPhone 14 Plus': C.c, 'iPhone 14 Pro': C.d, 'iPhone 14 Pro Max': C.d,
    'iPhone 15': C.c, 'iPhone 15 Plus': C.c, 'iPhone 15 Pro': C.d, 'iPhone 15 Pro Max': C.e,
    'iPhone 16e': C.c, 'iPhone 16': C.c, 'iPhone 16 Plus': C.c, 'iPhone 16 Pro': C.d, 'iPhone 16 Pro Max': C.e,
    'iPhone 17': C.f, 'iPhone Air': C.e, 'iPhone 17 Pro': C.e, 'iPhone 17 Pro Max': C.g,
  },
  MacBook: {
    'MacBook Air M1': ['256 GB', '512 GB', '1 TB', '2 TB'],
    'MacBook Air M2 13"': C.g, 'MacBook Air M2 15"': C.g,
    'MacBook Air M3 13"': C.g, 'MacBook Air M3 15"': C.g,
    'MacBook Air M4 13"': C.g, 'MacBook Air M4 15"': C.g,
    'MacBook Pro M1 13"': C.g, 'MacBook Pro M2 13"': C.g,
    'MacBook Pro 14" (M1/M2/M3 Pro o Max)': ['512 GB', '1 TB', '2 TB', '4 TB', '8 TB'],
    'MacBook Pro 16" (M1/M2/M3 Pro o Max)': ['512 GB', '1 TB', '2 TB', '4 TB', '8 TB'],
    'MacBook Pro 14" M4': ['512 GB', '1 TB', '2 TB', '4 TB'],
    'MacBook Pro 16" M4 Pro o Max': ['512 GB', '1 TB', '2 TB', '4 TB', '8 TB'],
  },
  iPad: {
    'iPad 9ª gen': ['64 GB', '256 GB'], 'iPad 10ª gen': ['64 GB', '256 GB'], 'iPad 11ª gen (A16)': ['128 GB', '256 GB', '512 GB'],
    'iPad mini 6': ['64 GB', '256 GB'], 'iPad mini 7': ['128 GB', '256 GB', '512 GB'],
    'iPad Air M1': ['64 GB', '256 GB'], 'iPad Air M2': C.d, 'iPad Air M3': C.d,
    'iPad Pro M1': ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB'], 'iPad Pro M2': ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB'],
    'iPad Pro M4': ['256 GB', '512 GB', '1 TB', '2 TB'],
  },
};

export const REPLACED_PARTS = ['Pantalla', 'Batería', 'Cámara', 'Tapa trasera', 'Face ID / Touch ID', 'Placa'];
