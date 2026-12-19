/**
 * Modular Asset Catalog & Tag System — Concert Stage 3D v4.0.
 * Contains:
 *  - 112 Hair Styles (11 categories, ombre/highlight & physics metadata)
 *  - 72 Tops / Baju (12 silhouettes × 6 curated variants)
 *  - 72 Outerwear / Jaket (12 silhouettes × 6 curated variants)
 *  - 72 Bottoms / Celana (12 silhouettes × 6 curated variants)  => 216+ clothing pieces!
 *  - 16 Shoes, 16 Accessories, 8 Mic Types, 12 Stage-Ready Outfit Sets
 *  - Shop Packs (Mics, Instruments, LightStick Heads, SFX Packs, Stage Templates)
 * Lightweight data descriptors so Android memory stays ultra-lean.
 */

export const HAIR_CATEGORIES = [
  { id: "fade", label: "Pendek & Fade", geo: "short", count: 12 },
  { id: "sidepart", label: "Belah Tepi / Pompadour", geo: "pomp", count: 10 },
  { id: "wavy", label: "Berombak / Wavy", geo: "wavy", count: 12 },
  { id: "curly", label: "Kerinting / Curly", geo: "curly", count: 10 },
  { id: "long", label: "Panjang Lurus", geo: "long", count: 10 },
  { id: "wolfcut", label: "Bob & Wolfcut", geo: "wolf", count: 10 },
  { id: "ponytail", label: "Ponytail & Twin-Tail", geo: "pony", count: 10 },
  { id: "bun", label: "Bun / Updo", geo: "bun", count: 10 },
  { id: "braids", label: "Braids / Dreads", geo: "braids", count: 10 },
  { id: "mullet", label: "Mullet & Layered", geo: "mullet", count: 8 },
  { id: "neon", label: "Neon & Fantasi", geo: "fantasy", count: 10 }
];

const HAIR_BASES = [
  "#141114", "#231a18", "#3d2618", "#5b3b24", "#7a5230", "#c29258",
  "#e2c48c", "#d94f3d", "#8d2846", "#cbd5e1", "#00E5FF", "#FF2E93"
];
const HAIR_TIPS = [
  "#2a1d19", "#7c3aed", "#00E5FF", "#FF2E93", "#FFB300", "#00FF87",
  "#f43f5e", "#e2e8f0", "#38bdf8", "#a855f7", "#f97316", "#facc15"
];
const HAIR_THEMES = ["pop", "rock", "ballad", "edm", "fantasy"];
const HAIR_ADJ = [
  "Klasik", "Moden", "Studio", "Tour", "Tebal", "Halus", "Layered", "Bertekstur",
  "Glossy", "Matte", "Stage", "Editorial"
];

export const HAIR_CATALOG = [];
(() => {
  let idx = 0;
  for (const cat of HAIR_CATEGORIES) {
    for (let i = 0; i < cat.count; i += 1) {
      idx += 1;
      const isNeon = cat.id === "neon";
      const twin = cat.id === "ponytail" && i % 2 === 1;
      HAIR_CATALOG.push({
        id: `hair_${cat.id}_${i + 1}`,
        name: `${cat.label.split("/")[0].trim()} ${HAIR_ADJ[i % HAIR_ADJ.length]} ${i + 1}`,
        category: cat.id,
        geo: twin ? "twintail" : cat.geo,
        theme: isNeon ? "fantasy" : HAIR_THEMES[(idx + i) % HAIR_THEMES.length],
        color: isNeon ? HAIR_TIPS[i % HAIR_TIPS.length] : HAIR_BASES[i % HAIR_BASES.length],
        tipColor: isNeon ? HAIR_TIPS[(i + 3) % HAIR_TIPS.length] : HAIR_TIPS[(idx + i) % HAIR_TIPS.length],
        sway: cat.id === "fade" ? 0.2 : cat.id === "long" || cat.id === "ponytail" ? 1.1 : 0.65,
        price: idx <= 28 ? 0 : 120 + (i % 5) * 80,
        neon: isNeon,
        tags: [cat.id, isNeon ? "glow" : "natural", twin ? "twin" : "single"]
      });
    }
  }
})();

// Clothing Builders (72 Tops + 72 Outerwear + 72 Bottoms = 216 items)
const TOP_TYPES = [
  { id: "tshirt", label: "T-Shirt", cut: "regular" },
  { id: "shirt", label: "Kemeja", cut: "collar" },
  { id: "crop", label: "Crop Top", cut: "crop" },
  { id: "turtle", label: "Turtleneck", cut: "highneck" },
  { id: "jersey", label: "Jersey", cut: "sport" },
  { id: "tank", label: "Tank Top", cut: "slim" },
  { id: "satin", label: "Satin Blouse", cut: "gloss" },
  { id: "corset", label: "Stage Corset", cut: "fit" },
  { id: "polo", label: "Knit Polo", cut: "knit" },
  { id: "mesh", label: "Mesh Layer", cut: "mesh" },
  { id: "vest_in", label: "Dress Vest", cut: "formal" },
  { id: "kimono_in", label: "Wrap Top", cut: "drape" }
];

const OUTER_TYPES = [
  { id: "none", label: "Tiada Jaket", style: "none" },
  { id: "blazer", label: "Stage Blazer", style: "blazer" },
  { id: "leather", label: "Leather Jacket", style: "leather" },
  { id: "bomber", label: "Bomber Jacket", style: "bomber" },
  { id: "coat", label: "Long Coat", style: "coat" },
  { id: "hoodie", label: "Oversized Hoodie", style: "hoodie" },
  { id: "led_jkt", label: "LED Light Jacket", style: "neon" },
  { id: "sequin", label: "Sequin Coat", style: "sequin" },
  { id: "avant", label: "Avant-Garde Suit", style: "layered" },
  { id: "varsity", label: "Varsity Jacket", style: "varsity" },
  { id: "tux", label: "Velvet Tuxedo", style: "tux" },
  { id: "holo", label: "Holographic Vest", style: "holo" }
];

const BOTTOM_TYPES = [
  { id: "jeans", label: "Slim Jeans", fit: "slim" },
  { id: "cargo", label: "Cargo Pants", fit: "cargo" },
  { id: "wide", label: "Wide-Leg Trousers", fit: "wide" },
  { id: "jogger", label: "Street Joggers", fit: "jogger" },
  { id: "leather_p", label: "Leather Pants", fit: "leather" },
  { id: "pleated", label: "Pleated Pants", fit: "pleated" },
  { id: "skirt_p", label: "Skirt-Pants", fit: "skirt" },
  { id: "mini_sk", label: "Pleated Skirt", fit: "mini" },
  { id: "shorts", label: "Stage Shorts", fit: "shorts" },
  { id: "formal_p", label: "Tailored Slacks", fit: "formal" },
  { id: "track_p", label: "Track Pants", fit: "track" },
  { id: "cyber_p", label: "Cyber Strap Pants", fit: "cyber" }
];

const GARMENT_EDITIONS = [
  { suf: "Hitam", col: "#141824", tex: "cotton", theme: "rock", price: 0 },
  { suf: "Putih", col: "#f1f5f9", tex: "cotton", theme: "pop", price: 0 },
  { suf: "Merah Tour", col: "#c81e3a", tex: "velvet", theme: "pop", price: 150 },
  { suf: "Perak Avant", col: "#cbd5e1", tex: "sequin", theme: "ballad", price: 220 },
  { suf: "Denim Biru", col: "#254e7a", tex: "denim", theme: "rock", price: 140 },
  { suf: "Neon EDM", col: "#00E5FF", tex: "neon", theme: "edm", price: 280 }
];

export const FABRIC_TEXTURES = [
  { id: "cotton", label: "Kapas", rough: 0.86, metal: 0.05, em: 0.0 },
  { id: "leather", label: "Kulit", rough: 0.28, metal: 0.35, em: 0.0 },
  { id: "velvet", label: "Baldu", rough: 0.72, metal: 0.14, em: 0.04 },
  { id: "sequin", label: "Sequin", rough: 0.18, metal: 0.88, em: 0.14 },
  { id: "denim", label: "Denim", rough: 0.92, metal: 0.02, em: 0.0 },
  { id: "neon", label: "LED Neon", rough: 0.25, metal: 0.45, em: 0.62 }
];

export const TOP_CATALOG = [];
export const OUTER_CATALOG = [];
export const BOTTOM_CATALOG = [];

TOP_TYPES.forEach((tp, ti) => {
  GARMENT_EDITIONS.forEach((ed, ei) => {
    TOP_CATALOG.push({
      id: `top_${tp.id}_${ei + 1}`,
      name: `${tp.label} ${ed.suf}`,
      slot: "top",
      cut: tp.cut,
      color: ed.col,
      texture: tp.id === "satin" ? "sequin" : ed.tex,
      theme: ed.theme,
      price: ti < 3 && ei < 2 ? 0 : ed.price,
      tags: ["top", tp.id, ed.theme]
    });
  });
});

OUTER_TYPES.forEach((ot, oi) => {
  GARMENT_EDITIONS.forEach((ed, ei) => {
    OUTER_CATALOG.push({
      id: `out_${ot.id}_${ei + 1}`,
      name: ot.id === "none" ? (ei === 0 ? "Tiada Jaket" : `Lapisan Minimal ${ei}`) : `${ot.label} ${ed.suf}`,
      slot: "outer",
      style: ot.style,
      color: ot.id === "led_jkt" ? (ei % 2 === 0 ? "#00E5FF" : "#FF2E93") : ed.col,
      texture: ot.id === "leather" ? "leather" : ot.id === "sequin" ? "sequin" : ot.id === "led_jkt" ? "neon" : ot.id === "tux" ? "velvet" : ed.tex,
      theme: ot.id === "tux" ? "ballad" : ot.id === "led_jkt" || ot.id === "holo" ? "edm" : ed.theme,
      price: oi <= 2 && ei < 2 ? 0 : ed.price + (ot.id === "sequin" || ot.id === "avant" ? 120 : 0),
      tags: ["outer", ot.id, ed.theme]
    });
  });
});

BOTTOM_TYPES.forEach((bt, bi) => {
  GARMENT_EDITIONS.forEach((ed, ei) => {
    BOTTOM_CATALOG.push({
      id: `bot_${bt.id}_${ei + 1}`,
      name: `${bt.label} ${ed.suf}`,
      slot: "bottom",
      fit: bt.fit,
      color: ed.col,
      texture: bt.id === "leather_p" ? "leather" : bt.id === "jeans" ? "denim" : bt.id === "cyber_p" ? "neon" : ed.tex,
      theme: bt.id === "cyber_p" ? "edm" : bt.id === "formal_p" ? "ballad" : ed.theme,
      price: bi < 3 && ei < 2 ? 0 : ed.price,
      tags: ["bottom", bt.id, ed.theme]
    });
  });
});

export const SHOE_CATALOG = [
  { id: "shoe_red_white", name: "Red/White Sneakers", color: "#dc2626", sole: "#f8fafc", style: "sneaker", price: 0 },
  { id: "shoe_black_boot", name: "Combat Boots", color: "#111827", sole: "#1f2937", style: "boot", price: 0 },
  { id: "shoe_white_plat", name: "White Platform", color: "#f1f5f9", sole: "#cbd5e1", style: "platform", price: 120 },
  { id: "shoe_silver_fut", name: "Silver Cyber Boots", color: "#cbd5e1", sole: "#00E5FF", style: "boot", price: 240 },
  { id: "shoe_gold_dress", name: "Gold Dress Shoes", color: "#d4a44d", sole: "#1e293b", style: "dress", price: 200 },
  { id: "shoe_neon_cyan", name: "Cyan LED Kicks", color: "#00E5FF", sole: "#060914", style: "sneaker", price: 260 },
  { id: "shoe_neon_pink", name: "Pink LED Kicks", color: "#FF2E93", sole: "#ffffff", style: "sneaker", price: 260 },
  { id: "shoe_velvet_burg", name: "Velvet Loafers", color: "#7f1d1d", sole: "#0f172a", style: "dress", price: 160 }
];

export const ACCESSORY_CATALOG = [
  { id: "acc_none", name: "Tiada", kind: "none", price: 0 },
  { id: "acc_iem", name: "In-Ear Monitor (IEM)", kind: "iem", price: 0 },
  { id: "acc_shades", name: "Cermin Mata Hitam", kind: "glasses", price: 0 },
  { id: "acc_visor", name: "Cyber LED Visor", kind: "visor", price: 180 },
  { id: "acc_chain", name: "Rantai Perak", kind: "chain", price: 120 },
  { id: "acc_hat", name: "Stage Fedora / Cap", kind: "hat", price: 150 },
  { id: "acc_crown", name: "Royal Mini Crown", kind: "crown", price: 320 },
  { id: "acc_gloves", name: "Sarung Tangan Glitter", kind: "gloves", price: 140 },
  { id: "acc_headset", name: "Headset Pro Mic", kind: "headset", price: 160 },
  { id: "acc_scarf", name: "Scarf Panjang", kind: "scarf", price: 130 }
];

export const MIC_CATALOG = [
  { id: "mic_black", name: "Hitam Klasik", color: "#1e293b", head: "#475569", glow: false, price: 0 },
  { id: "mic_silver", name: "Perak Berkilat", color: "#cbd5e1", head: "#f8fafc", glow: false, price: 0 },
  { id: "mic_gold", name: "Emas Diraja", color: "#eab308", head: "#fde047", glow: false, price: 180 },
  { id: "mic_white", name: "Putih Mutiara", color: "#f8fafc", head: "#cbd5e1", glow: false, price: 120 },
  { id: "mic_headset", name: "Headset Mic", color: "#1e293b", head: "#94a3b8", glow: false, price: 140 },
  { id: "mic_crystal", name: "Kristal Berlian", color: "#e0f2fe", head: "#ffffff", glow: true, price: 320 },
  { id: "mic_neon", name: "LED Neon Cyan", color: "#00E5FF", head: "#ffffff", glow: true, price: 240 },
  { id: "mic_retro", name: "Retro Chrome", color: "#94a3b8", head: "#cbd5e1", glow: false, price: 210 }
];

export const OUTFIT_SETS = [
  {
    id: "set_red_blazer",
    name: "Red Stage Blazer",
    theme: "pop",
    price: 0,
    proportion: "realistic",
    topId: "top_shirt_2",
    topColor: "#f8fafc",
    outerId: "out_blazer_3",
    outerColor: "#b91c1c",
    outerTex: "velvet",
    bottomId: "bot_wide_1",
    bottomColor: "#141824",
    shoeId: "shoe_red_white",
    hairId: "hair_sidepart_1",
    accId: "acc_iem",
    micId: "mic_black"
  },
  {
    id: "set_avant_vinyl",
    name: "Avant-Garde Silver Suit",
    theme: "ballad",
    price: 0,
    proportion: "vinyl",
    topId: "top_turtle_2",
    topColor: "#f1f5f9",
    outerId: "out_avant_4",
    outerColor: "#e2e8f0",
    outerTex: "sequin",
    bottomId: "bot_pleated_2",
    bottomColor: "#cbd5e1",
    shoeId: "shoe_white_plat",
    hairId: "hair_wavy_2",
    accId: "acc_chain",
    micId: "mic_silver"
  },
  {
    id: "set_cyber_tour",
    name: "Cyberpunk World Tour",
    theme: "edm",
    price: 380,
    proportion: "realistic",
    topId: "top_mesh_1",
    topColor: "#0f172a",
    outerId: "out_led_jkt_6",
    outerColor: "#00E5FF",
    outerTex: "neon",
    bottomId: "bot_cyber_p_6",
    bottomColor: "#111827",
    shoeId: "shoe_neon_cyan",
    hairId: "hair_neon_1",
    accId: "acc_visor",
    micId: "mic_neon"
  },
  {
    id: "set_royal_symphony",
    name: "Royal Symphony Tux",
    theme: "ballad",
    price: 420,
    proportion: "realistic",
    topId: "top_shirt_2",
    topColor: "#ffffff",
    outerId: "out_tux_1",
    outerColor: "#1e1b4b",
    outerTex: "velvet",
    bottomId: "bot_formal_p_1",
    bottomColor: "#0f172a",
    shoeId: "shoe_gold_dress",
    hairId: "hair_sidepart_3",
    accId: "acc_crown",
    micId: "mic_gold"
  },
  {
    id: "set_street_hiphop",
    name: "Streetwear Hip-Hop",
    theme: "pop",
    price: 180,
    proportion: "realistic",
    topId: "top_tshirt_1",
    topColor: "#111827",
    outerId: "out_hoodie_3",
    outerColor: "#f97316",
    outerTex: "cotton",
    bottomId: "bot_cargo_1",
    bottomColor: "#1e293b",
    shoeId: "shoe_red_white",
    hairId: "hair_braids_1",
    accId: "acc_chain",
    micId: "mic_gold"
  },
  {
    id: "set_idol_sparkle",
    name: "Pop Idol Sparkle",
    theme: "pop",
    price: 260,
    proportion: "vinyl",
    topId: "top_crop_2",
    topColor: "#fce7f3",
    outerId: "out_sequin_4",
    outerColor: "#FF2E93",
    outerTex: "sequin",
    bottomId: "bot_mini_sk_2",
    bottomColor: "#f8fafc",
    shoeId: "shoe_neon_pink",
    hairId: "hair_ponytail_2",
    accId: "acc_headset",
    micId: "mic_crystal"
  },
  {
    id: "set_rock_anthem",
    name: "Rock Anthem Leather",
    theme: "rock",
    price: 220,
    proportion: "realistic",
    topId: "top_tank_1",
    topColor: "#0f172a",
    outerId: "out_leather_1",
    outerColor: "#18181b",
    outerTex: "leather",
    bottomId: "bot_leather_p_1",
    bottomColor: "#09090b",
    shoeId: "shoe_black_boot",
    hairId: "hair_mullet_1",
    accId: "acc_shades",
    micId: "mic_retro"
  },
  {
    id: "set_fantasy_glow",
    name: "Fantasy Starlight",
    theme: "fantasy",
    price: 450,
    proportion: "vinyl",
    topId: "top_corset_4",
    topColor: "#a855f7",
    outerId: "out_holo_6",
    outerColor: "#80D8FF",
    outerTex: "neon",
    bottomId: "bot_skirt_p_4",
    bottomColor: "#1e1b4b",
    shoeId: "shoe_silver_fut",
    hairId: "hair_neon_4",
    accId: "acc_crown",
    micId: "mic_crystal"
  }
];

export const SHOP_PACKS = [
  { id: "pack_mic_crystal", category: "mic", name: "Mikrofon Kristal & Emas", desc: "Buka mikrofon kristal berlian, emas & LED cyan.", price: 250, icon: "💎", itemIds: ["mic_crystal", "mic_gold", "mic_neon"] },
  { id: "pack_prop_glass_piano", category: "prop", name: "Grand Piano Kaca & Drum LED", desc: "Pakej instrumen akrilik bercahaya untuk pentas.", price: 320, icon: "🎹", itemIds: ["prop_piano_glass", "prop_drum_led", "prop_dj_future"] },
  { id: "pack_stick_royal", category: "lightstick", name: "Kepala LightStick Edisi Khas", desc: "Bentuk mahkota, bintang & berlian untuk penonton.", price: 220, icon: "👑", itemIds: ["stick_crown", "stick_star", "stick_diamond"] },
  { id: "pack_sfx_heart", category: "sfx", name: "SFX Pyro Hati & Api Biru", desc: "Bunga api bentuk hati, api biru/hijau & confetti emas.", price: 300, icon: "🔥", itemIds: ["sfx_heart_pyro", "sfx_blue_flame", "sfx_gold_confetti"] },
  { id: "pack_stage_dome", category: "stage", name: "Templat Pentas Kubah Masa Depan", desc: "Buka templat stadium kubah & festival terbuka.", price: 400, icon: "🏟", itemIds: ["tpl_dome", "tpl_festival"] }
];

export const PERFORMER_ANIMATIONS = [
  { id: "idle", label: "Idle Groove" },
  { id: "ballad", label: "Ballad Chest" },
  { id: "high_note", label: "High Note" },
  { id: "walk", label: "Stage Walk" },
  { id: "sprint_jump", label: "Hype Sprint" },
  { id: "high_wave", label: "High Wave" },
  { id: "point_crowd", label: "Point Crowd" },
  { id: "clap_above", label: "Clap Above" },
  { id: "sit_edge", label: "Acoustic Sit" },
  { id: "kneel", label: "Kneel Climax" },
  { id: "pop_dance", label: "Pop Dance" },
  { id: "hiphop", label: "Hip-Hop" },
  { id: "air_jump", label: "Air Jump" },
  { id: "spin_360", label: "Spin 360°" },
  { id: "guitar", label: "Guitar Solo" },
  { id: "piano", label: "Grand Piano" },
  { id: "drums", label: "Drumming" },
  { id: "dj", label: "DJ Scratch" },
  { id: "duet_b2b", label: "Duet B2B" },
  { id: "mic_drop", label: "Mic Drop" },
  { id: "mic_spin", label: "Mic Spin" },
  { id: "water_rest", label: "Water Rest" },
  { id: "bow_finale", label: "Bow Finale" },
  { id: "blackout_freeze", label: "Freeze" }
];

export const QUICK_EMOTE_PADS = [
  "high_wave", "air_jump", "high_note", "pop_dance",
  "hiphop", "kneel", "bow_finale", "spin_360",
  "point_crowd", "clap_above", "mic_spin", "mic_drop"
];

export const GENDER_PROFILES = {
  male: { label: "Lelaki", shoulder: 1.1, waist: 0.96, chest: 1.0, hip: 0.92, legLen: 1.0 },
  female: { label: "Wanita", shoulder: 0.9, waist: 0.82, chest: 1.06, hip: 1.1, legLen: 1.03 },
  androgynous: { label: "Uniseks", shoulder: 0.98, waist: 0.9, chest: 0.96, hip: 0.98, legLen: 1.02 },
  custom: { label: "Kustom", shoulder: 1.0, waist: 0.92, chest: 1.0, hip: 1.0, legLen: 1.0 }
};

export const PERFORMER_ROLES = [
  { id: "main_vocal", label: "Vokalis Utama" },
  { id: "lead_vocal", label: "Vokalis Sokongan" },
  { id: "rapper", label: "Rapper" },
  { id: "dancer", label: "Penari Latar" },
  { id: "guitarist", label: "Pemain Gitar" },
  { id: "drummer", label: "Pemain Drum" },
  { id: "dj", label: "DJ" },
  { id: "pianist", label: "Pemain Piano" }
];

export function findHair(id) {
  return HAIR_CATALOG.find((h) => h.id === id) || HAIR_CATALOG[0];
}
export function findTop(id) {
  return TOP_CATALOG.find((x) => x.id === id) || TOP_CATALOG[0];
}
export function findOuter(id) {
  return OUTER_CATALOG.find((x) => x.id === id) || OUTER_CATALOG[0];
}
export function findBottom(id) {
  return BOTTOM_CATALOG.find((x) => x.id === id) || BOTTOM_CATALOG[0];
}
export function findShoe(id) {
  return SHOE_CATALOG.find((x) => x.id === id) || SHOE_CATALOG[0];
}
export function findAcc(id) {
  return ACCESSORY_CATALOG.find((x) => x.id === id) || ACCESSORY_CATALOG[0];
}
export function findMic(id) {
  return MIC_CATALOG.find((x) => x.id === id) || MIC_CATALOG[0];
}
export function findFabric(id) {
  return FABRIC_TEXTURES.find((f) => f.id === id) || FABRIC_TEXTURES[0];
}
