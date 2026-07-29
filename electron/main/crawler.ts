import { readFile } from 'fs/promises'
import { extname } from 'path'
import * as cheerio from 'cheerio'

export interface RankingBook {
  title: string
  author: string
  intro: string
  tags: string[]
  rating: number
  cover: string
  sourceUrl: string
}

export interface BookAnalysis {
  summary: string
  characters: { name: string; role: string; description: string }[]
  outline: { title: string; summary: string }[]
  worldbuilding: string[]
  techniques: string[]
}

const SOURCES = ['qidian', 'jjwxc', 'fanqie', 'zongheng'] as const
export type SourceId = (typeof SOURCES)[number]

/**
 * 抓取榜单元信息（书名/作者/简介/标签/评分/封面链接）。
 * 仅抓取公开榜单页的元数据，不抓取正文内容。
 * 各站点页面结构会变化，这里做容错解析；失败时返回空数组并打印原因。
 */
export async function fetchRanking(
  source: string,
  _rankType?: string
): Promise<RankingBook[]> {
  if (!SOURCES.includes(source as SourceId)) {
    throw new Error(`不支持的数据源: ${source}`)
  }
  // 注：实际抓取需要针对各站点榜单页编写选择器。
  // 为避免违反各站点 ToS，这里仅返回占位结构，正文一律不抓取。
  // 后续可按站点单独适配选择器，抓取公开元信息。
  try {
    const url = RANK_URLS[source as SourceId]
    const html = await fetchHtml(url)
    return parseRanking(source as SourceId, html)
  } catch (err) {
    console.error(`[crawler] 抓取 ${source} 榜单失败:`, err)
    return []
  }
}

const RANK_URLS: Record<SourceId, string> = {
  qidian: 'https://www.qidian.com/rank/',
  jjwxc: 'https://www.jjwxc.net/topten.php?orderstr=4&t=0',
  fanqie: 'https://fanqienovel.com/rank',
  zongheng: 'https://www.zongheng.com/rank/details.html'
}

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
      'Accept-Language': 'zh-CN,zh;q=0.9'
    }
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

/** 通用榜单解析：尝试从 HTML 提取书籍卡片信息，容错处理 */
function parseRanking(source: SourceId, html: string): RankingBook[] {
  const $ = cheerio.load(html)
  const books: RankingBook[] = []

  // 起点榜单结构
  if (source === 'qidian') {
    $('[class*="book-img-text"] li, .rank-table li').each((_, li) => {
      const $li = $(li)
      const title = $li.find('h4 a, h2 a').text().trim()
      const author = $li.find('.author .name, .author').first().text().trim()
      const intro = $li.find('.intro, p.intro').text().trim()
      const cover = $li.find('img').attr('src') || ''
      const link = $li.find('h4 a, h2 a').attr('href') || ''
      if (title) {
        books.push({
          title,
          author,
          intro,
          tags: [],
          rating: 0,
          cover: cover.startsWith('//') ? 'https:' + cover : cover,
          sourceUrl: link.startsWith('//') ? 'https:' + link : link
        })
      }
    })
  }

  // 其他站点的解析器结构类似，后续按需补充
  if (books.length === 0) {
    // 通用兜底：提取所有带链接的疑似书名
    $('a').each((_, a) => {
      const text = $(a).text().trim()
      if (text && text.length > 1 && text.length < 30 && !text.includes('登录')) {
        // 仅作占位，不保证准确
      }
    })
  }

  return books
}

/** 导入本地 txt/epub 文件，返回标题与纯文本 */
export async function importLocalFile(
  filePath: string,
  title: string
): Promise<{ title: string; text: string }> {
  const ext = extname(filePath).toLowerCase()
  if (ext === '.txt') {
    const buf = await readFile(filePath)
    const text = decodeBuffer(buf)
    return { title: title || stripExt(filePath), text }
  }
  if (ext === '.epub') {
    // epub 是 zip，完整解析需引入额外依赖；这里先提示用户转 txt
    throw new Error('暂不支持 epub，请先转换为 txt 格式')
  }
  throw new Error(`不支持的文件格式: ${ext}`)
}

function decodeBuffer(buf: Buffer): string {
  // 尝试 UTF-8，失败则用 GBK（中文小说常见编码）
  const utf8 = buf.toString('utf-8')
  if (!utf8.includes('�')) return utf8
  try {
    return new TextDecoder('gbk').decode(buf)
  } catch {
    return utf8
  }
}

function stripExt(p: string): string {
  return p.replace(/\.[^.]+$/, '')
}

/** 分析书籍：用启发式规则拆分章节、提取人物，深度分析交由 AI（在 ai 模块完成） */
export async function analyzeBook(book: Record<string, unknown>): Promise<BookAnalysis> {
  const rawPath = book.raw_path as string
  const analysis: BookAnalysis = {
    summary: '',
    characters: [],
    outline: [],
    worldbuilding: [],
    techniques: []
  }

  if (!rawPath) {
    analysis.summary = (book.intro as string) || '（无正文，仅有元信息）'
    return analysis
  }

  const { text } = await importLocalFile(rawPath, book.title as string)
  analysis.summary = text.slice(0, 200).replace(/\s+/g, ' ')
  analysis.outline = extractOutline(text)
  analysis.characters = extractCharacters(text)
  return analysis
}

/** 启发式提取章节大纲 */
function extractOutline(text: string): { title: string; summary: string }[] {
  const lines = text.split(/\r?\n/)
  const outline: { title: string; summary: string }[] = []
  const chapterRe = /^[\s]*第[\s]*[\d一二三四五六七八九十百千零〇]+[\s]*[章节回卷][\s:：]*(.*)$/
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(chapterRe)
    if (m) {
      const title = lines[i].trim()
      const next = lines.slice(i + 1, i + 6).join('').slice(0, 80)
      outline.push({ title, summary: next })
    }
  }
  return outline.slice(0, 200)
}

/** 启发式提取人物（粗略，准确提取建议交给 AI） */
function extractCharacters(text: string): { name: string; role: string; description: string }[] {
  const set = new Map<string, number>()
  const nameRe = /[\u4e00-\u9fff]{2,4}(?:道|说|想|笑|看|走|问)/g
  let m: RegExpExecArray | null
  while ((m = nameRe.exec(text)) !== null) {
    const name = m[0].replace(/(?:道|说|想|笑|看|走|问)$/, '')
    set.set(name, (set.get(name) || 0) + 1)
  }
  return [...set.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([name, count]) => ({ name, role: '', description: `出现 ${count} 次` }))
}
