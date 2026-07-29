import type { IpcMain } from 'electron'
import { getSettings } from './settings'

async function chatCompletion(
  messages: { role: string; content: string }[],
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  const settings = getSettings()
  if (!settings.deepseekApiKey) {
    throw new Error('未配置 DeepSeek API Key，请在设置中填写')
  }
  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.deepseekApiKey}`
    },
    body: JSON.stringify({
      model: settings.deepseekModel || 'deepseek-chat',
      messages,
      temperature: options?.temperature ?? 0.8,
      max_tokens: options?.maxTokens ?? 1024,
      stream: false
    })
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`DeepSeek 请求失败 (${res.status}): ${err}`)
  }
  const data = (await res.json()) as {
    choices: { message: { content: string } }[]
  }
  return data.choices[0].message.content
}

/** DeepSeek AI 调用：续写 / 润色 / 改写 / 起名 / 生成桥段 */
export function registerAiIpc(ipcMain: IpcMain): void {
  ipcMain.handle('ai:chat', (_e, messages, options) => chatCompletion(messages, options))

  ipcMain.handle(
    'ai:assist',
    async (
      _e,
      action: 'continue' | 'polish' | 'rewrite' | 'name' | 'plot',
      context: { text: string; instruction?: string }
    ) => {
      const prompts: Record<string, string> = {
        continue: '请根据以下小说正文，自然地续写下去，保持文风、人称、时态一致，约300-500字：',
        polish: '请润色以下小说正文，提升文笔与画面感，但保持原意与人称不变，直接输出润色后的文本：',
        rewrite: '请改写以下小说正文，尝试不同的表达方式，保持原意：',
        name: '请根据以下信息，为人物/地点/功法起10个有特色的名字，列出即可：',
        plot: '请根据以下信息，生成3个不同走向的剧情桥段构思，每个100字左右：'
      }
      const system =
        '你是一位资深中文小说创作助手，擅长构思情节、塑造人物、打磨文笔。请用中文回答，输出内容直接可用，不要解释。'
      const user = `${prompts[action]}\n\n${context.instruction ? `附加要求：${context.instruction}\n\n` : ''}正文：\n${context.text}`
      return chatCompletion(
        [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ],
        { temperature: 0.85 }
      )
    }
  )
}
