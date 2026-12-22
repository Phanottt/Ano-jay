// Locked colours, sampled from "Hinterkaifeck · Boot Crumb Character Design" (Option A, flat cold storybook).
// Amber is used ONLY for lamplight and lit windows (and the lantern itself).
export const P = {
  // world palette (Option A swatches + set art)
  navy: '#13213C',        // night navy: sky
  navyDeep: '#111C32',
  ink: '#2A1A14',         // warm dark brown ink: outlines and drawn faces (this film)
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
  scarf: '#8C3B3B', shawl: '#A0603F', apronCloth: '#D9CBB2', dress: '#3E3550', nSkin: '#E9C79F', blush: '#E8A89A',

  // the traveller ("the man from Taured"): warm taupe suit, the only warm-neutral figure in a cold world
  fedora: '#3A3530', fedoraBand: '#1E1B19',
  suit: '#7A7064', suitShade: '#5F574D', suitTrousers: '#615950',
  shirt: '#E9EEF2', tie: '#7A3B3B', tBeard: '#4A3D33', tSkin: '#E8C4A0',
  briefcase: '#5A4232', briefcaseShade: '#45321F', clasp: '#B8C2CC',
  passport: '#6B2E3A', passportPage: '#E3DCCB',
  // customs officer: navy uniform, peaked cap, round glasses, silver badge (not gold)
  oCap: '#1C2740', oVisor: '#0F1622', badge: '#C9D2DC', oJacket: '#2F3F5A', oJacketShade: '#24324A',
  oTrousers: '#27344C', oHair: '#1A1C22', oSkin: '#E2BE98', lens: '#9FB3C8', stampWood: '#6A6258', stampRubber: '#1E2430',
  // the two hotel guards: slate-teal police tunic, white gloves
  gCap: '#2E3B40', gVisor: '#121A1E', gTunic: '#46585E', gTunicShade: '#38484D', gTrousers: '#2F3C41',
  glove: '#E9EEF2', belt: '#1E2629', gSkin: '#E0BB95',
  // the detective (the police file): stone-grey trench coat, no hat, notebook
  trench: '#7E8790', trenchShade: '#646C75', trenchBelt: '#565D66', dTrousers: '#2C3440', dHair: '#15171C', dSkin: '#E4C09B',
  notebook: '#D9CBB2',

  // ---- the Taured sets (1950s Tokyo at night): cold slates and timber, amber ONLY from lamps and lit windows
  hallWall: '#46536A', hallWallShade: '#36425A', hallTrim: '#2A3550', column: '#56637A', columnShade: '#424E66',
  tileA: '#5B6780', tileB: '#3E4A62', grout: '#2E3850', terrazzo: '#6A7590',
  counter: '#6A5A4C', counterShade: '#4E4238', counterTop: '#7A6A5A', deskWood: '#5A4C40', deskWoodShade: '#433830',
  brassFree: '#AEB8C4',  // fittings are silver-grey (amber is lamplight only)
  bench: '#5C5046', glassHall: '#24365A', frameDark: '#1C2638', poster1: '#7A3B3B', poster2: '#3E6A7A', poster3: '#C9B98F',
  plane: '#C3CCD8', planeShade: '#8E9AAD', planeStripe: '#2B3F62', apron: '#2A3448', apronLine: '#C3CCD8',
  street: '#252F42', kerb: '#3A465C', bldg: '#2C3A52', bldgShade: '#202C42', bldgLit: '#384862', hotel: '#4A566C', hotelShade: '#38435A',
  roomWall: '#5E6476', roomWallShade: '#474C5E', wallpaperLine: '#6A7186', bedSheet: '#D6DCE4', bedSheetShade: '#A9B3C2', blanket: '#4E5E7A',
  carpet: '#5A3E44', carpetBorder: '#3E2A30', curtain: '#3E4E6A', corridorWall: '#566074', door: '#3E3530', doorShade: '#2E2723',
  officeWall: '#56606E', officeWallShade: '#434C5A', cabinet: '#6E7884', cabinetShade: '#545D69', folder: '#C9B98F', folderShade: '#A8986E',
  marble: '#8E96A4', marbleShade: '#6E7684', grille: '#2A303C', cellWall: '#4A5262', cellWallShade: '#3A4150', bars: '#1E232C',
  paper: '#E3DCCB', paperShade: '#C8C0AE', redPencil: '#B8343A', fuji: '#2E4370', fujiSnow: '#C3CCD8',
} as const;

export const hex = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** The desert film's palette (HOW_TO_KEEP_A_SNOWMAN_ALIVE_IN_THE_DESERT, section 2). Cyan is the one cool colour: "cold is here". */
export const D = {
  skyHaze: '#F7E3B5', skyLow: '#F3CF8E', skyHigh: '#FBF0D6',
  sand: '#E8C27A', sandShade: '#C99A55', rock: '#A8703F', rockShade: '#7E5230', ink: '#2A1A14',
  snow: '#F4F8FB', snowShade: '#CFE0EE', cyan: '#7FE3F0', panel: '#2C4A7A', panelFrame: '#9CB0C8', mirror: '#C9D6E0', carrot: '#E8762B', scarf: '#C8403A',
  nightSky: '#13213C', nightInk: '#0B1320', sun: '#FFF1D0', amber: '#F2B24C', mercury: '#F0A02E',
  steel: '#B9C2CC', steelShade: '#8C97A5', steelDark: '#5E6773', paint: '#F4EBD0', cactus: '#7C9A45', cactusShade: '#5D7A32',
  truck: '#E1A63A', truckShade: '#B8822A', wheel: '#4A3A30', cord: '#E8762B', copper: '#C98A4B', tumble: '#B8905A', tumbleShade: '#8A6838',
  vest: '#F2862A', vestShade: '#C5671D', shirt: '#F3E7C6', hardhat: '#F4C430', hatShade: '#C99A1E', bTrousers: '#8A6440', bBoots: '#D1A872', bSkin: '#EDB08C',
  camel: '#CDA066', camelShade: '#A57C46', stone: '#3B2A22', twig: '#7A5230',
} as const;
