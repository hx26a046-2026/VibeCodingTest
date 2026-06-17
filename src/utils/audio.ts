// Web Audio API Synthesizer for high-craftsmanship retro casino sound effects
// 100% self-contained, no external MP3 dependencies, instant playback

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

// Low-volume compressor node for pleasant output
function createSoundChain(ctx: AudioContext): { osc: OscillatorNode; gain: GainNode; filter?: BiquadFilterNode } {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  return { osc, gain };
}

export function playDealCardSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  try {
    const { osc, gain } = createSoundChain(ctx);
    
    // Card Swish Simulation (combines high-pass filtered white noise or rapid frequency decay)
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch (e) {
    console.error('Audio failed: ', e);
  }
}

export function playChipsSound(intensity: 'small' | 'large' = 'small') {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  try {
    // Generate plastic chip clicking sounds (double click effect)
    const playChipClick = (delay: number, pitchMultiplier = 1.0) => {
      const { osc, gain } = createSoundChain(ctx);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200 * pitchMultiplier, ctx.currentTime + delay);
      osc.frequency.exponentialRampToValueAtTime(1600 * pitchMultiplier, ctx.currentTime + delay + 0.04);
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.05);
      
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.06);
    };

    playChipClick(0, 1.0);
    playChipClick(0.03, 1.15);
    
    if (intensity === 'large') {
      playChipClick(0.08, 0.9);
      playChipClick(0.11, 1.25);
    }
  } catch (e) {
    console.error('Audio failed: ', e);
  }
}

export function playCheckSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  try {
    // Double tap on wood felt sound
    const tap = (delay: number) => {
      const { osc, gain } = createSoundChain(ctx);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(100, ctx.currentTime + delay);
      osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + delay + 0.05);
      
      gain.gain.setValueAtTime(0.15, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.06);
      
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.07);
    };

    tap(0);
    tap(0.1);
  } catch (e) {
    console.error('Audio failed: ', e);
  }
}

export function playFoldSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  try {
    const { osc, gain } = createSoundChain(ctx);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.25);
    
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch (e) {
    console.error('Audio failed: ', e);
  }
}

export function playWinSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  try {
    // Elegant arpeggio chime (C4 -> E4 -> G4 -> C5)
    const notes = [261.63, 329.63, 392.00, 523.25];
    notes.forEach((freq, index) => {
      const { osc, gain } = createSoundChain(ctx);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.1);
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime + index * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + index * 0.1 + 0.4);
      
      osc.start(ctx.currentTime + index * 0.1);
      osc.stop(ctx.currentTime + index * 0.1 + 0.5);
    });
  } catch (e) {
    console.error('Audio failed: ', e);
  }
}

// Audio initialization triggers upon user click (safety bypass for active browser gesture block)
export function initAudioOnUserInteraction() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume();
  }
}
