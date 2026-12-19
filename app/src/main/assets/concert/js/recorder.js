/**
 * Real-Time Video Recorder & Export Engine.
 * Captures the live 3D WebGL stage canvas + glare/LED flash effects + optional PIP canvas
 * + Web Audio spatial output track, exporting a downloadable WebM/MP4 concert video.
 * Supports Android chunked SAF save bridge (zero OOM on mobile) and standard browser download.
 */
export class ConcertVideoRecorder {
  constructor(stageCanvas, pipCanvas, audioEngine, getOverlayState) {
    this.stageCanvas = stageCanvas;
    this.pipCanvas = pipCanvas;
    this.audioEngine = audioEngine;
    this.getOverlayState = getOverlayState;

    this.compCanvas = document.createElement("canvas");
    this.compCtx = this.compCanvas.getContext("2d", { alpha: false });
    this.recorder = null;
    this.chunks = [];
    this.isRecording = false;
    this.startTimeMs = 0;
    this.rafId = null;
    this.mimeType = "video/webm";
  }

  static isSupported() {
    return typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
  }

  _pickMimeType() {
    const candidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp8",
      "video/webm",
      "video/mp4"
    ];
    if (typeof MediaRecorder === "undefined") return "";
    for (const c of candidates) {
      try {
        if (MediaRecorder.isTypeSupported(c)) return c;
      } catch {
        // ignore unsupported check
      }
    }
    return "";
  }

  start(fps = 30) {
    if (this.isRecording) return false;
    if (!ConcertVideoRecorder.isSupported()) {
      throw new Error("MediaRecorder unsupported");
    }

    const srcW = this.stageCanvas.width || 1280;
    const srcH = this.stageCanvas.height || 720;
    // Cap recording resolution cleanly for mobile memory/encoding speed
    const maxW = 1280;
    const scale = srcW > maxW ? maxW / srcW : 1;
    this.compCanvas.width = Math.max(320, Math.round(srcW * scale));
    this.compCanvas.height = Math.max(180, Math.round(srcH * scale));

    this._renderCompositeFrame();
    const videoStream = this.compCanvas.captureStream(fps);
    const tracks = [...videoStream.getVideoTracks()];

    try {
      const audioTrack = this.audioEngine?.getRecordingAudioTrack?.();
      if (audioTrack) tracks.push(audioTrack);
    } catch {
      // Proceed video-only if audio track unavailable
    }

    const combined = new MediaStream(tracks);
    this.mimeType = this._pickMimeType() || "video/webm";
    this.chunks = [];

    const options = this.mimeType ? { mimeType: this.mimeType, videoBitsPerSecond: 2_800_000 } : { videoBitsPerSecond: 2_500_000 };
    this.recorder = new MediaRecorder(combined, options);
    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
    };

    this.recorder.start(500);
    this.isRecording = true;
    this.startTimeMs = performance.now();

    const loop = () => {
      if (!this.isRecording) return;
      this._renderCompositeFrame();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
    return true;
  }

  _renderCompositeFrame() {
    const ctx = this.compCtx;
    const w = this.compCanvas.width;
    const h = this.compCanvas.height;
    if (!ctx) return;

    try {
      ctx.drawImage(this.stageCanvas, 0, 0, w, h);
    } catch {
      ctx.fillStyle = "#070A12";
      ctx.fillRect(0, 0, w, h);
    }

    const fx = this.getOverlayState ? this.getOverlayState() : {};
    // Optical glare overlay baked into video
    if (fx.glareOpacity > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.3, w * 0.02, w * 0.5, h * 0.3, w * 0.45);
      grad.addColorStop(0, `rgba(255,255,255,${(fx.glareOpacity * 0.45).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(0,229,255,${(fx.glareOpacity * 0.14).toFixed(3)})`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Beat-triggered LED Flash baked into exported video
    if (fx.flashOpacity > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.95, fx.flashOpacity).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Composite active PIP monitor if open
    if (fx.pipEnabled && this.pipCanvas && this.pipCanvas.width > 0) {
      const pw = Math.round(w * 0.24);
      const ph = Math.round(pw * 9 / 16);
      const px = w - pw - 16;
      const py = h - ph - 16;
      ctx.save();
      ctx.strokeStyle = "#00E5FF";
      ctx.lineWidth = 2;
      ctx.drawImage(this.pipCanvas, px, py, pw, ph);
      ctx.strokeRect(px, py, pw, ph);
      ctx.restore();
    }

    // Subtle production timecode stamp
    ctx.save();
    ctx.font = "bold 14px monospace";
    ctx.fillStyle = "rgba(0, 229, 255, 0.8)";
    ctx.fillText(`CONCERT STAGE  ${this.getFormattedDuration()}`, 14, h - 14);
    ctx.restore();
  }

  getElapsedSeconds() {
    if (!this.isRecording) return 0;
    return (performance.now() - this.startTimeMs) / 1000;
  }

  getFormattedDuration() {
    const sec = Math.floor(this.getElapsedSeconds());
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  async stopAndExport() {
    if (!this.isRecording || !this.recorder) return null;
    this.isRecording = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    const blob = await new Promise((resolve) => {
      this.recorder.onstop = () => {
        resolve(new Blob(this.chunks, { type: this.mimeType || "video/webm" }));
      };
      try {
        this.recorder.stop();
      } catch {
        resolve(new Blob(this.chunks, { type: this.mimeType || "video/webm" }));
      }
    });

    this.chunks = [];
    const ext = (this.mimeType || "").includes("mp4") ? "mp4" : "webm";
    const fileName = `concert_show_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`;

    // Use native Android chunked SAF writer if available to prevent WebView OOM/download failure
    if (window.AndroidBridge && typeof window.AndroidBridge.beginSave === "function") {
      await this._saveViaAndroidBridge(blob, fileName, this.mimeType || `video/${ext}`);
      return { fileName, sizeBytes: blob.size, method: "android" };
    }

    // Standard browser downloadable blob fallback
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 3000);
    return { fileName, sizeBytes: blob.size, method: "browser" };
  }

  async _saveViaAndroidBridge(blob, fileName, mimeType) {
    const saveId = window.AndroidBridge.beginSave(fileName, mimeType);
    const chunkSize = 256 * 1024;
    let offset = 0;
    while (offset < blob.size) {
      const slice = blob.slice(offset, offset + chunkSize);
      const b64 = await this._blobToBase64(slice);
      window.AndroidBridge.appendSaveChunk(saveId, b64);
      offset += chunkSize;
    }
    window.AndroidBridge.finishSave(saveId);
  }

  _blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const res = String(r.result || "");
        const idx = res.indexOf(",");
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }
}
