import type { AppSettings } from './api'

let audioCtx: AudioContext | null = null
let enabled = true
let volume = 0.5

export function configureSound(settings: Pick<AppSettings, 'typingSound' | 'typingSoundVolume'>): void {
  enabled = settings.typingSound
  volume = settings.typingSoundVolume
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

/**
 * 用 WebAudio 合成机械键盘“嗒”声，无需音频文件。
 * 每次按键随机微调频率，避免机械重复感。
 */
export function playKeystroke(): void {
  if (!enabled) return
  const ctx = getCtx()
  const now = ctx.currentTime

  // 高频“咔”部分
  const osc1 = ctx.createOscillator()
  const gain1 = ctx.createGain()
  osc1.type = 'square'
  osc1.frequency.setValueAtTime(1800 + Math.random() * 600, now)
  gain1.gain.setValueAtTime(0.08 * volume, now)
  gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.025)
  osc1.connect(gain1).connect(ctx.destination)
  osc1.start(now)
  osc1.stop(now + 0.03)

  // 低频“嗒”部分
  const osc2 = ctx.createOscillator()
  const gain2 = ctx.createGain()
  osc2.type = 'triangle'
  osc2.frequency.setValueAtTime(180 + Math.random() * 60, now)
  gain2.gain.setValueAtTime(0.12 * volume, now)
  gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.05)
  osc2.connect(gain2).connect(ctx.destination)
  osc2.start(now)
  osc2.stop(now + 0.06)
}
