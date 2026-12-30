// Shared material library.
import * as THREE from 'three';
import { std, DETAIL } from '../core/materials.js';
import { surface } from '../core/textures.js';

export function createPalette(T) {
  const tex = (name, scale, extra, opts) => std(surface(T, name, scale, extra), opts);
  const flat = (color, roughness = 0.6, metalness = 0, opts, extra = {}) =>
    std({ color, roughness, metalness, ...extra }, opts);
  const glow = (color, intensity) =>
    std({ color: 0x050505, emissive: color, emissiveIntensity: intensity, roughness: 0.4 }, { wet: 0, grime: 0.15, ao: 0, detail: 'none' });

  const M = {
    concrete: tex('concrete', 3.2, { color: 0xb4b0aa }),
    concreteDark: tex('concrete', 2.6, { color: 0x6b6863 }),
    concreteWarm: tex('concrete', 3.6, { color: 0xc2ab8e }),
    tileBeige: tex('tile', 1.6, { color: 0xc9a986 }),
    tileBrown: tex('tile', 1.5, { color: 0x7d4a36 }),
    tileWhite: tex('tile', 1.7, { color: 0xd6d6d0 }),
    tileGreen: tex('tile', 1.4, { color: 0x56786c }),
    tileDark: tex('tile', 1.5, { color: 0x3b3a42 }),
    tilePink: tex('tile', 1.3, { color: 0xb87a82 }),
    plaster: tex('plaster', 2.8, { color: 0xd8cfbd }),
    plasterBlue: tex('plaster', 2.8, { color: 0x7f94a3 }),
    plasterOchre: tex('plaster', 2.4, { color: 0xb8924f }),
    shutter: tex('shutter', 2.2, { color: 0xb9bcbd }),
    shutterGreen: tex('shutter', 2.2, { color: 0x6f8f7e }),
    shutterBrown: tex('shutter', 2.2, { color: 0x8a7766 }),
    hinoki: tex('wood', 1.3, { color: 0xffe2b8 }, { wet: 0.25, grime: 0.2 }),
    hinokiDry: tex('wood', 1.1, { color: 0xfff0d4, envMapIntensity: 0.25 }, { wet: 0, grime: 0.05, ao: 0 }),
    cedar: tex('wood', 1.2, { color: 0x4a3426 }, { wet: 0.5, grime: 0.35 }),
    yakisugi: tex('wood', 1.0, { color: 0x1f1a18 }, { wet: 0.6, grime: 0.3 }),
    stone: tex('stone', 2.0, { color: 0xbfbcb6 }),
    marbleDark: tex('stone', 2.4, { color: 0x4a3a44 }, { wet: 0.9, grime: 0.3 }),
    paving: tex('paving', 1.6, { color: 0xb0aaa2 }),
    roofTile: tex('roofTile', 1.6, {}, { wet: 1, grime: 0.4, ao: 0 }),
    paintWhite: tex('paint', 1.8, { color: 0xdedbd2 }),
    paintCream: tex('paint', 1.5, { color: 0xc8bc9c }),
    paintGray: tex('paint', 1.6, { color: 0x74767a }),
    paintDark: tex('paint', 1.4, { color: 0x2a2b2e }),
    paintRed: tex('paint', 1.3, { color: 0xb02418 }),
    paintBlue: tex('paint', 1.5, { color: 0x24508a }),
    paintGreen: tex('paint', 1.5, { color: 0x2f6a4a }),
    paintYellow: tex('paint', 1.5, { color: 0xd8a418 }),
    alu: flat(0x9a9da0, 0.38, 0.85, { grime: 0.5 }),
    steel: flat(0x6c6f72, 0.3, 0.95, { grime: 0.35 }),
    iron: flat(0x1b1a19, 0.5, 0.7, { grime: 0.5 }),
    chrome: flat(0xd8dadc, 0.12, 1, { grime: 0.2 }),
    gold: flat(0xd6a64a, 0.24, 1, { grime: 0.2 }),
    copper: flat(0x8a5636, 0.42, 0.9, { grime: 0.6 }),
    rubber: flat(0x0c0c0c, 0.75, 0),
    plasticBlack: flat(0x121214, 0.4, 0),
    plasticWhite: flat(0xc9c9c2, 0.45, 0),
    plasticRed: flat(0x9c1d14, 0.38, 0),
    plasticYellow: flat(0xc9920c, 0.4, 0),
    plasticBlue: flat(0x1b4d9a, 0.38, 0),
    plasticGreen: flat(0x1d6a3a, 0.4, 0),
    bagBlack: flat(0x0b0b0d, 0.16, 0.1, { wet: 0.4, grime: 0.15, ao: 0.4 }),
    bagWhite: flat(0x6f767a, 0.17, 0, { wet: 0.4, grime: 0.4, ao: 0.4 }),
    cardboard: flat(0x6e4f30, 0.88, 0, { grime: 0.9 }),
    leaf: flat(0x2d5220, 0.42, 0, { wet: 1, grime: 0, ao: 0, wrap: 0.5 }, { side: THREE.DoubleSide }),
    bamboo: flat(0x6b8a3a, 0.32, 0, { wet: 0.8, grime: 0.15 }),
    soil: flat(0x1c130b, 0.95, 0),
    cloth: tex('fabric', 0.5, { color: 0x1a2342 }, { wet: 0.2, grime: 0.3, ao: 0, wrap: 0.4 }),
    clothRed: tex('fabric', 0.5, { color: 0x7a0f18 }, { wet: 0.2, grime: 0.3, ao: 0, wrap: 0.4 }),
    clothVelvet: tex('fabric', 0.6, { color: 0x4a0620 }, { wet: 0, grime: 0.1, ao: 0.5, wrap: 0.5 }),
    clothWhite: tex('fabric', 0.4, { color: 0xe8e6e0 }, { wet: 0, grime: 0.05, ao: 0, wrap: 0.5 }),
    skin: flat(0xa8765a, 0.65, 0, { wet: 0, grime: 0, ao: 0, wrap: 0.35 }),
    hair: flat(0x0c0908, 0.5, 0, { wet: 0, grime: 0, ao: 0 }),
    ceramic: flat(0xd9d4c8, 0.18, 0, { wet: 0.3, grime: 0.1, ao: 0 }),
    tuna: flat(0x9c1f24, 0.22, 0, { wet: 0, grime: 0, ao: 0, wrap: 0.4 }),
    salmon: flat(0xe0703a, 0.22, 0, { wet: 0, grime: 0, ao: 0, wrap: 0.4 }),
    rice: flat(0xe8e2d0, 0.7, 0, { wet: 0, grime: 0, ao: 0, wrap: 0.4 }),
    salt: flat(0xf2f2ee, 0.85, 0, { wet: 0, grime: 0, ao: 0 }),
    glass: std({ color: 0x0a0e10, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.4 }, { wet: 0.2, grime: 0.1, ao: 0 }),
    bottleGreen: std({ color: 0x1c5a2a, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.5 }, { wet: 0.2, grime: 0.1, ao: 0 }),
    bottleBrown: std({ color: 0x4a2408, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.5 }, { wet: 0.2, grime: 0.1, ao: 0 }),
    glowWarm: glow(0xffb060, 3.2),
    glowSoft: glow(0xffc88a, 1.1),
    glowWhite: glow(0xdfeaff, 3.0),
    glowPink: glow(0xff2f8e, 4.0),
    glowCyan: glow(0x2fd8ff, 3.5),
    glowRed: glow(0xff2a14, 3.5),
    glowGreen: glow(0x38ff8a, 2.5),
    glowPurple: glow(0x9a3cff, 4.0),
    glowAmber: glow(0xffa012, 4.0),
  };

  // what each material feels like from a few centimetres away
  const kinds = {
    metal: ['alu', 'steel', 'iron', 'copper', 'paintWhite', 'paintCream', 'paintGray', 'paintDark', 'paintRed', 'paintBlue', 'paintGreen', 'paintYellow', 'shutter', 'shutterGreen', 'shutterBrown'],
    plastic: ['plasticBlack', 'plasticWhite', 'plasticRed', 'plasticYellow', 'plasticBlue', 'plasticGreen'],
    rubber: ['rubber', 'soil'],
    paper: ['cardboard'],
    cloth: ['cloth', 'clothRed', 'clothVelvet', 'clothWhite'],
    skin: ['skin'],
    gloss: ['chrome', 'gold', 'glass', 'bottleGreen', 'bottleBrown', 'ceramic', 'bagBlack', 'bagWhite', 'leaf', 'bamboo'],
    none: ['hair', 'tuna', 'salmon', 'rice', 'salt'],
  };
  for (const [kind, names] of Object.entries(kinds)) for (const n of names) M[n].userData.detail.splice(0, 4, ...DETAIL[kind]);
  return M;
}
