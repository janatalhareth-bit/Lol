// Pure client-side Web Audio utilities for Auto-Cut Silence & Royalty-Free Music/SFX

export interface MusicPresetMeta {
  id: 'corporate-pulse' | 'warm-tech' | 'arabic-groove' | 'soft-ambient';
  label: string;
  bpm: number;
  mood: string;
}

export const ROYALTY_FREE_MUSIC_PRESETS: MusicPresetMeta[] = [
  { id: 'corporate-pulse', label: 'إيقاع شركات احترافي (Corporate)', bpm: 112, mood: 'حماسي ونظيف' },
  { id: 'warm-tech', label: 'تقني دافئ للمنتجات (Warm Tech)', bpm: 100, mood: 'عصري وهادئ' },
  { id: 'arabic-groove', label: 'نبض شرقي عصري (Modern Arabic)', bpm: 96, mood: 'مميز للعروض' },
  { id: 'soft-ambient', label: 'خلفية ناعمة هادئة (Ambient)', bpm: 76, mood: 'مريح للشرح' },
];

export type StudioSfxId = 'whoosh' | 'pop' | 'laser' | 'bass-drop';

function writeWavString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const numFrames = samples.length;
  const buffer = new ArrayBuffer(44 + numFrames * 2);
  const view = new DataView(buffer);

  writeWavString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numFrames * 2, true);
  writeWavString(view, 8, 'WAVE');
  writeWavString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeWavString(view, 36, 'data');
  view.setUint32(40, numFrames * 2, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode audio'));
    reader.readAsDataURL(blob);
  });
}

export async function autoCutSilenceWav(
  dataUrl: string,
  thresholdDb = -34,
  minSilenceSec = 0.42
): Promise<{
  wavDataUrl: string;
  originalSec: number;
  trimmedSec: number;
  cutsCount: number;
}> {
  const ctx = new AudioContext();
  try {
    const resp = await fetch(dataUrl);
    const arrayBuf = await resp.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf);
    const sr = audioBuf.sampleRate;
    const ch0 = audioBuf.getChannelData(0);
    const mono = new Float32Array(ch0.length);
    if (audioBuf.numberOfChannels > 1) {
      const ch1 = audioBuf.getChannelData(1);
      for (let i = 0; i < ch0.length; i++) mono[i] = (ch0[i] + ch1[i]) * 0.5;
    } else {
      mono.set(ch0);
    }

    const winSize = Math.max(1, Math.floor(sr * 0.02)); // 20ms RMS window
    const threshAmp = Math.pow(10, thresholdDb / 20);
    const minSilentWins = Math.max(2, Math.floor(minSilenceSec / 0.02));
    const padWins = 4; // Keep ~80ms natural tail/attack

    const totalWins = Math.ceil(mono.length / winSize);
    const active = new Uint8Array(totalWins);
    for (let w = 0; w < totalWins; w++) {
      const start = w * winSize;
      const end = Math.min(mono.length, start + winSize);
      let sumSq = 0;
      for (let i = start; i < end; i++) sumSq += mono[i] * mono[i];
      const rms = Math.sqrt(sumSq / Math.max(1, end - start));
      if (rms >= threshAmp) {
        const pStart = Math.max(0, w - padWins);
        const pEnd = Math.min(totalWins - 1, w + padWins);
        for (let k = pStart; k <= pEnd; k++) active[k] = 1;
      }
    }

    // Collect kept segments, ignoring tiny silent gaps shorter than minSilentWins
    const keepRanges: [number, number][] = [];
    let i = 0;
    let cutsCount = 0;
    while (i < totalWins) {
      if (active[i] === 1) {
        const segStart = i;
        while (i < totalWins) {
          if (active[i] === 1) {
            i++;
            continue;
          }
          // Check gap length
          let gEnd = i;
          while (gEnd < totalWins && active[gEnd] === 0) gEnd++;
          if (gEnd - i < minSilentWins && gEnd < totalWins) {
            i = gEnd;
            continue;
          }
          break;
        }
        keepRanges.push([segStart * winSize, Math.min(mono.length, i * winSize)]);
        if (i < totalWins) cutsCount++;
      } else {
        i++;
      }
    }

    if (keepRanges.length === 0) {
      return {
        wavDataUrl: dataUrl,
        originalSec: audioBuf.duration,
        trimmedSec: audioBuf.duration,
        cutsCount: 0,
      };
    }

    const totalSamples = keepRanges.reduce((acc, [a, b]) => acc + (b - a), 0);
    const out = new Float32Array(totalSamples);
    const fadeLen = Math.min(Math.floor(sr * 0.008), 320);
    let cursor = 0;
    for (const [a, b] of keepRanges) {
      const len = b - a;
      for (let k = 0; k < len; k++) {
        let s = mono[a + k];
        if (k < fadeLen) s *= k / fadeLen;
        else if (k >= len - fadeLen) s *= (len - k) / fadeLen;
        out[cursor + k] = s;
      }
      cursor += len;
    }

    const wavBlob = encodeMonoWav(out, sr);
    const wavDataUrl = await blobToDataUrl(wavBlob);
    return {
      wavDataUrl,
      originalSec: audioBuf.duration,
      trimmedSec: out.length / sr,
      cutsCount,
    };
  } finally {
    void ctx.close();
  }
}

export async function generateRoyaltyFreeTrackWav(
  presetId: MusicPresetMeta['id'],
  durationSec = 18
): Promise<string> {
  const sr = 22050;
  const total = Math.floor(sr * durationSec);
  const out = new Float32Array(total);
  const meta = ROYALTY_FREE_MUSIC_PRESETS.find((p) => p.id === presetId) || ROYALTY_FREE_MUSIC_PRESETS[0];
  const beatSec = 60 / meta.bpm;

  // Musical scales (Hz)
  const scale =
    presetId === 'arabic-groove'
      ? [220, 233.08, 277.18, 293.66, 329.63, 349.23, 415.3, 440] // Hijaz feel
      : presetId === 'corporate-pulse'
        ? [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]
        : presetId === 'warm-tech'
          ? [196.0, 220.0, 261.63, 293.66, 329.63, 392.0]
          : [174.61, 220.0, 261.63, 329.63];

  const chords = [
    [scale[0], scale[2], scale[4] || scale[1]],
    [scale[1], scale[3] || scale[0], scale[0] * 2],
    [scale[2], scale[0] * 2, scale[4] || scale[1]],
    [scale[0], scale[3] || scale[2], scale[2]],
  ];

  for (let i = 0; i < total; i++) {
    const t = i / sr;
    const beatIdx = Math.floor(t / beatSec);
    const beatPhase = (t % beatSec) / beatSec;
    const barIdx = Math.floor(beatIdx / 4) % chords.length;
    const chord = chords[barIdx];

    // Warm pad
    let sample = 0;
    for (let c = 0; c < chord.length; c++) {
      const f = chord[c] * (presetId === 'soft-ambient' ? 0.5 : 0.5);
      sample += Math.sin(2 * Math.PI * f * t + c * 0.4) * 0.085;
    }

    // Gentle kick pulse (skip on soft ambient)
    if (presetId !== 'soft-ambient') {
      const kickEnv = Math.exp(-beatPhase * 14);
      const kickFreq = 52 + 80 * Math.exp(-beatPhase * 28);
      sample += Math.sin(2 * Math.PI * kickFreq * (t % beatSec)) * kickEnv * (presetId === 'corporate-pulse' ? 0.24 : 0.16);
    }

    // Pluck arpeggio
    const subStep = Math.floor(t / (beatSec / 2));
    const subPhase = (t % (beatSec / 2)) / (beatSec / 2);
    const noteFreq = scale[subStep % scale.length];
    const arpEnv = Math.exp(-subPhase * (presetId === 'soft-ambient' ? 4.5 : 9));
    sample += Math.sin(2 * Math.PI * noteFreq * t) * arpEnv * (presetId === 'soft-ambient' ? 0.06 : 0.09);

    // Master fade-in / fade-out
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, (durationSec - t) / 1.2);
    out[i] = Math.max(-0.92, Math.min(0.92, sample * fadeIn * fadeOut));
  }

  return blobToDataUrl(encodeMonoWav(out, sr));
}

export function playStudioSfx(id: StudioSfxId): void {
  const ctx = new AudioContext();
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0.28;
  master.connect(ctx.destination);

  if (id === 'pop') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.09);
    g.gain.setValueAtTime(1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.12);
  } else if (id === 'laser') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.22);
    g.gain.setValueAtTime(0.6, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.26);
  } else if (id === 'bass-drop') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.65);
    g.gain.setValueAtTime(1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.72);
  } else {
    // Whoosh (bandpass filtered noise sweep)
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 0.22);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.42);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(1, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(now);
  }

  window.setTimeout(() => {
    void ctx.close();
  }, 900);
}
