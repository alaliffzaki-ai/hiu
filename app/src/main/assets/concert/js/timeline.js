/**
 * CapCut-style Multi-Track Timeline (up to 3000s / 50 min) + Audio Beat Marker Timeline.
 * Supports MM:SS.ms timecode, track locks, song chapter strip, beat jump |< / >|,
 * double-tap delete guard, and anti-accidental-tap shield.
 */
import { MAX_TIMELINE_SEC, genId } from "./state.js";

export function formatTimecode(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  const hundredths = Math.floor((s % 1) * 100);
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

export class TimelineController {
  constructor(state, callbacks) {
    this.state = state;
    this.cb = callbacks; // { onBeatCross, onEval, onSeek, onStateChange, onToast }
    this.lastPlayhead = 0;
    this.scrollEl = document.getElementById("tlScroll");
    this.lanesEl = document.getElementById("tlLanes");
    this.rulerCanvas = document.getElementById("tlRulerCanvas");
    this.chapterStrip = document.getElementById("chapterStrip");
    this.waveCanvas = document.getElementById("audioWaveCanvas");
    this.beatLayer = document.getElementById("beatMarkersLayer");
    this.playheadEl = document.getElementById("tlPlayhead");
    this.timecodeEl = document.getElementById("tlTimecode");
    this.touchShield = document.getElementById("tlTouchShield");

    this._dragClip = null;
    this._bindEvents();
    this.render();
  }

  setState(state) {
    this.state = state;
    this.render();
  }

  _bindEvents() {
    this.rulerCanvas?.addEventListener("pointerdown", (e) => {
      if (this.state.timeline.touchGuardLocked) return;
      const rect = this.rulerCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const sec = Math.max(0, Math.min(MAX_TIMELINE_SEC, x / this.state.timeline.zoomPxPerSec));
      this.seek(sec);
    });

    window.addEventListener("pointermove", (e) => {
      if (!this._dragClip) return;
      const clip = this.state.timeline.clips.find((c) => c.id === this._dragClip.id);
      if (!clip || this.isTrackLocked(clip.track)) return;
      const dx = e.clientX - this._dragClip.startX;
      const dt = dx / this.state.timeline.zoomPxPerSec;
      clip.start = Math.max(0, Math.min(MAX_TIMELINE_SEC - clip.duration, this._dragClip.origStart + dt));
      this._dragClip.el.style.left = `${clip.start * this.state.timeline.zoomPxPerSec}px`;
    });

    window.addEventListener("pointerup", () => {
      this._dragClip = null;
    });
  }

  isTrackLocked(track) {
    return Boolean(this.state.timeline.lockedTracks?.[track]);
  }

  toggleTrackLock(track) {
    if (!this.state.timeline.lockedTracks) this.state.timeline.lockedTracks = {};
    this.state.timeline.lockedTracks[track] = !this.state.timeline.lockedTracks[track];
    this.render();
  }

  seek(sec) {
    const clamped = Math.max(0, Math.min(MAX_TIMELINE_SEC, sec));
    this.state.timeline.playhead = clamped;
    this.lastPlayhead = clamped;
    this.updatePlayheadVisual();
    this.cb.onSeek?.(clamped);
    this.evaluateAt(clamped, false);
  }

  jumpPrevBeat() {
    const cur = this.state.timeline.playhead - 0.15;
    const prev = [...(this.state.audio.beatMarkers || [])]
      .filter((m) => m.time < cur)
      .sort((a, b) => b.time - a.time)[0];
    this.seek(prev ? prev.time : 0);
  }

  jumpNextBeat() {
    const cur = this.state.timeline.playhead + 0.15;
    const next = [...(this.state.audio.beatMarkers || [])]
      .filter((m) => m.time > cur)
      .sort((a, b) => a.time - b.time)[0];
    if (next) this.seek(next.time);
  }

  step(dt, audioTimeIfPlaying = null) {
    const tl = this.state.timeline;
    if (!tl.playing) return;
    const prev = this.lastPlayhead;
    const next = audioTimeIfPlaying !== null
      ? Math.min(MAX_TIMELINE_SEC, audioTimeIfPlaying)
      : Math.min(MAX_TIMELINE_SEC, tl.playhead + dt);
    tl.playhead = next;

    if (next > prev && next - prev < 1.0) {
      for (const marker of this.state.audio.beatMarkers) {
        if (marker.time > prev && marker.time <= next) {
          this.cb.onBeatCross?.(marker);
        }
      }
    }

    this.lastPlayhead = next;
    this.updatePlayheadVisual();
    this.evaluateAt(next, true);

    if (next >= MAX_TIMELINE_SEC) {
      tl.playing = false;
      this.cb.onStateChange?.();
    }
  }

  evaluateAt(sec, isLivePlaying) {
    const active = { mechanical: [], lights: [], sfx: [], led: [], camera: [], crowd: [], lightstick: [], performer: [] };
    for (const clip of this.state.timeline.clips) {
      if (sec >= clip.start && sec <= clip.start + clip.duration) {
        active[clip.track]?.push(clip);
      }
    }
    this.cb.onEval?.(active, isLivePlaying);
  }

  addBeatMarker(atSec = null, label = "Beat", intensity = 0.95) {
    const t = atSec !== null ? atSec : this.state.timeline.playhead;
    const marker = {
      id: genId("bm"),
      time: Number(Math.max(0, Math.min(MAX_TIMELINE_SEC, t)).toFixed(2)),
      label,
      intensity
    };
    this.state.audio.beatMarkers.push(marker);
    this.state.audio.beatMarkers.sort((a, b) => a.time - b.time);
    this.renderBeatMarkers();
    return marker;
  }

  removeBeatMarker(id) {
    this.state.audio.beatMarkers = this.state.audio.beatMarkers.filter((m) => m.id !== id);
    this.renderBeatMarkers();
  }

  render() {
    if (!this.lanesEl) return;
    const tl = this.state.timeline;
    const px = tl.zoomPxPerSec;
    const maxContent = Math.max(
      120,
      tl.playhead + 60,
      this.state.audio.duration || 0,
      ...tl.clips.map((c) => c.start + c.duration + 30),
      ...(this.state.audio.beatMarkers || []).map((m) => m.time + 30),
      ...(this.state.audio.chapters || []).map((ch) => ch.time + 30)
    );
    const totalSec = Math.min(MAX_TIMELINE_SEC, Math.max(120, maxContent));
    const totalWidth = Math.max(640, Math.min(28000, Math.round(totalSec * px)));
    this.lanesEl.style.width = `${totalWidth}px`;

    this._renderRuler(totalWidth, px);
    this._renderChapters(px);
    this._renderWaveform(totalWidth, px);
    this.renderBeatMarkers();

    // Update lock icons & lane state
    document.querySelectorAll(".tl-lock-btn").forEach((btn) => {
      const track = btn.dataset.lockTrack;
      const locked = this.isTrackLocked(track);
      btn.textContent = locked ? "🔒" : "🔓";
      btn.classList.toggle("locked", locked);
    });

    const laneEls = this.lanesEl.querySelectorAll(".tl-lane[data-track]:not([data-track='audio'])");
    laneEls.forEach((lane) => {
      const track = lane.getAttribute("data-track");
      const locked = this.isTrackLocked(track);
      lane.classList.toggle("locked", locked);
      lane.innerHTML = "";
      const clips = tl.clips.filter((c) => c.track === track);
      clips.forEach((clip, idx) => {
        const el = document.createElement("div");
        el.className = "tl-clip" + (tl.selectedClipId === clip.id ? " selected" : "");
        el.dataset.track = track;
        el.style.left = `${clip.start * px}px`;
        el.style.width = `${Math.max(26, clip.duration * px)}px`;
        el.style.top = `${2 + (idx % 2) * 3}px`;
        el.textContent = (locked ? "🔒 " : "") + clip.label;
        el.title = `${clip.label} (${formatTimecode(clip.start)} - ${formatTimecode(clip.start + clip.duration)})`;
        el.addEventListener("pointerdown", (ev) => {
          ev.stopPropagation();
          if (tl.touchGuardLocked || locked) {
            if (locked) this.cb.onToast?.(`Track ${track.toUpperCase()} dikunci`);
            return;
          }
          tl.selectedClipId = clip.id;
          this.render();
          this._dragClip = { id: clip.id, startX: ev.clientX, origStart: clip.start, el };
        });
        lane.appendChild(el);
      });
    });

    this.updatePlayheadVisual();
    this.touchShield?.classList.toggle("hidden", !tl.touchGuardLocked);
  }

  _renderRuler(width, px) {
    if (!this.rulerCanvas) return;
    const drawW = Math.min(8192, width);
    this.rulerCanvas.width = drawW;
    this.rulerCanvas.style.width = `${width}px`;
    const ctx = this.rulerCanvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, drawW, 24);
    const scale = width / drawW;
    const stepSec = px < 10 ? 15 : px < 20 ? 5 : 2;
    ctx.font = "10px monospace";
    for (let s = 0; s * px <= width; s += stepSec) {
      const x = (s * px) / scale;
      ctx.fillStyle = "rgba(147,164,198,0.4)";
      ctx.fillRect(x, 12, 1, 12);
      ctx.fillStyle = "#93A4C6";
      ctx.fillText(formatTimecode(s).slice(0, 5), x + 3, 21);
    }
  }

  _renderChapters(px) {
    if (!this.chapterStrip) return;
    this.chapterStrip.innerHTML = "";
    (this.state.audio.chapters || []).forEach((ch) => {
      const tag = document.createElement("div");
      tag.className = "chapter-tag";
      tag.style.left = `${ch.time * px}px`;
      tag.textContent = ch.label;
      this.chapterStrip.appendChild(tag);
    });
  }

  _renderWaveform(width, px) {
    if (!this.waveCanvas) return;
    const peaks = this.state.audio.peaks || [];
    const dur = this.state.audio.duration || 0;
    const drawW = Math.min(8192, width);
    this.waveCanvas.width = drawW;
    this.waveCanvas.height = 29;
    this.waveCanvas.style.width = `${width}px`;
    const ctx = this.waveCanvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, drawW, 29);
    if (!peaks.length || dur <= 0) return;

    const audioW = Math.min(drawW, (dur * px) * (drawW / width));
    ctx.fillStyle = "rgba(0, 229, 255, 0.56)";
    const barW = Math.max(2, audioW / peaks.length);
    for (let i = 0; i < peaks.length; i += 1) {
      const h = Math.max(3, peaks[i] * 24);
      const x = (i / peaks.length) * audioW;
      ctx.fillRect(x, (29 - h) / 2, Math.max(1.5, barW - 1), h);
    }
  }

  renderBeatMarkers() {
    if (!this.beatLayer) return;
    const px = this.state.timeline.zoomPxPerSec;
    this.beatLayer.innerHTML = "";
    (this.state.audio.beatMarkers || []).forEach((m) => {
      const el = document.createElement("div");
      el.className = "beat-marker";
      el.style.left = `${m.time * px}px`;
      el.title = `${m.label} @ ${formatTimecode(m.time)} (tap jump, dbl-tap delete)`;
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.seek(m.time);
      });
      el.addEventListener("dblclick", (ev) => {
        ev.stopPropagation();
        if (!this.state.timeline.touchGuardLocked) this.removeBeatMarker(m.id);
      });
      this.beatLayer.appendChild(el);
    });
  }

  updatePlayheadVisual() {
    const px = this.state.timeline.zoomPxPerSec;
    const x = this.state.timeline.playhead * px;
    if (this.playheadEl) this.playheadEl.style.left = `${x}px`;
    if (this.timecodeEl) {
      this.timecodeEl.textContent = `${formatTimecode(this.state.timeline.playhead)} / 50:00`;
    }
    if (this.scrollEl && this.state.timeline.playing) {
      const rightEdge = this.scrollEl.scrollLeft + this.scrollEl.clientWidth - 40;
      if (x > rightEdge) this.scrollEl.scrollLeft = x - 80;
    }
  }
}
