/**
 * Backstage 2D Studio Overlay — Concert Stage 3D v4.0.
 * Contains 5 interactive suites:
 *  1. Wardrobe / Persalinan 2D (Hollywood mirror live 3D rotating preview, 112 hair, 216 clothes,
 *     fabric textures, ombre hair, heterochromia eyes, 4 quick-change slots, group outfit sync)
 *  2. Concert Shop (Stage Coins/Fame Stars free currency, Sandbox Unlock All, Daily Crate,
 *     Wishlist, 30s Try-On Preview, Costume/Mic/Prop/LightStick/SFX/Stage packs)
 *  3. Training Studio (Dance Practice Room, Rhythm Pitch Trainer mini-game, BPM Metronome,
 *     Vocal/Dance/Charisma/Stamina stats, Formation Drill, Entrance Timing Drill, Replay)
 *  4. Uji Stage / Soundcheck (Pre-show Checklist, Sub/Mid/High speaker spatial test, Lift 0→100→0%
 *     stress test, Pyro red danger zones, LED flash test, Camera/PIP calibration, S/A/B/C rating,
 *     2D Setlist & Cue Sheet Viewer, Launch Live Concert button)
 *  5. Kumpulan / Roster (Solo, Duet, Group 3–12 members, Roles, Formations, Scale)
 */
import {
  HAIR_CATALOG,
  HAIR_CATEGORIES,
  TOP_CATALOG,
  OUTER_CATALOG,
  BOTTOM_CATALOG,
  SHOE_CATALOG,
  ACCESSORY_CATALOG,
  MIC_CATALOG,
  OUTFIT_SETS,
  SHOP_PACKS,
  FABRIC_TEXTURES,
  GENDER_PROFILES,
  PERFORMER_ROLES
} from "./catalog.js";
import { createDefaultArtist } from "./state.js";
import { PreviewStage3D } from "./performer-system.js";
import { formatTimecode } from "./timeline.js";

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export class BackstageStudio {
  constructor(app) {
    this.app = app;
    this.modal = document.getElementById("backstageModal");
    this.content = document.getElementById("bsContent");
    this.previewCanvas = document.getElementById("bsPreviewCanvas");
    this.preview3d = null;
    this.subTab = "wardrobe"; // wardrobe | shop | training | soundcheck | roster
    this.wardrobeCat = "sets"; // sets | hair | top | outer | bottom | shoe | acc | mic | face
    this.hairFilter = "all";
    this.themeFilter = "all";
    this.searchQ = "";
    this.metroTimer = null;
    this.metroBeat = 0;
    this.rhythmActive = false;
    this.rhythmScore = 0;
    this.rhythmHits = 0;
    this.tryOnTimer = null;
    this._bindStatic();
  }

  _bindStatic() {
    document.getElementById("bsCloseBtn")?.addEventListener("click", () => this.close());
    document.getElementById("bsLaunchBtn")?.addEventListener("click", () => {
      this.close();
      this.app.setMode("show");
      this.app.startPlayback();
      this.app.toast("Konsert Langsung Dilancarkan! 🚀");
    });
    document.querySelectorAll("#bsTabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.subTab = btn.dataset.bstab;
        this.render();
      });
    });
    document.querySelectorAll("#bsLightTestBar [data-ltest]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#bsLightTestBar [data-ltest]").forEach((b) => b.classList.toggle("active", b === btn));
        this.preview3d?.setLightTest(btn.dataset.ltest);
      });
    });
  }

  open(tab = "wardrobe") {
    this.subTab = tab;
    this.modal?.classList.remove("hidden");
    if (!this.preview3d && this.previewCanvas) {
      try {
        this.preview3d = new PreviewStage3D(this.previewCanvas);
      } catch (err) {
        console.warn("Preview3D fallback:", err);
      }
    }
    this.preview3d?.setPaused(false);
    this.render();
  }

  close() {
    this.stopMetronome();
    this.rhythmActive = false;
    this.preview3d?.setPaused(true);
    this.modal?.classList.add("hidden");
    this.app.engine.performerSystem.rebuild(this.app.state, true);
  }

  getActiveArtist() {
    const p = this.app.state.performers;
    return p.artists.find((a) => a.id === p.selectedArtistId) || p.artists[0];
  }

  isUnlocked(itemId, price = 0) {
    const eco = this.app.state.economy;
    return price <= 0 || Boolean(eco.sandboxUnlockAll) || eco.unlockedItems.includes(itemId);
  }

  unlockItem(itemId, price, name) {
    const eco = this.app.state.economy;
    if (this.isUnlocked(itemId, price)) return true;
    if (eco.coins >= price) {
      eco.coins -= price;
      eco.unlockedItems.push(itemId);
      this.app.toast(`Dibuka: ${name} (−${price} syiling)`);
      this._syncCurrency();
      return true;
    }
    this.app.toast(`Syiling tidak cukup! Cuba mod Training atau Sandbox Unlock All.`);
    return false;
  }

  _syncCurrency() {
    const eco = this.app.state.economy;
    const cEl = document.getElementById("bsCoinsVal");
    const sEl = document.getElementById("bsStarsVal");
    if (cEl) cEl.textContent = `🪙 ${eco.coins}`;
    if (sEl) sEl.textContent = `⭐ ${eco.stars}`;
  }

  _syncPreview() {
    if (!this.preview3d) return;
    const artist = this.getActiveArtist();
    this.preview3d.setArtist(artist, this.app.state.performers, this.subTab === "training" && this.app.state.training.practiceRoom);
  }

  render() {
    document.querySelectorAll("#bsTabs .tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.bstab === this.subTab));
    this._syncCurrency();
    this._syncPreview();
    if (!this.content) return;
    if (this.subTab === "wardrobe") this._renderWardrobe();
    else if (this.subTab === "shop") this._renderShop();
    else if (this.subTab === "training") this._renderTraining();
    else if (this.subTab === "soundcheck") this._renderSoundcheck();
    else this._renderRoster();
  }

  /* -------------------- 1. WARDROBE / PERSALINAN 2D -------------------- */
  _renderWardrobe() {
    const artist = this.getActiveArtist();
    const p = this.app.state.performers;
    const cats = [
      { id: "sets", label: "Set" },
      { id: "hair", label: `Rambut (${HAIR_CATALOG.length})` },
      { id: "top", label: `Baju (${TOP_CATALOG.length})` },
      { id: "outer", label: `Jaket (${OUTER_CATALOG.length})` },
      { id: "bottom", label: `Celana (${BOTTOM_CATALOG.length})` },
      { id: "shoe", label: "Kasut" },
      { id: "acc", label: "Aksesori" },
      { id: "mic", label: "Mic" },
      { id: "face", label: "Muka/Badan" }
    ];

    let bodyHtml = "";
    if (this.wardrobeCat === "face") {
      bodyHtml = `
        <div class="panel-card">
          <div class="panel-title"><span>PROFIL BADAN &amp; PROPORSI</span></div>
          <div class="btn-grid">
            <button class="chip ${artist.proportion === "realistic" ? "active" : ""}" data-prop="realistic" type="button">Realistic Singer</button>
            <button class="chip ${artist.proportion === "vinyl" ? "active" : ""}" data-prop="vinyl" type="button">Vinyl Chibi Eyes</button>
          </div>
          <div class="btn-grid-4">
            ${Object.entries(GENDER_PROFILES).map(([k, v]) => `<button class="chip ${artist.gender === k ? "active" : ""}" data-gender="${k}" type="button">${v.label}</button>`).join("")}
          </div>
          <div class="control-row"><label><span>Tinggi / Skala</span><span class="val">${(artist.scale || 1).toFixed(2)}x</span></label><input id="bsScale" type="range" min="0.7" max="1.45" step="0.05" value="${artist.scale || 1}" /></div>
          <div class="control-row"><label><span>Gloss / Metallic Kain</span><span class="val">${(artist.gloss || 0.5).toFixed(2)}</span></label><input id="bsGloss" type="range" min="0" max="1" step="0.05" value="${artist.gloss || 0.5}" /></div>
        </div>
        <div class="panel-card">
          <div class="panel-title"><span>CERMIN SOLEKAN &amp; MATA</span></div>
          <div class="inline-row">
            <span class="mini-lbl">Kulit</span><input id="bsSkinCol" type="color" value="${artist.skinColor || "#e6b89c"}" />
            <span class="mini-lbl">Mata L</span><input id="bsEyeL" type="color" value="${artist.eyeColorL || "#38bdf8"}" />
            <span class="mini-lbl">Mata R</span><input id="bsEyeR" type="color" value="${artist.eyeColorR || "#a16207"}" />
          </div>
          <label class="toggle-line"><span>Heterochromia (Warna Berbeza)</span><input id="bsHet" type="checkbox" ${artist.heterochromia ? "checked" : ""} /></label>
          <label class="toggle-line"><span>Solekan / Blush Pentas</span><input id="bsMakeup" type="checkbox" ${artist.makeup ? "checked" : ""} /></label>
          <label class="toggle-line"><span>Jeragat Halus (Freckles)</span><input id="bsFreck" type="checkbox" ${artist.freckles ? "checked" : ""} /></label>
        </div>
        <div class="panel-card">
          <div class="panel-title"><span>WARNA RAMBUT &amp; OMBRE</span></div>
          <div class="inline-row">
            <span class="mini-lbl">Pangkal</span><input id="bsHairCol" type="color" value="${artist.hairColor || "#231a18"}" />
            <span class="mini-lbl">Hujung</span><input id="bsHairTip" type="color" value="${artist.hairTipColor || "#00E5FF"}" />
          </div>
          <label class="toggle-line"><span>Aktifkan Highlight / Ombre 2 Tona</span><input id="bsOmbre" type="checkbox" ${artist.hairOmbre ? "checked" : ""} /></label>
        </div>
      `;
    } else if (this.wardrobeCat === "sets") {
      bodyHtml = `
        <div class="bs-grid">
          ${OUTFIT_SETS.filter((s) => this.themeFilter === "all" || s.theme === this.themeFilter).map((s) => {
            const ok = this.isUnlocked(s.id, s.price);
            return `<button class="bs-item ${ok ? "" : "locked"}" data-setid="${s.id}" type="button">
              <span class="bs-sw" style="background:linear-gradient(135deg,${s.outerColor},${s.topColor})"></span>
              <strong>${esc(s.name)}</strong>
              <small>${ok ? s.theme.toUpperCase() : `🪙 ${s.price}`}</small>
            </button>`;
          }).join("")}
        </div>`;
    } else if (this.wardrobeCat === "hair") {
      const list = HAIR_CATALOG.filter((h) => (this.hairFilter === "all" || h.category === this.hairFilter) && (!this.searchQ || h.name.toLowerCase().includes(this.searchQ)));
      bodyHtml = `
        <select id="bsHairCatSel">
          <option value="all">Semua Kategori (${HAIR_CATALOG.length})</option>
          ${HAIR_CATEGORIES.map((c) => `<option value="${c.id}" ${this.hairFilter === c.id ? "selected" : ""}>${c.label} (${c.count})</option>`).join("")}
        </select>
        <div class="bs-grid">
          ${list.map((h) => {
            const ok = this.isUnlocked(h.id, h.price);
            return `<button class="bs-item ${artist.hairId === h.id ? "active" : ""} ${ok ? "" : "locked"}" data-hairid="${h.id}" type="button">
              <span class="bs-sw" style="background:linear-gradient(135deg,${h.color},${h.tipColor})"></span>
              <strong>${esc(h.name)}</strong>
              <small>${ok ? (h.neon ? "NEON" : "PAKAI") : `🪙 ${h.price}`}</small>
            </button>`;
          }).join("")}
        </div>`;
    } else if (this.wardrobeCat === "top" || this.wardrobeCat === "outer" || this.wardrobeCat === "bottom") {
      const src = this.wardrobeCat === "top" ? TOP_CATALOG : this.wardrobeCat === "outer" ? OUTER_CATALOG : BOTTOM_CATALOG;
      const keyId = this.wardrobeCat === "top" ? "topId" : this.wardrobeCat === "outer" ? "outerId" : "bottomId";
      const keyCol = this.wardrobeCat === "top" ? "topColor" : this.wardrobeCat === "outer" ? "outerColor" : "bottomColor";
      const keyTex = this.wardrobeCat === "top" ? "topTex" : this.wardrobeCat === "outer" ? "outerTex" : "bottomTex";
      const list = src.filter((x) => (this.themeFilter === "all" || x.theme === this.themeFilter) && (!this.searchQ || x.name.toLowerCase().includes(this.searchQ)));
      bodyHtml = `
        <div class="inline-row">
          <span class="mini-lbl">Warna Bebas</span><input id="bsClothCol" type="color" value="${artist[keyCol] || "#1e293b"}" />
          <select id="bsFabricSel">
            ${FABRIC_TEXTURES.map((f) => `<option value="${f.id}" ${artist[keyTex] === f.id ? "selected" : ""}>${f.label}</option>`).join("")}
          </select>
        </div>
        <div class="bs-grid">
          ${list.map((it) => {
            const ok = this.isUnlocked(it.id, it.price);
            return `<button class="bs-item ${artist[keyId] === it.id ? "active" : ""} ${ok ? "" : "locked"}" data-clothid="${it.id}" data-slot="${this.wardrobeCat}" type="button">
              <span class="bs-sw" style="background:${it.color}"></span>
              <strong>${esc(it.name)}</strong>
              <small>${ok ? it.texture.toUpperCase() : `🪙 ${it.price}`}</small>
            </button>`;
          }).join("")}
        </div>`;
    } else if (this.wardrobeCat === "shoe") {
      bodyHtml = `<div class="bs-grid">${SHOE_CATALOG.map((sh) => `<button class="bs-item ${artist.shoeId === sh.id ? "active" : ""}" data-shoeid="${sh.id}" type="button"><span class="bs-sw" style="background:linear-gradient(135deg,${sh.color},${sh.sole})"></span><strong>${esc(sh.name)}</strong><small>${this.isUnlocked(sh.id, sh.price) ? sh.style : `🪙 ${sh.price}`}</small></button>`).join("")}</div>`;
    } else if (this.wardrobeCat === "acc") {
      bodyHtml = `<div class="bs-grid">${ACCESSORY_CATALOG.map((ac) => `<button class="bs-item ${artist.accId === ac.id ? "active" : ""}" data-accid="${ac.id}" type="button"><strong>${esc(ac.name)}</strong><small>${this.isUnlocked(ac.id, ac.price) ? "PAKAI" : `🪙 ${ac.price}`}</small></button>`).join("")}</div>`;
    } else if (this.wardrobeCat === "mic") {
      bodyHtml = `<div class="bs-grid">${MIC_CATALOG.map((mc) => `<button class="bs-item ${artist.micId === mc.id ? "active" : ""}" data-micid="${mc.id}" type="button"><span class="bs-sw" style="background:${mc.color}"></span><strong>${esc(mc.name)}</strong><small>${this.isUnlocked(mc.id, mc.price) ? "PILIH" : `🪙 ${mc.price}`}</small></button>`).join("")}</div>`;
    }

    this.content.innerHTML = `
      <div class="btn-grid-4">
        ${[0, 1, 2, 3].map((i) => `<button class="chip" data-qc="${i}" type="button">${artist.quickOutfits?.[i] ? `Pakai #${i + 1}` : `Simpan #${i + 1}`}</button>`).join("")}
      </div>
      <div class="btn-grid-3">
        <button class="chip" id="bsRandomBtn" type="button">🎲 Rawak</button>
        <button class="chip" id="bsSyncGrpBtn" type="button">Selaras Kumpulan</button>
        <button class="chip" id="bsSaveWardBtn" type="button">Simpan Preset</button>
      </div>
      <div class="chip-row">
        ${cats.map((c) => `<button class="chip ${this.wardrobeCat === c.id ? "active" : ""}" data-wcat="${c.id}" type="button">${c.label}</button>`).join("")}
      </div>
      <div class="inline-row">
        <input id="bsSearchInp" type="text" placeholder="Cari gaya / tema..." value="${esc(this.searchQ)}" />
        <select id="bsThemeSel">
          ${["all", "pop", "rock", "ballad", "edm", "fantasy"].map((th) => `<option value="${th}" ${this.themeFilter === th ? "selected" : ""}>${th.toUpperCase()}</option>`).join("")}
        </select>
      </div>
      ${bodyHtml}
    `;

    // Bind quick actions
    this.content.querySelectorAll("[data-wcat]").forEach((b) => b.addEventListener("click", () => { this.wardrobeCat = b.dataset.wcat; this._renderWardrobe(); }));
    this.content.querySelector("#bsThemeSel")?.addEventListener("change", (e) => { this.themeFilter = e.target.value; this._renderWardrobe(); });
    this.content.querySelector("#bsSearchInp")?.addEventListener("input", (e) => { this.searchQ = e.target.value.toLowerCase(); this._renderWardrobe(); });
    this.content.querySelector("#bsHairCatSel")?.addEventListener("change", (e) => { this.hairFilter = e.target.value; this._renderWardrobe(); });

    this.content.querySelectorAll("[data-qc]").forEach((b) => b.addEventListener("click", () => {
      const i = Number(b.dataset.qc);
      if (!artist.quickOutfits) artist.quickOutfits = [null, null, null, null];
      if (!artist.quickOutfits[i]) {
        artist.quickOutfits[i] = { topId: artist.topId, topColor: artist.topColor, outerId: artist.outerId, outerColor: artist.outerColor, outerTex: artist.outerTex, bottomId: artist.bottomId, bottomColor: artist.bottomColor, shoeId: artist.shoeId, hairId: artist.hairId };
        this.app.toast(`Disimpan ke Quick-Change #${i + 1}!`);
      } else {
        Object.assign(artist, artist.quickOutfits[i]);
        this.app.engine.performerSystem.triggerQuickChangeFX(artist.id);
        this.app.toast(`Quick-Change #${i + 1} + Sparkle FX ✨`);
      }
      this.render();
    }));

    this.content.querySelector("#bsRandomBtn")?.addEventListener("click", () => {
      const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
      const h = pick(HAIR_CATALOG); const t = pick(TOP_CATALOG); const o = pick(OUTER_CATALOG); const bt = pick(BOTTOM_CATALOG);
      artist.hairId = h.id; artist.hairColor = h.color; artist.hairTipColor = h.tipColor;
      artist.topId = t.id; artist.topColor = t.color; artist.topTex = t.texture;
      artist.outerId = o.id; artist.outerColor = o.color; artist.outerTex = o.texture;
      artist.bottomId = bt.id; artist.bottomColor = bt.color; artist.bottomTex = bt.texture;
      this.app.engine.performerSystem.triggerQuickChangeFX(artist.id);
      this.render();
    });

    this.content.querySelector("#bsSyncGrpBtn")?.addEventListener("click", () => {
      p.artists.forEach((a) => { a.outerColor = artist.outerColor; a.topColor = artist.topColor; a.bottomColor = artist.bottomColor; a.outerTex = artist.outerTex; });
      this.app.toast("Tema pakaian diselaraskan ke semua ahli kumpulan!");
      this.render();
    });

    this.content.querySelector("#bsSaveWardBtn")?.addEventListener("click", () => {
      p.savedWardrobePresets.unshift({ name: `Style ${p.savedWardrobePresets.length + 1}`, outerColor: artist.outerColor, topId: artist.topId, outerId: artist.outerId, bottomId: artist.bottomId, hairId: artist.hairId });
      p.savedWardrobePresets = p.savedWardrobePresets.slice(0, 12);
      this.app.saveToLocalStorage(true);
      this.app.toast("Preset almari disimpan!");
    });

    // Item clicks
    this.content.querySelectorAll("[data-setid]").forEach((b) => b.addEventListener("click", () => {
      const s = OUTFIT_SETS.find((x) => x.id === b.dataset.setid);
      if (s && this.unlockItem(s.id, s.price, s.name)) {
        Object.assign(artist, { proportion: s.proportion, topId: s.topId, topColor: s.topColor, outerId: s.outerId, outerColor: s.outerColor, outerTex: s.outerTex, bottomId: s.bottomId, bottomColor: s.bottomColor, shoeId: s.shoeId, hairId: s.hairId, accId: s.accId, micId: s.micId });
        this.app.engine.performerSystem.triggerQuickChangeFX(artist.id);
        this.render();
      }
    }));
    this.content.querySelectorAll("[data-hairid]").forEach((b) => b.addEventListener("click", () => {
      const h = HAIR_CATALOG.find((x) => x.id === b.dataset.hairid);
      if (h && this.unlockItem(h.id, h.price, h.name)) { artist.hairId = h.id; artist.hairColor = h.color; artist.hairTipColor = h.tipColor; this.render(); }
    }));
    this.content.querySelectorAll("[data-clothid]").forEach((b) => b.addEventListener("click", () => {
      const slot = b.dataset.slot;
      const src = slot === "top" ? TOP_CATALOG : slot === "outer" ? OUTER_CATALOG : BOTTOM_CATALOG;
      const it = src.find((x) => x.id === b.dataset.clothid);
      if (it && this.unlockItem(it.id, it.price, it.name)) {
        if (slot === "top") { artist.topId = it.id; artist.topColor = it.color; artist.topTex = it.texture; }
        else if (slot === "outer") { artist.outerId = it.id; artist.outerColor = it.color; artist.outerTex = it.texture; }
        else { artist.bottomId = it.id; artist.bottomColor = it.color; artist.bottomTex = it.texture; }
        this.render();
      }
    }));
    this.content.querySelector("#bsClothCol")?.addEventListener("input", (e) => {
      if (this.wardrobeCat === "top") artist.topColor = e.target.value;
      else if (this.wardrobeCat === "outer") artist.outerColor = e.target.value;
      else artist.bottomColor = e.target.value;
      this._syncPreview();
    });
    this.content.querySelector("#bsFabricSel")?.addEventListener("change", (e) => {
      if (this.wardrobeCat === "top") artist.topTex = e.target.value;
      else if (this.wardrobeCat === "outer") artist.outerTex = e.target.value;
      else artist.bottomTex = e.target.value;
      this._syncPreview();
    });
    this.content.querySelectorAll("[data-shoeid]").forEach((b) => b.addEventListener("click", () => {
      const sh = SHOE_CATALOG.find((x) => x.id === b.dataset.shoeid);
      if (sh && this.unlockItem(sh.id, sh.price, sh.name)) { artist.shoeId = sh.id; artist.shoeColor = sh.color; this.render(); }
    }));
    this.content.querySelectorAll("[data-accid]").forEach((b) => b.addEventListener("click", () => {
      const ac = ACCESSORY_CATALOG.find((x) => x.id === b.dataset.accid);
      if (ac && this.unlockItem(ac.id, ac.price, ac.name)) { artist.accId = ac.id; this.render(); }
    }));
    this.content.querySelectorAll("[data-micid]").forEach((b) => b.addEventListener("click", () => {
      const mc = MIC_CATALOG.find((x) => x.id === b.dataset.micid);
      if (mc && this.unlockItem(mc.id, mc.price, mc.name)) { artist.micId = mc.id; this.render(); }
    }));

    // Face/Body Studio bindings
    this.content.querySelectorAll("[data-prop]").forEach((b) => b.addEventListener("click", () => { artist.proportion = b.dataset.prop; this.render(); }));
    this.content.querySelectorAll("[data-gender]").forEach((b) => b.addEventListener("click", () => { artist.gender = b.dataset.gender; this.render(); }));
    this.content.querySelector("#bsScale")?.addEventListener("input", (e) => { artist.scale = Number(e.target.value); this._syncPreview(); });
    this.content.querySelector("#bsGloss")?.addEventListener("input", (e) => { artist.gloss = Number(e.target.value); this._syncPreview(); });
    this.content.querySelector("#bsSkinCol")?.addEventListener("input", (e) => { artist.skinColor = e.target.value; this._syncPreview(); });
    this.content.querySelector("#bsEyeL")?.addEventListener("input", (e) => { artist.eyeColorL = e.target.value; this._syncPreview(); });
    this.content.querySelector("#bsEyeR")?.addEventListener("input", (e) => { artist.eyeColorR = e.target.value; this._syncPreview(); });
    this.content.querySelector("#bsHet")?.addEventListener("change", (e) => { artist.heterochromia = e.target.checked; this._syncPreview(); });
    this.content.querySelector("#bsMakeup")?.addEventListener("change", (e) => { artist.makeup = e.target.checked; this._syncPreview(); });
    this.content.querySelector("#bsFreck")?.addEventListener("change", (e) => { artist.freckles = e.target.checked; this._syncPreview(); });
    this.content.querySelector("#bsHairCol")?.addEventListener("input", (e) => { artist.hairColor = e.target.value; this._syncPreview(); });
    this.content.querySelector("#bsHairTip")?.addEventListener("input", (e) => { artist.hairTipColor = e.target.value; this._syncPreview(); });
    this.content.querySelector("#bsOmbre")?.addEventListener("change", (e) => { artist.hairOmbre = e.target.checked; this._syncPreview(); });
  }

  /* -------------------- 2. CONCERT SHOP 2D -------------------- */
  _renderShop() {
    const eco = this.app.state.economy;
    const today = new Date().toISOString().slice(0, 10);
    const crateReady = eco.dailyCrateDate !== today;

    const quests = eco.quests || [];
    const tier = eco.venueTier || 1;
    const tierCost = tier === 1 ? 600 : tier === 2 ? 1200 : 0;

    this.content.innerHTML = `
      <div class="panel-card">
        <div class="panel-title"><span>KEDAI KONSERT &amp; KATALOG</span><span>Combo x${eco.combo || 1}</span></div>
        <label class="toggle-line"><span>🔓 Mod Sandbox Unlock All</span><input id="bsSandboxAll" type="checkbox" ${eco.sandboxUnlockAll ? "checked" : ""} /></label>
        <button class="chip active" id="bsDailyCrateBtn" type="button">${crateReady ? "🎁 Tuntut Kotak Inspirasi Harian (+250 Syiling!)" : "✓ Kotak Harian Sudah Dituntut"}</button>
        <button class="chip" id="bsVenueUpgBtn" type="button" style="margin-top:5px">${tier >= 3 ? "🏟 Stadium Mega Maksimum (Tier 3)" : `⬆️ Naik Taraf Kapasiti Stadium → Tier ${tier + 1} (🪙 ${tierCost})`}</button>
      </div>
      <div class="panel-card">
        <div class="panel-title"><span>MISI PENGARAH (DIRECTOR QUESTS)</span></div>
        ${quests.map((q) => {
          const done = q.progress >= q.target;
          return `<div class="quest-row">
            <div><strong>${esc(q.title)}</strong><br><small>${Math.min(q.target, Math.round(q.progress))}/${q.target} · +🪙 ${q.reward}</small></div>
            <button class="mini-btn ${done && !q.claimed ? "primary" : ""}" data-claim-q="${q.id}" type="button" ${q.claimed ? "disabled" : ""}>${q.claimed ? "✓ Selesai" : done ? "Tuntut" : "..."}</button>
          </div>`;
        }).join("")}
      </div>
      <div class="panel-card">
        <div class="panel-title"><span>PAKEJ KOSTUM, PROP, SFX &amp; PENTAS</span></div>
        ${SHOP_PACKS.map((pk) => {
          const ok = this.isUnlocked(pk.id, pk.price);
          const wished = eco.wishlist.includes(pk.id);
          return `<div class="shop-row">
            <div><strong>${pk.icon} ${esc(pk.name)}</strong><br><small>${esc(pk.desc)}</small></div>
            <div class="shop-actions">
              <button class="mini-btn" data-wish="${pk.id}" type="button">${wished ? "★" : "☆"}</button>
              <button class="mini-btn" data-try="${pk.id}" type="button">Cuba 30s</button>
              <button class="mini-btn ${ok ? "" : "primary"}" data-buy="${pk.id}" type="button">${ok ? "✓ Milik" : `🪙 ${pk.price}`}</button>
            </div>
          </div>`;
        }).join("")}
      </div>
      <div class="panel-card">
        <div class="panel-title"><span>KOSTUM EDISI KHAS SHOP</span></div>
        <div class="bs-grid">
          ${OUTFIT_SETS.filter((s) => s.price > 0).map((s) => {
            const ok = this.isUnlocked(s.id, s.price);
            return `<button class="bs-item ${ok ? "active" : ""}" data-shopset="${s.id}" type="button">
              <span class="bs-sw" style="background:${s.outerColor}"></span>
              <strong>${esc(s.name)}</strong>
              <small>${ok ? "DIMILIKI" : `🪙 ${s.price}`}</small>
            </button>`;
          }).join("")}
        </div>
      </div>
    `;

    this.content.querySelector("#bsSandboxAll")?.addEventListener("change", (e) => {
      eco.sandboxUnlockAll = e.target.checked;
      this.app.toast(eco.sandboxUnlockAll ? "Sandbox Unlock All ON!" : "Sandbox Unlock All OFF");
      this._renderShop();
    });
    this.content.querySelector("#bsDailyCrateBtn")?.addEventListener("click", () => {
      if (!crateReady) { this.app.toast("Kembali esok untuk kotak harian baharu!"); return; }
      eco.dailyCrateDate = today;
      eco.coins += 250;
      eco.stars += 2;
      this.app.toast("🎁 +250 Syiling Pentas & +2 Fame Stars!");
      this.render();
    });
    this.content.querySelector("#bsVenueUpgBtn")?.addEventListener("click", () => {
      if (tier >= 3) { this.app.toast("Kapasiti Stadium sudah pada tahap Mega (Tier 3)!"); return; }
      if (eco.coins < tierCost && !eco.sandboxUnlockAll) { this.app.toast("Syiling belum mencukupi untuk naik taraf stadium!"); return; }
      if (!eco.sandboxUnlockAll) eco.coins -= tierCost;
      eco.venueTier = tier + 1;
      this.app.state.crowd.count = Math.min(4800, this.app.state.crowd.count + 800);
      this.app.engine.rebuildCrowd();
      this.app.toast(`Stadium dinaik taraf ke Tier ${eco.venueTier}! Kapasiti +800 penonton!`);
      this.render();
    });
    this.content.querySelectorAll("[data-claim-q]").forEach((b) => b.addEventListener("click", () => {
      const q = (eco.quests || []).find((x) => x.id === b.dataset.claimQ);
      if (!q || q.claimed || q.progress < q.target) return;
      q.claimed = true;
      eco.coins += q.reward;
      eco.stars += 1;
      this.app.toast(`Misi Selesai! +${q.reward} Syiling & +1 Star!`);
      this.render();
    }));
    this.content.querySelectorAll("[data-wish]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.wish;
      if (eco.wishlist.includes(id)) eco.wishlist = eco.wishlist.filter((x) => x !== id);
      else eco.wishlist.push(id);
      this._renderShop();
    }));
    this.content.querySelectorAll("[data-try]").forEach((b) => b.addEventListener("click", () => {
      const a = this.getActiveArtist();
      const oldOuter = a.outerColor;
      a.outerColor = "#00E5FF";
      this._syncPreview();
      this.app.toast("Pratonton item aktif selama 30 saat...");
      clearTimeout(this.tryOnTimer);
      this.tryOnTimer = setTimeout(() => { a.outerColor = oldOuter; this._syncPreview(); }, 30000);
    }));
    this.content.querySelectorAll("[data-buy]").forEach((b) => b.addEventListener("click", () => {
      const pk = SHOP_PACKS.find((x) => x.id === b.dataset.buy);
      if (pk && this.unlockItem(pk.id, pk.price, pk.name)) {
        pk.itemIds.forEach((id) => { if (!eco.unlockedItems.includes(id)) eco.unlockedItems.push(id); });
        this._renderShop();
      }
    }));
    this.content.querySelectorAll("[data-shopset]").forEach((b) => b.addEventListener("click", () => {
      const s = OUTFIT_SETS.find((x) => x.id === b.dataset.shopset);
      if (s && this.unlockItem(s.id, s.price, s.name)) {
        Object.assign(this.getActiveArtist(), { topId: s.topId, outerId: s.outerId, outerColor: s.outerColor, bottomId: s.bottomId, shoeId: s.shoeId, hairId: s.hairId });
        this.render();
      }
    }));
  }

  /* -------------------- 3. TRAINING STUDIO 2D -------------------- */
  _renderTraining() {
    const artist = this.getActiveArtist();
    const tr = this.app.state.training;
    const st = artist.stats || { vocal: 68, dance: 62, charisma: 70, stamina: 65, micSkill: 55 };

    this.content.innerHTML = `
      <div class="panel-card">
        <div class="panel-title"><span>BILIK LATIHAN &amp; DANCE STUDIO</span><span>Rekod: ${tr.bestRhythmScore}</span></div>
        <label class="toggle-line"><span>Latar Belakang Bilik Latihan Cermin</span><input id="bsPracRoom" type="checkbox" ${tr.practiceRoom ? "checked" : ""} /></label>
        <div class="btn-grid-3">
          <button class="chip" id="bsPrevDance" type="button">Uji Tarian</button>
          <button class="chip" id="bsPrevWave" type="button">Uji Wave</button>
          <button class="chip" id="bsFormDrill" type="button">Formation Drill</button>
        </div>
        <div class="btn-grid" style="margin-top:6px">
          <button class="chip active" id="bsLiveRehVocal" type="button">🎤 Latihan Vokal Pentas</button>
          <button class="chip active" id="bsLiveRehDance" type="button">💃 Latihan Tarian Pentas</button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title"><span>RHYTHM PITCH TRAINER &amp; METRONOM</span><span>${tr.bpm} BPM</span></div>
        <div class="control-row"><label><span>Metronom BPM</span><span class="val">${tr.bpm}</span></label><input id="bsBpm" type="range" min="60" max="180" step="2" value="${tr.bpm}" /></div>
        <div class="btn-grid">
          <button class="chip ${this.metroTimer ? "active" : ""}" id="bsMetroBtn" type="button">${this.metroTimer ? "■ Henti Metronom" : "▶ Mula Metronom"}</button>
          <button class="chip primary" id="bsRhythmTap" type="button">🥁 TAP BEAT (+Skor!)</button>
        </div>
        <div class="stat-row"><span>Skor Latihan Semasa</span><span id="bsRhyScore">${this.rhythmScore} pts</span></div>
      </div>

      <div class="panel-card">
        <div class="panel-title"><span>STATISTIK KEMAHIRAN: ${esc(artist.name)}</span></div>
        ${[
          { k: "vocal", lbl: "Vokal & Lip-Sync" },
          { k: "dance", lbl: "Koreografi / Tarian" },
          { k: "charisma", lbl: "Karisma / Crowd Appeal" },
          { k: "stamina", lbl: "Stamina 50 Minit" },
          { k: "micSkill", lbl: "Penguasaan Mic" }
        ].map((row) => `
          <div class="skill-row">
            <span>${row.lbl} (${st[row.k] || 50})</span>
            <div class="hype-meter"><span style="width:${Math.min(100, st[row.k] || 50)}%"></span></div>
            <button class="mini-btn" data-train="${row.k}" type="button">+Latih</button>
          </div>
        `).join("")}
        <button class="chip" id="bsEntranceBtn" type="button">Latihan Masuk Pentas (Lift Timing)</button>
      </div>
    `;

    this.content.querySelector("#bsPracRoom")?.addEventListener("change", (e) => { tr.practiceRoom = e.target.checked; this._syncPreview(); });
    this.content.querySelector("#bsPrevDance")?.addEventListener("click", () => { if (this.preview3d) this.preview3d.animMode = "pop_dance"; });
    this.content.querySelector("#bsPrevWave")?.addEventListener("click", () => { if (this.preview3d) this.preview3d.animMode = "high_wave"; });
    this.content.querySelector("#bsFormDrill")?.addEventListener("click", () => {
      const order = ["line", "v_shape", "circle", "diamond", "staggered"];
      const p = this.app.state.performers;
      p.formation = order[(order.indexOf(p.formation) + 1) % order.length];
      this.app.toast(`Formation Drill → ${p.formation.toUpperCase()}`);
    });
    this.content.querySelector("#bsLiveRehVocal")?.addEventListener("click", () => {
      this.close();
      this.app.startRehearsal("vocal");
    });
    this.content.querySelector("#bsLiveRehDance")?.addEventListener("click", () => {
      this.close();
      this.app.startRehearsal("dance");
    });
    this.content.querySelector("#bsBpm")?.addEventListener("input", (e) => { tr.bpm = Number(e.target.value); if (this.metroTimer) { this.stopMetronome(); this.startMetronome(); } });
    this.content.querySelector("#bsMetroBtn")?.addEventListener("click", () => {
      if (this.metroTimer) this.stopMetronome(); else this.startMetronome();
      this._renderTraining();
    });
    this.content.querySelector("#bsRhythmTap")?.addEventListener("click", () => {
      this.app.audio.playMetronomeClick(true);
      this.rhythmHits += 1;
      this.rhythmScore += 20;
      if (this.rhythmScore > tr.bestRhythmScore) tr.bestRhythmScore = this.rhythmScore;
      if (this.rhythmHits % 5 === 0) {
        this.app.state.economy.coins += 35;
        st.vocal = Math.min(100, (st.vocal || 60) + 1);
        this.app.toast("Beat Combo! +35 Syiling & +1 Vokal");
        this._syncCurrency();
      }
      const el = this.content.querySelector("#bsRhyScore");
      if (el) el.textContent = `${this.rhythmScore} pts`;
    });
    this.content.querySelectorAll("[data-train]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.train;
      st[k] = Math.min(100, (st[k] || 50) + 4);
      this.app.state.economy.coins += 25;
      this.app.toast(`Latihan ${k.toUpperCase()} +4 · +25 Syiling!`);
      this.render();
    }));
    this.content.querySelector("#bsEntranceBtn")?.addEventListener("click", () => {
      this.app.state.performers.rideLift = true;
      this.app.state.mechanicals.forEach((m) => { if (m.kind === "lift" || m.kind === "b_lift") m.targetValue = 1; });
      this.app.toast("Latihan Kemunculan Lift Pentas → 100%!");
    });
  }

  startMetronome() {
    this.stopMetronome();
    const ms = Math.max(250, Math.round(60000 / (this.app.state.training.bpm || 120)));
    this.metroBeat = 0;
    this.metroTimer = setInterval(() => {
      this.app.audio.playMetronomeClick(this.metroBeat % 4 === 0);
      this.metroBeat += 1;
    }, ms);
  }

  stopMetronome() {
    if (this.metroTimer) { clearInterval(this.metroTimer); this.metroTimer = null; }
  }

  /* -------------------- 4. SOUNDCHECK / UJI STAGE 2D -------------------- */
  _renderSoundcheck() {
    const s = this.app.state;
    const sc = s.soundcheck;
    const autoChecks = {
      audio: Boolean(s.audio.fileName),
      lights: s.lights.length > 0 && s.lightingConsole.beamEnabled,
      lift: s.mechanicals.length > 0,
      led: s.ledScreens.length > 0,
      artist: !s.performers.invisibleSoundcheck
    };
    const score = Object.values(autoChecks).filter(Boolean).length;
    const grade = score === 5 ? "S" : score >= 4 ? "A" : score >= 3 ? "B" : "C";
    sc.lastGrade = grade;

    this.content.innerHTML = `
      <div class="panel-card">
        <div class="panel-title"><span>PENILAIAN KESIAPAN PENTAS</span><span class="grade-pill">${grade}</span></div>
        <div class="check-list">
          <div>${autoChecks.audio ? "✅" : "⚠️"} Audio Dimuat Naik (${esc(s.audio.fileName || "Belum")})</div>
          <div>${autoChecks.lights ? "✅" : "⚠️"} Lampu Beam Aktif (${s.lights.length} fixture)</div>
          <div>${autoChecks.lift ? "✅" : "⚠️"} Mekanikal Lift &amp; Pentas (${s.mechanicals.length})</div>
          <div>${autoChecks.led ? "✅" : "⚠️"} LED Screen Siap (${s.ledScreens.length})</div>
          <div>${autoChecks.artist ? "✅" : "⚠️"} Artis Bersedia (${s.performers.mode.toUpperCase()})</div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title"><span>UJIAN SPEAKER, MEKANIKAL &amp; PYRO</span></div>
        <div class="btn-grid-3">
          <button class="chip" data-tone="sub" type="button">🔊 Sub-Bass</button>
          <button class="chip" data-tone="mid" type="button">🎙 Mid Vocal</button>
          <button class="chip" data-tone="high" type="button">✨ Treble</button>
        </div>
        <div class="btn-grid">
          <button class="chip" id="scLiftStress" type="button">Uji Lift 0→100→0%</button>
          <button class="chip" id="scLedFlash" type="button">Uji LED Flash</button>
        </div>
        <label class="toggle-line"><span>Zon Bahaya Pyro Merah di Pentas</span><input id="scPyroZone" type="checkbox" ${sc.pyroDangerZones ? "checked" : ""} /></label>
        <div class="btn-grid">
          <button class="chip" id="scCalCam" type="button">Kalibrasi PIP</button>
          <button class="chip active" id="scLiveRehBtn" type="button">🔧 Soundcheck Pentas Live</button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title"><span>SETLIST &amp; CUE SHEET (50 MINIT)</span></div>
        <div class="cue-sheet">
          ${(s.audio.chapters || []).map((c) => `<div><strong>${formatTimecode(c.time).slice(0, 5)}</strong> — ${esc(c.label)}</div>`).join("")}
          ${(s.timeline.clips || []).slice(0, 8).map((cl) => `<div><small>[${cl.track.toUpperCase()}]</small> ${formatTimecode(cl.start).slice(0, 5)} ${esc(cl.label)}</div>`).join("")}
        </div>
      </div>
    `;

    this.content.querySelectorAll("[data-tone]").forEach((b) => b.addEventListener("click", () => {
      this.app.audio.playTestTone(b.dataset.tone);
      this.app.toast(`Ujian Speaker: ${b.dataset.tone.toUpperCase()}`);
    }));
    this.content.querySelector("#scLiftStress")?.addEventListener("click", () => {
      s.mechanicals.forEach((m) => { m.targetValue = 1; });
      this.app.toast("Ujian Tekanan Lift → 100%");
      setTimeout(() => { s.mechanicals.forEach((m) => { m.targetValue = 0; }); this.app.toast("Lift kembali ke 0% OK!"); }, 2600);
    });
    this.content.querySelector("#scLedFlash")?.addEventListener("click", () => { this.app.triggerBeatFlash({ intensity: 1.0 }); });
    this.content.querySelector("#scPyroZone")?.addEventListener("change", (e) => {
      sc.pyroDangerZones = e.target.checked;
      this.app.engine.performerSystem.rebuild(s, true);
    });
    this.content.querySelector("#scCalCam")?.addEventListener("click", () => {
      this.app.setPipEnabled(true);
      this.app.engine.regenerateAutoBookmarks();
      this.app.toast("PIP & 5 Sudut Kamera Dikalibrasi!");
    });
    this.content.querySelector("#scLiveRehBtn")?.addEventListener("click", () => {
      this.close();
      this.app.startRehearsal("soundcheck");
    });
  }

  /* -------------------- 5. ROSTER / KUMPULAN (SOLO, DUET, GROUP 3-12) -------------------- */
  _renderRoster() {
    const p = this.app.state.performers;
    const active = this.getActiveArtist();

    this.content.innerHTML = `
      <div class="panel-card">
        <div class="panel-title"><span>MOD PENYANYI &amp; FORMASI</span></div>
        <div class="btn-grid-3">
          ${["solo", "duet", "group"].map((m) => `<button class="chip ${p.mode === m ? "active" : ""}" data-pmode="${m}" type="button">${m.toUpperCase()}</button>`).join("")}
        </div>
        <div class="chip-row">
          ${["v_shape", "line", "circle", "diamond", "staggered"].map((f) => `<button class="chip ${p.formation === f ? "active" : ""}" data-pform="${f}" type="button">${f.replace("_", " ").toUpperCase()}</button>`).join("")}
        </div>
      </div>
      <div class="panel-card">
        <div class="panel-title"><span>AHLI KUMPULAN (${p.artists.length}/12)</span><button class="chip" id="bsAddMember" type="button">+ Ahli</button></div>
        <div class="chip-row">
          ${p.artists.map((a) => `<button class="chip ${a.id === p.selectedArtistId ? "active" : ""}" data-selart="${a.id}" type="button">${esc(a.name)}</button>`).join("")}
        </div>
        <div class="inline-row">
          <input id="bsArtName" type="text" value="${esc(active.name)}" />
          <select id="bsArtRole">
            ${PERFORMER_ROLES.map((r) => `<option value="${r.id}" ${active.role === r.id ? "selected" : ""}>${r.label}</option>`).join("")}
          </select>
        </div>
        <label class="toggle-line"><span>Guna Mic Stand</span><input id="bsUseStand" type="checkbox" ${active.useMicStand ? "checked" : ""} /></label>
      </div>
    `;

    this.content.querySelectorAll("[data-pmode]").forEach((b) => b.addEventListener("click", () => { p.mode = b.dataset.pmode; this.app.engine.performerSystem.rebuild(this.app.state, true); this._renderRoster(); }));
    this.content.querySelectorAll("[data-pform]").forEach((b) => b.addEventListener("click", () => { p.formation = b.dataset.pform; this._renderRoster(); }));
    this.content.querySelectorAll("[data-selart]").forEach((b) => b.addEventListener("click", () => { p.selectedArtistId = b.dataset.selart; this.render(); }));
    this.content.querySelector("#bsAddMember")?.addEventListener("click", () => {
      if (p.artists.length >= 12) { this.app.toast("Maksimum 12 ahli kumpulan."); return; }
      const na = createDefaultArtist(p.artists.length, `Ahli ${p.artists.length + 1}`);
      p.artists.push(na);
      p.selectedArtistId = na.id;
      p.mode = "group";
      this.render();
    });
    this.content.querySelector("#bsArtName")?.addEventListener("change", (e) => { active.name = e.target.value.slice(0, 24) || "Artis"; this._renderRoster(); });
    this.content.querySelector("#bsArtRole")?.addEventListener("change", (e) => { active.role = e.target.value; this._syncPreview(); });
    this.content.querySelector("#bsUseStand")?.addEventListener("change", (e) => { active.useMicStand = e.target.checked; this._syncPreview(); });
  }
}
