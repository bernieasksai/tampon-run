import { TRACKS } from "./score.js";

const LEVEL = .47;
const LOOKAHEAD = .22;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

function pulseWave(ctx, duty) {
  const real = new Float32Array(49);
  for (let n = 1; n < real.length; n++) real[n] = 2 * Math.sin(Math.PI * n * duty) / (Math.PI * n);
  return ctx.createPeriodicWave(real, new Float32Array(real.length));
}

function drumSample(ctx, kind, seconds) {
  const rate = 22050;
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate);
  const samples = buffer.getChannelData(0);
  let shift = 0x5ad1, low = 0, previous = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    shift = (shift >>> 1) | (((shift ^ (shift >>> 1)) & 1) << 14);
    const noise = (shift & 1) * 2 - 1;
    low += .30 * (noise - low);
    let sound;
    if (kind === "kick") {
      const phase = 2 * Math.PI * (53 * t + 2.8 * (1 - Math.exp(-48 * t)));
      sound = (.88 * Math.sin(phase) + .12 * Math.sin(2 * phase)) * Math.exp(-22 * t);
    } else if (kind === "snare") {
      const body = Math.sin(2 * Math.PI * (157 * t + .55 * (1 - Math.exp(-50 * t))));
      sound = .57 * (noise - .62 * low) * Math.exp(-27 * t) + .41 * body * Math.exp(-45 * t);
    } else {
      sound = .52 * (noise - previous) * Math.exp(-25 * t);
    }
    const edge = Math.min(1, t * 900, (samples.length - i - 1) / 65);
    samples[i] = sound * edge;
    previous = noise;
  }
  return buffer;
}

export class Chiptune {
  constructor(ctx) {
    this.ctx = ctx;
    this.step = 0;
    this.mix = null;
    this.pulses = new Map(TRACKS.map(track => [track.duty, pulseWave(ctx, track.duty)]));
    const bass = Float32Array.from([0, 1, .29, .22, 0, .10, 0, .045]);
    this.bassWave = ctx.createPeriodicWave(new Float32Array(bass.length), bass);
    this.drums = {
      kick: drumSample(ctx, "kick", .20),
      snare: drumSample(ctx, "snare", .16),
      hat: drumSample(ctx, "hat", .16)
    };
  }
  reset(bar = 0) {
    this.pause();
    this.step = bar * 16;
  }
  openMix(track, now) {
    const ctx = this.ctx;
    const out = ctx.createGain(), lead = ctx.createGain(), delay = ctx.createDelay(.6);
    const echo = ctx.createBiquadFilter(), echoLevel = ctx.createGain();
    this.tickLength = 60 / (track.bpm * 4);
    this.origin = now + .025 - this.step * this.tickLength;
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(LEVEL, now + .023);
    out.connect(ctx.destination);
    lead.connect(out);
    // One dotted-eighth repeat leaves gaps around the lead and ends with this play session.
    delay.delayTime.value = this.tickLength * 3;
    echo.type = "lowpass"; echo.frequency.value = 2250;
    echoLevel.gain.value = .21;
    lead.connect(delay); delay.connect(echo); echo.connect(echoLevel); echoLevel.connect(out);
    this.mix = { out, lead, delay, echo, echoLevel };
  }
  pause() {
    if (!this.mix) return;
    const now = this.ctx.currentTime;
    // Future notes already handed to Web Audio must be replayed when the game resumes.
    this.step = Math.min(this.step, Math.max(0, Math.ceil((now - this.origin) / this.tickLength)));
    const mix = this.mix;
    this.mix = null;
    const gain = mix.out.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else { const value = gain.value; gain.cancelScheduledValues(now); gain.setValueAtTime(value, now); }
    gain.linearRampToValueAtTime(0, now + .018);
    setTimeout(() => Object.values(mix).forEach(node => node.disconnect()), 55);
  }
  duck() {
    if (!this.mix) return;
    const now = this.ctx.currentTime, gain = this.mix.out.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(LEVEL * .67, now, .012);
    gain.setTargetAtTime(LEVEL, now + .075, .065);
  }
  note(wave, pitch, when, duration, volume, bus, isLead = false) {
    const osc = this.ctx.createOscillator(), env = this.ctx.createGain();
    osc.setPeriodicWave(wave);
    osc.frequency.value = hz(pitch);
    if (isLead && duration > .23) {
      // A small pitch scoop and delayed vibrato on held notes.
      osc.detune.setValueAtTime(-16, when);
      osc.detune.linearRampToValueAtTime(0, when + .022);
      osc.detune.setValueAtTime(0, when + .14);
      for (let t = .18, sign = 1; t < duration; t += .055, sign *= -1) {
        osc.detune.linearRampToValueAtTime(6 * sign, when + t);
      }
    }
    const release = Math.min(.038, duration * .29);
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(volume, when + .005);
    env.gain.linearRampToValueAtTime(volume * .72, when + Math.min(.051, duration * .37));
    env.gain.setValueAtTime(volume * .72, when + duration - release);
    env.gain.linearRampToValueAtTime(0, when + duration);
    osc.connect(env); env.connect(bus);
    osc.onended = () => { osc.disconnect(); env.disconnect(); };
    osc.start(when); osc.stop(when + duration + .003);
  }
  drum(kind, when, volume, rate = 1) {
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = this.drums[kind]; src.playbackRate.value = rate;
    gain.gain.value = volume;
    src.connect(gain); gain.connect(this.mix.out);
    src.onended = () => { src.disconnect(); gain.disconnect(); };
    src.start(when);
  }
  playStep(track, index, when, heat) {
    const step = index % 16, bar = Math.floor(index / 16) % track.bars.length;
    const { chord, lead } = track.bars[bar];
    const tick = this.tickLength;
    when += step % 2 * track.swing * tick;
    const melody = lead[step];
    if (melody) {
      this.note(this.pulses.get(track.duty), melody.pitch, when, (melody.length - .13) * tick,
        step % 4 === 0 ? .205 : .173, this.mix.lead, true);
    }
    const bass = track.bass[step];
    if (bass !== ".") {
      const pitch = bass === "4" ? chord[0] + 12 : chord[Number(bass)];
      this.note(this.bassWave, pitch, when, (step % 4 === 0 ? 1.52 : .87) * tick, .27, this.mix.out);
    } else if ((heat > 0 && step === 11) || (heat >= 2 && step === 3) || (heat >= 3 && step === 15)) {
      this.note(this.bassWave, chord[0] + 12, when, .67 * tick, .19, this.mix.out);
    }
    const offbeat = step % 4 === 2;
    if ((offbeat && (heat > 0 || bar % 2 === 1)) || (heat >= 2 && step % 4 === 3) || (heat >= 3 && step % 4 === 1)) {
      const slot = (step + Math.floor(step / 4) + bar) % 4;
      this.note(this.pulses.get(.25), chord[track.arp[slot]] + 24, when, .61 * tick, .075, this.mix.out);
    }
    if (track.kick[step] === "x") this.drum("kick", when, .57);
    if (step === 4 || step === 12) this.drum("snare", when, .31);
    if (bar % 4 === 3 && (step === 14 || (heat >= 2 && step === 15))) {
      this.drum("snare", when, step === 14 ? .14 : .20, step === 14 ? 1.12 : 1.28);
    }
    if (step % 2 === 0) this.drum("hat", when, offbeat ? .105 : .064, offbeat && step === 14 ? 1 : 2.35);
    else if (heat >= 2 && step % 4 === 3) this.drum("hat", when, .055, 2.7);
  }
  update(night, heat) {
    const track = TRACKS[night], now = this.ctx.currentTime;
    if (!this.mix) this.openMix(track, now);
    // Stay on the audio clock across dropped animation frames without firing a burst of late notes.
    this.step = Math.max(this.step, Math.ceil((now - this.origin) / this.tickLength));
    for (let when = this.origin + this.step * this.tickLength; when < now + LOOKAHEAD; when += this.tickLength) {
      this.playStep(track, this.step++, when, heat);
    }
  }
}
