import { useEffect, useRef, useState } from 'react'

type TimerMode = 'free' | 'pomodoro'
type TimerState = 'idle' | 'running' | 'paused' | 'done'

interface Props {
  onTick?: (elapsedSec: number) => void
}

const POMODORO_DURATION = 25 * 60 // 25 分钟

export default function TypingTimer({ onTick }: Props) {
  const [mode, setMode] = useState<TimerMode>('free')
  const [state, setState] = useState<TimerState>('idle')
  const [elapsed, setElapsed] = useState(0) // 自由模式累计秒数；番茄模式倒计时剩余秒数
  const [sessionCount, setSessionCount] = useState(0)
  const intRef = useRef<number | null>(null)

  // 计时循环
  useEffect(() => {
    if (state !== 'running') return
    intRef.current = window.setInterval(() => {
      setElapsed((prev) => {
        if (mode === 'pomodoro') {
          if (prev <= 1) {
            // 番茄完成
            window.clearInterval(intRef.current!)
            setState('done')
            setSessionCount((c) => c + 1)
            // 通知提示（用原生 Notification，Electron 支持）
            try {
              new Notification('🍅 番茄完成！', {
                body: '专注 25 分钟结束，休息一下眼睛吧～',
              })
            } catch {
              /* 忽略通知权限问题 */
            }
            return 0
          }
          return prev - 1
        }
        // 自由模式：累加
        return prev + 1
      })
    }, 1000)
    return () => {
      if (intRef.current) window.clearInterval(intRef.current)
    }
  }, [state, mode])

  // 通知 onTick（用于外部统计速度等）
  useEffect(() => {
    onTick?.(mode === 'pomodoro' ? POMODORO_DURATION - elapsed : elapsed)
  }, [elapsed, mode, onTick])

  const start = () => {
    if (mode === 'pomodoro' && (state === 'idle' || state === 'done')) {
      setElapsed(POMODORO_DURATION)
    }
    setState('running')
  }
  const pause = () => setState('paused')
  const resume = () => setState('running')
  const reset = () => {
    setState('idle')
    setElapsed(0)
  }
  const switchMode = (m: TimerMode) => {
    setMode(m)
    setState('idle')
    setElapsed(0)
  }

  // 显示秒数 → mm:ss
  const fmt = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  // 番茄进度百分比
  const pomodoroPct =
    mode === 'pomodoro'
      ? state === 'idle'
        ? 0
        : Math.round(((POMODORO_DURATION - elapsed) / POMODORO_DURATION) * 100)
      : 0

  return (
    <div
      className="flex items-center gap-3 rounded-xl px-3 py-1.5"
      style={{
        background: 'rgb(var(--bg-soft))',
        border: '1px solid rgb(var(--border))',
      }}
    >
      {/* 模式切换 */}
      <div className="flex gap-0.5 rounded-lg p-0.5" style={{ background: 'rgb(var(--bg))' }}>
        <ModeBtn active={mode === 'free'} onClick={() => switchMode('free')}>
          自由
        </ModeBtn>
        <ModeBtn active={mode === 'pomodoro'} onClick={() => switchMode('pomodoro')}>
          🍅 番茄
        </ModeBtn>
      </div>

      {/* 时间显示 */}
      <div className="flex flex-col items-center leading-none">
        <span
          className="font-mono text-lg font-bold tabular-nums"
          style={{
            color:
              state === 'running'
                ? 'rgb(var(--accent))'
                : state === 'done'
                ? '#22a06b'
                : 'rgb(var(--fg-soft))',
          }}
        >
          {mode === 'pomodoro' ? fmt(elapsed) : fmt(elapsed)}
        </span>
        {mode === 'pomodoro' && state !== 'idle' && (
          <span className="text-[9px]" style={{ color: 'rgb(var(--fg-mute))' }}>
            {state === 'done' ? '已完成 🎉' : `${pomodoroPct}%`}
          </span>
        )}
      </div>

      {/* 控制按钮 */}
      <div className="flex items-center gap-1">
        {state === 'idle' && (
          <CtrlBtn onClick={start} title="开始">
            ▶
          </CtrlBtn>
        )}
        {state === 'running' && (
          <CtrlBtn onClick={pause} title="暂停">
            ⏸
          </CtrlBtn>
        )}
        {state === 'paused' && (
          <CtrlBtn onClick={resume} title="继续">
            ▶
          </CtrlBtn>
        )}
        {(state === 'running' || state === 'paused' || state === 'done') && (
          <CtrlBtn onClick={reset} title="重置" small>
            ↺
          </CtrlBtn>
        )}
      </div>

      {/* 番茄完成计数 */}
      {mode === 'pomodoro' && sessionCount > 0 && (
        <span className="text-[10px]" style={{ color: 'rgb(var(--fg-mute))' }}>
          今日 🍅×{sessionCount}
        </span>
      )}
    </div>
  )
}

function ModeBtn({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      className="rounded-md px-2 py-1 text-[11px] font-medium transition-all"
      style={{
        background: active ? 'rgb(var(--accent))' : 'transparent',
        color: active ? '#fff' : 'rgb(var(--fg-mute))',
      }}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function CtrlBtn({
  onClick,
  title,
  children,
  small,
}: {
  onClick: () => void
  title: string
  children: React.ReactNode
  small?: boolean
}) {
  return (
    <button
      className="flex items-center justify-center rounded-md transition-all hover:bg-[rgb(var(--bg-hover))]"
      style={{
        width: small ? 22 : 26,
        height: small ? 22 : 26,
        color: 'rgb(var(--fg-soft))',
        border: '1px solid rgb(var(--border))',
      }}
      onClick={onClick}
      title={title}
    >
      {children}
    </button>
  )
}
