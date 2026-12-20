/**
 * Spatial 3D Audio Engine using Web Audio API.
 * Strictly user-uploaded audio only — NO built-in music/synth/drum generator.
 * Features:
 *  - Distance attenuation relative to closest 3D speaker array
 *  - Dynamic low-pass filter (far = warmer bass / reduced treble; close = full range)
 *  - Spatial hall reverb (ConvolverNode) wet/dry mix driven by camera distance
 *  - Master Volume, Bass Boost, Treble Clarity controls
 *  - Recording tap (MediaStreamAudioDestinationNode) for real-time video export
 *  - Safe waveform peak extraction with mobile fallback
 */
export class SpatialAudioEngine {
  constructor(audioElement) {
    this.el = audioElement;
    this.ctx = null;
    this.source = null;
    this.bassFilter = null;
    this.trebleFilter = null;
    this.distLowpass = null;
    this.dryGain = null;
    this.wetGain = null;
    this.convolver = null;
    this.distGain = null;
    this.masterGain = null;
    this.analyser = null;
    this.recordDest = null;
    this.freqData = null;
    this.currentObjectUrl = null;
    this.isReady = false;
    this.lastDistance = 28;
    this.settings = {
      masterVolume: 0.85,
      reverbAmount: 0.45,
      bassBoost: 4,
      trebleClarity: 2
    };
  }

  ensureContext() {
    if (this.isReady) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx || !this.el) return false;
      this.ctx = new AudioCtx();
      this.source = this.ctx.createMediaElementSource(this.el);

      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = "lowshelf";
      this.bassFilter.frequency.value = 125;

      this.trebleFilter = this.ctx.createBiquadFilter();
      this.trebleFilter.type = "highshelf";
      this.trebleFilter.frequency.value = 3800;

      this.distLowpass = this.ctx.createBiquadFilter();
      this.distLowpass.type = "lowpass";
      this.distLowpass.frequency.value = 16000;
      this.distLowpass.Q.value = 0.7;

      this.dryGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.distGain = this.ctx.createGain();
      this.masterGain = this.ctx.createGain();

      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = this._createReverbImpulse(2.4, 2.2);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.recordDest = this.ctx.createMediaStreamDestination();

      // Signal graph:
      // source -> bass -> treble -> distLowpass -> (dry + reverb) -> distGain -> masterGain -> analyser -> destination + recordDest
      this.source.connect(this.bassFilter);
      this.bassFilter.connect(this.trebleFilter);
      this.trebleFilter.connect(this.distLowpass);

      this.distLowpass.connect(this.dryGain);
      this.distLowpass.connect(this.convolver);
      this.convolver.connect(this.wetGain);

      this.dryGain.connect(this.distGain);
      this.wetGain.connect(this.distGain);
      this.distGain.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.masterGain.connect(this.recordDest);

      this.isReady = true;
      this.applySettings(this.settings);
      this.updateSpatialDistance(this.lastDistance, 52);
      return true;
    } catch (err) {
      console.warn("Web Audio init skipped:", err);
      return false;
    }
  }

  _createReverbImpulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * seconds));
    const impulse = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return impulse;
  }

  applySettings(s) {
    this.settings = { ...this.settings, ...s };
    if (!this.isReady) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1.5, this.settings.masterVolume)), now, 0.04);
    this.bassFilter.gain.setTargetAtTime(this.settings.bassBoost, now, 0.04);
    this.trebleFilter.gain.setTargetAtTime(this.settings.trebleClarity, now, 0.04);
  }

  /**
   * Computes realistic concert acoustic falloff from camera distance + optical zoom.
   * Close / zoomed in -> maximum volume, crisp full-range treble & bass.
   * Far away -> quieter volume, stronger reverb, rolled-off low-pass (warm bass dominance).
   */
  updateSpatialDistance(distanceMeters, cameraFov = 52) {
    const zoomFactor = Math.max(0.38, Math.min(1.2, cameraFov / 55));
    const effectiveDist = Math.max(0, distanceMeters * zoomFactor);
    this.lastDistance = distanceMeters;
    if (!this.isReady) return;

    const norm = Math.max(0, Math.min(1, (effectiveDist - 6) / 68)); // 0=close, 1=far
    const gain = Math.max(0.18, 1.0 - norm * 0.72);
    const cutoff = 18000 * Math.pow(0.045, norm); // 18kHz near -> ~810Hz far
    const wet = Math.min(0.88, norm * this.settings.reverbAmount * 1.35 + this.settings.reverbAmount * 0.12);
    const dry = Math.max(0.32, 1.0 - wet * 0.55);

    const now = this.ctx.currentTime;
    this.distGain.gain.setTargetAtTime(gain, now, 0.08);
    this.distLowpass.frequency.setTargetAtTime(Math.max(450, Math.min(20000, cutoff)), now, 0.08);
    this.wetGain.gain.setTargetAtTime(wet, now, 0.08);
    this.dryGain.gain.setTargetAtTime(dry, now, 0.08);
  }

  async loadFile(file) {
    this.cleanupUrl();
    const url = URL.createObjectURL(file);
    this.currentObjectUrl = url;
    return this.loadUrl(url, file.name, file);
  }

  async loadUrl(url, fileName, fileObj = null) {
    try {
      this.ensureContext();
      this.el.src = url;
      this.el.load();

      await new Promise((resolve) => {
        const done = () => {
          this.el.removeEventListener("loadedmetadata", done);
          this.el.removeEventListener("error", done);
          resolve();
        };
        this.el.addEventListener("loadedmetadata", done);
        this.el.addEventListener("error", done);
        setTimeout(done, 4500);
      });

      const duration = Number.isFinite(this.el.duration) ? this.el.duration : 0;
      let peaks = [];
      if (fileObj && fileObj.size < 25 * 1024 * 1024) {
        peaks = await this._extractPeaksFromFile(fileObj);
      } else if (duration > 0) {
        peaks = this._buildSyntheticPlaceholderPeaks(duration);
      }
      return { fileName, duration, peaks };
    } catch (err) {
      console.warn("Audio load error:", err);
      throw err;
    }
  }

  async _extractPeaksFromFile(file) {
    try {
      const arrayBuf = await file.arrayBuffer();
      const ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      const ch = decoded.getChannelData(0);
      const buckets = 220;
      const step = Math.max(1, Math.floor(ch.length / buckets));
      const peaks = [];
      for (let i = 0; i < buckets; i += 1) {
        let max = 0;
        const start = i * step;
        for (let j = 0; j < step; j += 12) {
          const v = Math.abs(ch[start + j] || 0);
          if (v > max) max = v;
        }
        peaks.push(Math.min(1, Number(max.toFixed(3))));
      }
      return peaks;
    } catch {
      return this._buildSyntheticPlaceholderPeaks(120);
    }
  }

  _buildSyntheticPlaceholderPeaks(seedLen) {
    const out = [];
    for (let i = 0; i < 160; i += 1) {
      out.push(0.25 + 0.35 * Math.abs(Math.sin(i * 0.27 + seedLen * 0.01)));
    }
    return out;
  }

  async play(fromTime = null) {
    try {
      if (!this.el || !this.el.src) return false;
      this.ensureContext();
      if (fromTime !== null && Number.isFinite(fromTime) && fromTime < (this.el.duration || 99999)) {
        this.el.currentTime = Math.max(0, fromTime);
      }
      await this.el.play();
      return true;
    } catch (err) {
      console.warn("Audio play blocked or unavailable:", err);
      return false;
    }
  }

  pause() {
    try {
      this.el?.pause();
    } catch {
      // safe no-op
    }
  }

  seek(sec) {
    try {
      if (this.el && this.el.src && Number.isFinite(this.el.duration) && this.el.duration > 0) {
        this.el.currentTime = Math.max(0, Math.min(this.el.duration - 0.05, sec));
      }
    } catch {
      // ignore seek race
    }
  }

  getEnergy() {
    if (!this.isReady || !this.analyser || !this.freqData || this.el.paused) return 0;
    try {
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      const bassBins = Math.min(12, this.freqData.length);
      for (let i = 0; i < bassBins; i += 1) sum += this.freqData[i];
      return Math.min(1, sum / (bassBins * 255) * 1.35);
    } catch {
      return 0;
    }
  }

  /**
   * Extracts exact vocal frequency amplitude (300Hz–3400Hz) using AudioContext sampleRate.
   */
  getVocalLevel() {
    if (!this.isReady || !this.analyser || !this.freqData || this.el.paused) return 0;
    try {
      this.analyser.getByteFrequencyData(this.freqData);
      const sr = this.ctx?.sampleRate || 44100;
      const binHz = sr / (this.analyser.fftSize || 1024);
      const start = Math.max(1, Math.floor(300 / binHz));
      const end = Math.min(this.freqData.length, Math.ceil(3400 / binHz));
      let sum = 0;
      for (let i = start; i < end; i += 1) sum += this.freqData[i];
      const count = Math.max(1, end - start);
      return Math.min(1, (sum / (count * 255)) * 2.1);
    } catch {
      return 0;
    }
  }

  getLatencyMs() {
    if (!this.ctx) return 0;
    const lat = (this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0);
    return Math.round(lat * 1000);
  }

  /**
   * Plays a brief Soundcheck test tone (Sub-Bass / Mid Vocal / High Treble) — NO music generator.
   */
  playTestTone(band = "mid") {
    try {
      this.ensureContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = band === "sub" ? 65 : band === "high" ? 4800 : 620;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      const peak = (band === "high" ? 0.08 : 0.16) * (this.settings.masterVolume || 0.85);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(gain);
      gain.connect(this.distLowpass || this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.68);
    } catch {
      // safe no-op
    }
  }

  /**
   * Plays a crisp BPM metronome click for Dance/Vocal Training Studio.
   */
  playMetronomeClick(accent = false) {
    try {
      this.ensureContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
      gain.gain.setValueAtTime(0.14 * (this.settings.masterVolume || 0.85), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } catch {
      // safe no-op
    }
  }

  getRecordingAudioTrack() {
    if (!this.isReady || !this.recordDest) return null;
    const tracks = this.recordDest.stream.getAudioTracks();
    return tracks && tracks.length > 0 ? tracks[0] : null;
  }

  playPyroBoom(enabled = true) {
    if (!enabled) return;
    try {
      this.ensureContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.35);
      gain.gain.setValueAtTime(0.32 * (this.settings.masterVolume || 0.8), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    } catch {
      // safe no-op
    }
  }

  playLiftHum(enabled = true) {
    if (!enabled) return;
    try {
      this.ensureContext();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(68, now);
      osc.frequency.linearRampToValueAtTime(92, now + 0.28);
      gain.gain.setValueAtTime(0.04 * (this.settings.masterVolume || 0.8), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 240;
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    } catch {
      // safe no-op
    }
  }

  /**
   * Ambient stadium crowd roar & applause burst (triggered on pyro, blackout, or manual hype).
   */
  playCrowdCheer(enabled = true, intensity = 0.85) {
    if (!enabled) return;
    try {
      this.ensureContext();
      if (!this.ctx) return;
      const dur = 1.9 + intensity * 1.1;
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        const clapMod = 0.82 + 0.18 * Math.sin(i * 0.0028);
        data[i] = (b0 + b1 + b2) * clapMod;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 980;
      bp.Q.value = 0.65;

      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime;
      const peak = Math.min(0.45, 0.28 * intensity * (this.settings.masterVolume || 0.85));
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.05);
    } catch {
      // safe no-op
    }
  }

  cleanupUrl() {
    if (this.currentObjectUrl) {
      try {
        URL.revokeObjectURL(this.currentObjectUrl);
      } catch {
        // ignore
      }
      this.currentObjectUrl = null;
    }
  }

  dispose() {
    this.pause();
    this.cleanupUrl();
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.isReady = false;
  }
}
