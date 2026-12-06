export const colors = {
  purple: '#6C5CE7',
  purpleBright: '#7A73FF',
  purpleDark: '#3D2EA8',
  purpleSoft: '#F0EEFF',
  green: '#138A64',
  greenDark: '#075B43',
  greenSoft: '#EAF7F1',
  gold: '#D9A520',
  goldSoft: '#FFF5D6',
  coral: '#EF6A5A',
  coralSoft: '#FFEDEB',
  blue: '#3D7DFF',
  blueSoft: '#EAF1FF',
  ink: '#16171D',
  text: '#343846',
  muted: '#747887',
  line: '#E4E3EA',
  page: '#F8F6F2',
  card: '#FFFFFF',
};

export const spacing = {
  pageX: 18,
  radius: 22,
};

export const shadow = {
  boxShadow: '0 10px 28px rgba(23, 19, 33, 0.10)',
};

export const sports = {
  Pickleball: { icon: 'tennis-ball', color: colors.green },
  Basketball: { icon: 'basketball', color: '#F97316' },
  Soccer: { icon: 'soccer', color: colors.blue },
  Tennis: { icon: 'tennis', color: '#8BC34A' },
  Volleyball: { icon: 'volleyball', color: colors.coral },
  Running: { icon: 'run-fast', color: colors.purple },
  Baseball: { icon: 'baseball', color: '#E24A4A' },
  Golf: { icon: 'golf', color: colors.greenDark },
};

// Sessions can be created with a custom sport name, so use a neutral athletic
// treatment rather than suggesting that an unknown sport is a running session.
export const fallbackSport = { icon: 'dumbbell', color: colors.purple };

export function getSportConfig(sport) {
  if (typeof sport !== 'string') return fallbackSport;
  const normalized = sport.trim().toLowerCase();
  const name = Object.keys(sports).find((key) => key.toLowerCase() === normalized);
  return name ? sports[name] : fallbackSport;
}
