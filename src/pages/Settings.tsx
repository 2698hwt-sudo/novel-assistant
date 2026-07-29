import { useSettingsStore } from '../stores/settings'

export default function Settings() {
  const { settings, update } = useSettingsStore()

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-xl font-bold">设置</h1>

        <Section title="外观">
          <Field label="主题">
            <select
              className="input"
              value={settings.theme}
              onChange={(e) => update({ theme: e.target.value as 'light' | 'dark' | 'system' })}
            >
              <option value="dark">深色</option>
              <option value="light">浅色</option>
              <option value="system">跟随系统</option>
            </select>
          </Field>
          <Field label="正文字体">
            <select
              className="input"
              value={settings.fontFamily}
              onChange={(e) => update({ fontFamily: e.target.value })}
            >
              <option value="Noto Serif SC">思源宋体（衬线）</option>
              <option value="Noto Sans SC">思源黑体（无衬线）</option>
              <option value="Georgia">Georgia</option>
              <option value="system-ui">系统默认</option>
            </select>
          </Field>
          <Field label={`字号 (${settings.fontSize}px)`}>
            <input
              type="range"
              min={12}
              max={24}
              value={settings.fontSize}
              onChange={(e) => update({ fontSize: Number(e.target.value) })}
              className="w-full"
            />
          </Field>
          <Field label={`行高 (${settings.lineHeight})`}>
            <input
              type="range"
              min={1.4}
              max={2.4}
              step={0.1}
              value={settings.lineHeight}
              onChange={(e) => update({ lineHeight: Number(e.target.value) })}
              className="w-full"
            />
          </Field>
        </Section>

        <Section title="打字音效">
          <Field label="启用键盘音效">
            <input
              type="checkbox"
              checked={settings.typingSound}
              onChange={(e) => update({ typingSound: e.target.checked })}
            />
          </Field>
          <Field label={`音量 (${Math.round(settings.typingSoundVolume * 100)}%)`}>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.typingSoundVolume}
              onChange={(e) => update({ typingSoundVolume: Number(e.target.value) })}
              className="w-full"
            />
          </Field>
        </Section>

        <Section title="AI 助手（DeepSeek）">
          <Field label="API Key">
            <input
              type="password"
              className="input"
              placeholder="sk-..."
              value={settings.deepseekApiKey}
              onChange={(e) => update({ deepseekApiKey: e.target.value })}
            />
          </Field>
          <Field label="模型">
            <select
              className="input"
              value={settings.deepseekModel}
              onChange={(e) => update({ deepseekModel: e.target.value })}
            >
              <option value="deepseek-chat">deepseek-chat（通用，便宜）</option>
              <option value="deepseek-reasoner">deepseek-reasoner（推理强）</option>
            </select>
          </Field>
          <p className="text-xs text-fg-mute">
            获取 Key：前往 platform.deepseek.com 创建。数据仅本地存储，不会上传。
          </p>
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h2 className="mb-4 text-sm font-semibold text-fg-soft">{title}</h2>
      <div className="space-y-4">{children}</div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label className="text-sm text-fg-soft">{label}</label>
      <div className="flex-1">{children}</div>
    </div>
  )
}
