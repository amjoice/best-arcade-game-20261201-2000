// All sound is synthesized with WebAudio: no audio files, no network.
// The context starts on the first key or click, as browsers require.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted: () => muted,
    shoot() { tone(880, 0.07, 'square', 0.10, 420); },
    hit() { tone(220, 0.08, 'sawtooth', 0.14, 110); },
    explode(big) {
      noise(big ? 0.5 : 0.22, big ? 0.5 : 0.3);
      tone(big ? 90 : 140, big ? 0.5 : 0.25, 'triangle', 0.3, 40);
    },
    pickup() { tone(660, 0.09, 'sine', 0.18, 990); },
    graze() { tone(1320, 0.05, 'sine', 0.07, 1760); },
    hurt() { tone(180, 0.3, 'sawtooth', 0.3, 60); noise(0.25, 0.3); },
    bomb() { noise(0.7, 0.6); tone(70, 0.7, 'triangle', 0.4, 30); },
    wave() { tone(440, 0.12, 'triangle', 0.2); setTimeout(() => tone(660, 0.14, 'triangle', 0.2), 90); },
    over() { tone(330, 0.2, 'triangle', 0.25, 220); setTimeout(() => tone(220, 0.35, 'triangle', 0.25, 110), 180); },
  };
}
