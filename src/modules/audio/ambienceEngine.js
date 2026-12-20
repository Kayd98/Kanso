const BUFFER_SECONDS = 6;

function applySeamlessLoopFade(channel, fadeSamples = 2048) {
  const len = channel.length;
  const safeFade = Math.min(fadeSamples, Math.floor(len / 4));
  for (let i = 0; i < safeFade; i++) {
    const t = i / safeFade;
    const head = channel[i];
    const tail = channel[len - safeFade + i];
    const blended = head * t + tail * (1 - t);
    channel[i] = blended;
  }
}

function createBrownNoiseBuffer(ctx) {
  const length = ctx.sampleRate * BUFFER_SECONDS;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.1;
    }
    applySeamlessLoopFade(data);
  }

  return buffer;
}

function createPinkNoiseBuffer(ctx) {
  const length = ctx.sampleRate * BUFFER_SECONDS;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    applySeamlessLoopFade(data);
  }

  return buffer;
}

function createBrownNoiseTrack(ctx, brownBuffer, destination) {
  const source = ctx.createBufferSource();
  source.buffer = brownBuffer;
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  filter.Q.value = 0.7;

  const trackGain = ctx.createGain();
  trackGain.gain.value = 0.0001;

  source.connect(filter);
  filter.connect(trackGain);
  trackGain.connect(destination);
  source.start();

  return {
    targetGain: 0.62,
    gainNode: trackGain,
    dispose: () => {
      try {
        source.stop();
        source.disconnect();
        filter.disconnect();
        trackGain.disconnect();
      } catch {
        // Ignorar si ya fue liberado
      }
    },
  };
}

function createSoftRainTrack(ctx, pinkBuffer, destination) {
  const source = ctx.createBufferSource();
  source.buffer = pinkBuffer;
  source.loop = true;

  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 280;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 2400;
  lowpass.Q.value = 0.6;

  // Modulación muy lenta en el brillo de la lluvia
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 240;
  lfo.connect(lfoGain);
  lfoGain.connect(lowpass.frequency);

  const trackGain = ctx.createGain();
  trackGain.gain.value = 0.0001;

  source.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(trackGain);
  trackGain.connect(destination);

  source.start();
  lfo.start();

  // Micro-gotas suaves aleatorias sobre el lecho de lluvia
  let disposed = false;
  let dropTimeout = null;

  const scheduleDrop = () => {
    if (disposed) return;
    const delayMs = 260 + Math.random() * 680;
    dropTimeout = window.setTimeout(() => {
      if (disposed || ctx.state !== 'running') {
        scheduleDrop();
        return;
      }

      const now = ctx.currentTime;
      const dropOsc = ctx.createOscillator();
      const dropFilter = ctx.createBiquadFilter();
      const dropGain = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      dropOsc.type = 'sine';
      const freq = 1900 + Math.random() * 1500;
      dropOsc.frequency.setValueAtTime(freq, now);
      dropOsc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.045);

      dropFilter.type = 'bandpass';
      dropFilter.frequency.value = freq;
      dropFilter.Q.value = 3.2;

      dropGain.gain.setValueAtTime(0.0001, now);
      dropGain.gain.linearRampToValueAtTime(0.018 + Math.random() * 0.014, now + 0.006);
      dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      dropOsc.connect(dropFilter);
      dropFilter.connect(dropGain);

      if (panner) {
        panner.pan.value = Math.random() * 1.4 - 0.7;
        dropGain.connect(panner);
        panner.connect(trackGain);
      } else {
        dropGain.connect(trackGain);
      }

      dropOsc.start(now);
      dropOsc.stop(now + 0.06);
      scheduleDrop();
    }, delayMs);
  };

  scheduleDrop();

  return {
    targetGain: 0.48,
    gainNode: trackGain,
    dispose: () => {
      disposed = true;
      if (dropTimeout) window.clearTimeout(dropTimeout);
      try {
        source.stop();
        lfo.stop();
        source.disconnect();
        lfo.disconnect();
        lfoGain.disconnect();
        highpass.disconnect();
        lowpass.disconnect();
        trackGain.disconnect();
      } catch {
        // Ignorar
      }
    },
  };
}

function createSubtleWindTrack(ctx, pinkBuffer, destination) {
  const source = ctx.createBufferSource();
  source.buffer = pinkBuffer;
  source.loop = true;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.value = 360;
  bandpass.Q.value = 1.65;

  // Dos LFOs desincronizados para una brisa orgánica sin patrón mecánico
  const lfo1 = ctx.createOscillator();
  lfo1.type = 'sine';
  lfo1.frequency.value = 0.06;
  const lfo1Gain = ctx.createGain();
  lfo1Gain.gain.value = 130;
  lfo1.connect(lfo1Gain);
  lfo1Gain.connect(bandpass.frequency);

  const lfo2 = ctx.createOscillator();
  lfo2.type = 'sine';
  lfo2.frequency.value = 0.11;
  const lfo2Gain = ctx.createGain();
  lfo2Gain.gain.value = 65;
  lfo2.connect(lfo2Gain);
  lfo2Gain.connect(bandpass.frequency);

  const breathGain = ctx.createGain();
  breathGain.gain.value = 0.78;
  const lfoBreath = ctx.createOscillator();
  lfoBreath.type = 'sine';
  lfoBreath.frequency.value = 0.08;
  const lfoBreathGain = ctx.createGain();
  lfoBreathGain.gain.value = 0.2;
  lfoBreath.connect(lfoBreathGain);
  lfoBreathGain.connect(breathGain.gain);

  const trackGain = ctx.createGain();
  trackGain.gain.value = 0.0001;

  source.connect(bandpass);
  bandpass.connect(breathGain);
  breathGain.connect(trackGain);
  trackGain.connect(destination);

  source.start();
  lfo1.start();
  lfo2.start();
  lfoBreath.start();

  return {
    targetGain: 0.68,
    gainNode: trackGain,
    dispose: () => {
      try {
        source.stop();
        lfo1.stop();
        lfo2.stop();
        lfoBreath.stop();
        source.disconnect();
        lfo1.disconnect();
        lfo2.disconnect();
        lfoBreath.disconnect();
        lfo1Gain.disconnect();
        lfo2Gain.disconnect();
        lfoBreathGain.disconnect();
        bandpass.disconnect();
        breathGain.disconnect();
        trackGain.disconnect();
      } catch {
        // Ignorar
      }
    },
  };
}

class AmbienceEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.limiter = null;
    this.brownBuffer = null;
    this.pinkBuffer = null;

    this.currentAmbienceId = null;
    this.activeTrack = null;
    this.fadingTracks = new Set();
    this.lastParams = {
      ambience: 'brown-noise',
      muted: false,
      volume: 0.55,
      isRunning: false,
      isCheckInOpen: false,
    };
  }

  ensureGraph() {
    if (this.ctx) return true;
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 18;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.01;
    limiter.release.value = 0.2;

    masterGain.connect(limiter);
    limiter.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.limiter = limiter;
    this.brownBuffer = createBrownNoiseBuffer(ctx);
    this.pinkBuffer = createPinkNoiseBuffer(ctx);
    return true;
  }

  unlock() {
    if (!this.ensureGraph()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        this.applyParams();
      }).catch(() => {});
    } else {
      this.applyParams();
    }
  }

  sync(params) {
    this.lastParams = { ...this.lastParams, ...params };
    if (!this.ctx) return;
    this.applyParams();
  }

  applyParams() {
    if (!this.ctx || !this.masterGain) return;

    const { ambience, muted, volume, isRunning, isCheckInOpen } = this.lastParams;
    const now = this.ctx.currentTime;

    const stateFactor = isCheckInOpen ? 0.25 : isRunning ? 1.0 : 0.62;
    const isSilent = muted || ambience === 'silence' || volume <= 0.001;
    const targetMaster = isSilent ? 0 : Math.min(1, volume) * stateFactor;

    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.28);

    if (ambience !== this.currentAmbienceId) {
      this.switchTrack(ambience);
    }
  }

  switchTrack(nextAmbience) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;

    // Desvanecer suavemente la pista anterior
    if (this.activeTrack) {
      const oldTrack = this.activeTrack;
      this.fadingTracks.add(oldTrack);
      oldTrack.gainNode.gain.setTargetAtTime(0.0001, now, 0.22);
      window.setTimeout(() => {
        oldTrack.dispose();
        this.fadingTracks.delete(oldTrack);
      }, 1150);
      this.activeTrack = null;
    }

    this.currentAmbienceId = nextAmbience;
    if (nextAmbience === 'silence') return;

    let newTrack = null;
    if (nextAmbience === 'brown-noise') {
      newTrack = createBrownNoiseTrack(ctx, this.brownBuffer, this.masterGain);
    } else if (nextAmbience === 'soft-rain') {
      newTrack = createSoftRainTrack(ctx, this.pinkBuffer, this.masterGain);
    } else if (nextAmbience === 'subtle-wind') {
      newTrack = createSubtleWindTrack(ctx, this.pinkBuffer, this.masterGain);
    }

    if (newTrack) {
      newTrack.gainNode.gain.setValueAtTime(0.0001, now);
      newTrack.gainNode.gain.setTargetAtTime(newTrack.targetGain, now, 0.3);
      this.activeTrack = newTrack;
    }
  }

  playBlockCompleteChime(muted) {
    if (muted || !this.ctx || this.ctx.state !== 'running') return;

    const notes = [440, 554.37];
    notes.forEach((freq, idx) => {
      const start = this.ctx.currentTime + idx * 0.16;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);

      osc.connect(gain);
      gain.connect(this.limiter || this.ctx.destination);

      osc.start(start);
      osc.stop(start + 0.7);
    });
  }

  dispose() {
    if (this.activeTrack) {
      this.activeTrack.dispose();
      this.activeTrack = null;
    }
    this.fadingTracks.forEach((track) => track.dispose());
    this.fadingTracks.clear();

    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const ambienceEngine = new AmbienceEngine();
