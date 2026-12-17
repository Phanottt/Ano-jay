// Locked colours, sampled from "Hinterkaifeck · Tiny Plots Character Design" (Option A, flat cold storybook).
// Amber is used ONLY for lamplight and lit windows (and the lantern itself).
export const P = {
  // world palette (Option A swatches + set art)
  navy: '#13213C',        // night navy: sky
  navyDeep: '#111C32',
  ink: '#0B1320',         // pine ink: outlines, forest interior, darkness
  snow: '#EEF3F7',        // snow white
  snowMid: '#E3EAF2',
  snowShade: '#DCE5EE',
  slate: '#5A6B7F',       // wool slate
  amber: '#F2B24C',       // lamplight / lit windows only
  moon: '#DCE5EE',
  mountLit: '#304778',
  mountShade: '#22345A',
  pine: '#131F39',
  pineShade: '#0E1A30',
  wall: '#3D4A5B',        // house wall, lit side
  wallShade: '#2C3848',
  roof: '#2A3A54',
  roofShade: '#1E2B3E',
  door: '#1E2B3E',
  prints: '#7B8EAC',      // print grey-blue
  glassNight: '#2B3F62',  // night sky seen through a window
  glassDark: '#1A2538',   // a window whose light went out
  silhouette: '#04070D',  // the intruder: one flat near-black, no outline
  // dawn (Option C, "flat grey dawn, no warmth")
  dawnSky: '#C3CCD8',
  dawnInk: '#2A3342',
  // Andreas Gruber (locked)
  hat: '#2A2F3A', hatBand: '#4A3F35', jacket: '#5B6B7F', waistcoat: '#3C4A5C', trousers: '#283447',
  moustache: '#8A7C6A', lantern: '#F2B24C', skin: '#E6C6A4', shoe: '#1B1F28', button: '#E9EEF2',
  // the neighbours (locked)
  cap: '#5A4A3C', manJacket: '#7A5B45', beard: '#B4AC9F', manTrousers: '#4A3B30', brownShoe: '#2A211A',
  scarf: '#8C3B3B', shawl: '#A0603F', apron: '#D9CBB2', dress: '#3E3550', nSkin: '#E9C79F', blush: '#E8A89A',
} as const;

export const hex = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
