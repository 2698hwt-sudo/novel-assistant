import type { AppSettings } from './api'

export type KeySoundStyle =
  | 'blue'    // 青轴：清脆咔哒声
  | 'red'     // 红轴：低沉闷响，线性轴
  | 'typewriter' // 打字机：复古金属声+回车响
  | 'membranous' // 薄膜：软糯廉价感
  | 'silent'  // 静音：几乎无声

let audioCtx: AudioContext | null = null
let enabled = true
let volume = 0.5
let style: KeySoundStyle = 'blue'

export function configureSound(settings: Pick<AppSettings, 'typingSound' | 'typingSoundVolume' | 'typingSoundStyle'>): void {
  enabled = settings.typingSound
  volume = settings.typingSoundVolume
  style = (settings.typingSoundStyle as KeySoundStyle) || 'blue'
}

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext()
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume()
  }
  return audioCtx
}

/** 辅助：快速构建一个「咔」或「嗒」的短促衰减包络音 */
function makeClick(
  ctx: AudioContext,
  now: number,
  opts: {
    freq: number           // 中心频率
    freqJitter?: number    // 频率随机浮动量
    detune?: number        // 固定音高偏移 (cent)
    type?: OscillatorType  // 振荡器类型
    gain?: number          // 基础音量（0-1）
    attack?: number        // 起音时间 (s)
    decay?: number         // 衰减时间 (s)
    highpass?: number      // 高通截止
    lowpass?: number       // 低通截止
  },
): void {
  const freqJitter = opts.freqJitter ?? 0
  const type = opts.type ?? 'square'
  const g = opts.gain ?? 0.1
  const attack = opts.attack ?? 0.0001
  const decay = opts.decay ?? 0.03

  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(opts.freq + (Math.random() - 0.5) * freqJitter, now)
  if (opts.detune) osc.detune.setValueAtTime(opts.detune, now)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(g * volume, now + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay)

  let node: AudioNode = osc
  if (opts.highpass) {
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = opts.highpass
    node = node.connect(hp)
  }
  if (opts.lowpass) {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = opts.lowpass
    node = node.connect(lp)
  }
  node.connect(gain).connect(ctx.destination)
  osc.start(now)
  osc.stop(now + attack + decay + 0.01)
}

/** 辅助：加一层短噪声（树脂/金属质感） */
function makeNoise(
  ctx: AudioContext,
  now: number,
  opts: {
    gain?: number
    duration?: number
    highpass?: number
    lowpass?: number
    decayShape?: 'exp' | 'lin'
  },
): void {
  const g = opts.gain ?? 0.05
  const dur = opts.duration ?? 0.04

  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * dur))
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1)
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer

  let node: AudioNode = src
  if (opts.highpass) {
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = opts.highpass
    node = node.connect(hp)
  }
  if (opts.lowpass) {
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = opts.lowpass
    node = node.connect(lp)
  }

  const gain = ctx.createGain()
  if (opts.decayShape === 'lin') {
    gain.gain.setValueAtTime(g * volume, now)
    gain.gain.linearRampToValueAtTime(0.0001, now + dur)
  } else {
    gain.gain.setValueAtTime(g * volume, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur)
  }
  node.connect(gain).connect(ctx.destination)
  src.start(now)
  src.stop(now + dur + 0.01)
}

/** 青轴：经典「咔哒」两段声——上塑料壳先响，随后轴体金属片弹开 */
function playBlue(ctx: AudioContext, now: number): void {
  // 高频咔（树脂键帽撞击）
  makeClick(ctx, now, {
    freq: 3200, freqJitter: 800,
    type: 'triangle', gain: 0.12,
    attack: 0.0003, decay: 0.018,
    highpass: 1500,
  })
  // 咔的脆感：高频噪声
  makeNoise(ctx, now, {
    gain: 0.06, duration: 0.02,
    highpass: 3500, lowpass: 8000,
  })
  // 稍后的「哒」（轴体触发簧片）
  makeClick(ctx, now + 0.008, {
    freq: 1200, freqJitter: 300,
    type: 'square', gain: 0.09,
    decay: 0.03,
    highpass: 600, lowpass: 3000,
  })
  // 金属感尾音
  makeNoise(ctx, now + 0.006, {
    gain: 0.03, duration: 0.03,
    highpass: 2000, lowpass: 5000, decayShape: 'lin',
  })
}

/** 红轴（线性轴）：没有咔哒，只有闷闷的触底声 */
function playRed(ctx: AudioContext, now: number): void {
  makeClick(ctx, now, {
    freq: 220, freqJitter: 60,
    type: 'sine', gain: 0.22,
    attack: 0.001, decay: 0.05,
    lowpass: 800,
  })
  makeClick(ctx, now + 0.002, {
    freq: 600, freqJitter: 200,
    type: 'triangle', gain: 0.08,
    decay: 0.025,
    lowpass: 1200,
  })
  makeNoise(ctx, now, {
    gain: 0.04, duration: 0.035,
    lowpass: 900,
  })
}

/** 打字机：金属质感 + 高频叮 */
function playTypewriter(ctx: AudioContext, now: number): void {
  // 金属敲击底
  makeClick(ctx, now, {
    freq: 900, freqJitter: 200,
    type: 'triangle', gain: 0.14,
    decay: 0.04,
    highpass: 400, lowpass: 2500,
  })
  makeClick(ctx, now + 0.005, {
    freq: 1800, freqJitter: 400,
    type: 'sine', gain: 0.06,
    decay: 0.05,
  })
  makeNoise(ctx, now, {
    gain: 0.05, duration: 0.05,
    highpass: 1200, lowpass: 4000, decayShape: 'lin',
  })
}

/** 薄膜键盘：又闷又软，几乎只有橡胶垫接触声 */
function playMembranous(ctx: AudioContext, now: number): void {
  makeClick(ctx, now, {
    freq: 180, freqJitter: 30,
    type: 'sine', gain: 0.18,
    attack: 0.003, decay: 0.06,
    lowpass: 500,
  })
  makeNoise(ctx, now, {
    gain: 0.025, duration: 0.04,
    lowpass: 400, decayShape: 'lin',
  })
}

/** 主入口 */
export function playKeystroke(): void {
  if (!enabled) return
  if (style === 'silent') return
  const ctx = getCtx()
  const now = ctx.currentTime

  switch (style) {
    case 'blue':       return playBlue(ctx, now)
    case 'red':        return playRed(ctx, now)
    case 'typewriter': return playTypewriter(ctx, now)
    case 'membranous': return playMembranous(ctx, now)
  }
}

/** 预览按钮用：播放一下指定风格（忽略 enabled/volume，用 100% 音量演示） */
export function previewSound(s: KeySoundStyle): void {
  if (s === 'silent') return
  const ctx = getCtx()
  const now = ctx.currentTime
  const savedVol = volume
  volume = 0.7

  switch (s) {
    case 'blue':       playBlue(ctx, now); break
    case 'red':        playRed(ctx, now); break
    case 'typewriter': playTypewriter(ctx, now); break
    case 'membranous': playMembranous(ctx, now); break
  }
  // 一秒钟后恢复原音量（确保衰减完）
  setTimeout(() => { volume = savedVol }, 300)
}

export const KEY_SOUND_LABELS: Record<KeySoundStyle, string> = {
  blue: '青轴（清脆咔哒）',
  red: '红轴（线性闷响）',
  typewriter: '打字机（复古金属）',
  membranous: '薄膜（软糯）',
  silent: '静音',
}
