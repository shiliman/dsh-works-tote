/**
 * dsh-works-tote —— 作品手提袋（宿主半）
 *
 * 本地 REST（同源，鉴权沿用 webServer 默认 required）：
 *   GET  /dsh-works-tote/api/state
 *   POST /dsh-works-tote/api/bags       { action: create|update|delete|move|arrange|select, ... }
 *   POST /dsh-works-tote/api/works      { action: create|update|delete, ... }
 *   POST /dsh-works-tote/api/assets     raw image bytes (content-type + x-file-name)
 *   GET  /dsh-works-tote/api/asset?name=<asset>
 *   GET  /dsh-works-tote/api/health
 *
 * 也给助手留了四个本地工具：works_tote_list / works_tote_put /
 * works_tote_art_queue / works_tote_art_apply。
 */
import fsp from 'node:fs/promises'
import {
  API_PREFIX,
  MAX_ASSET_BYTES,
  ART_STATES,
  ICONS,
  TINTS,
  ToteError,
  createToteStore,
} from './lib/tote-store.js'

export const name = 'dsh-works-tote'
export const inject = []

const VERSION = '0.1.0'
const MAX_JSON_BYTES = 512 * 1024

function json(res, status, payload) {
  if (res.headersSent) { try { res.end() } catch {} ; return }
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(JSON.stringify(payload))
}

function readRaw(req, limit, label = '请求正文') {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'])
    if (Number.isFinite(declared) && declared > limit) {
      req.resume()
      reject(new ToteError('payload_too_large', `${label}超过 ${Math.floor(limit / 1024 / 1024 * 10) / 10} MB 上限。`, 413))
      return
    }
    const chunks = []
    let size = 0
    let tooLarge = false
    req.on('data', chunk => {
      size += chunk.length
      if (size > limit) {
        tooLarge = true
        chunks.length = 0
        return
      }
      if (!tooLarge) chunks.push(chunk)
    })
    req.on('error', reject)
    req.on('end', () => {
      if (tooLarge) {
        reject(new ToteError('payload_too_large', `${label}超过上限。`, 413))
        return
      }
      resolve(Buffer.concat(chunks))
    })
  })
}

async function readJson(req) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase()
  if (!contentType.startsWith('application/json')) {
    throw new ToteError('unsupported_media_type', '请求正文必须是 application/json。', 415)
  }
  const buf = await readRaw(req, MAX_JSON_BYTES, '修改内容')
  let parsed
  try { parsed = JSON.parse(buf.toString('utf8') || '{}') } catch {
    throw new ToteError('invalid_json', '请求正文不是有效的 JSON。', 400)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ToteError('invalid_json', '请求正文必须是一个对象。', 400)
  }
  return parsed
}

function safeDecodeHeader(value) {
  if (typeof value !== 'string' || !value) return ''
  try { return decodeURIComponent(value) } catch { return value }
}

export function apply(ctx) {
  const store = createToteStore()
  const metrics = { startedAt: Date.now(), requests: 0, errors: 0, uploads: 0, lastError: '' }

  const getHealth = () => ({
    ok: true,
    name,
    version: VERSION,
    pid: process.pid,
    uptimeMs: Date.now() - metrics.startedAt,
    requests: metrics.requests,
    errors: metrics.errors,
    uploads: metrics.uploads,
    lastError: metrics.lastError,
    store: store.stats(),
  })

  const bagsHandler = async (req, res, url) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, code: 'method_not_allowed', message: '只接受 POST。' })
    const body = await readJson(req)
    const action = typeof body.action === 'string' ? body.action : ''
    let out
    if (action === 'create') {
      out = await store.createBag(body)
    } else if (action === 'update') {
      out = await store.updateBag(body.id, body.patch || {})
    } else if (action === 'delete') {
      out = await store.deleteBag(body.id, { moveTo: body.moveTo })
    } else if (action === 'move') {
      out = await store.moveBag(body.id, body.x, body.y)
    } else if (action === 'arrange') {
      out = await store.arrangeBags()
    } else if (action === 'select') {
      out = await store.selectBag(body.id)
    } else {
      throw new ToteError('unknown_action', '未知的袋子操作。', 400)
    }
    return json(res, 200, { ok: true, state: out.state, ...out.outcome })
  }

  const worksHandler = async (req, res, url) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, code: 'method_not_allowed', message: '只接受 POST。' })
    const body = await readJson(req)
    const action = typeof body.action === 'string' ? body.action : ''
    let out
    if (action === 'create') {
      out = await store.createWork(body)
    } else if (action === 'update') {
      out = await store.updateWork(body.id, body.patch || {})
    } else if (action === 'delete') {
      out = await store.deleteWork(body.id)
    } else {
      throw new ToteError('unknown_action', '未知的作品操作。', 400)
    }
    return json(res, 200, { ok: true, state: out.state, ...out.outcome })
  }

  const uploadHandler = async (req, res) => {
    if (req.method !== 'POST') return json(res, 405, { ok: false, code: 'method_not_allowed', message: '只接受 POST。' })
    const declared = Number(req.headers['content-length'])
    if (Number.isFinite(declared) && declared > MAX_ASSET_BYTES) {
      req.resume()
      throw new ToteError('payload_too_large', '图片超过 6 MB 上限，请换一张小一点的。', 413)
    }
    const bytes = await readRaw(req, MAX_ASSET_BYTES, '图片')
    const originalName = safeDecodeHeader(req.headers['x-file-name'])
    const asset = await store.importAsset(bytes, { originalName })
    metrics.uploads++
    return json(res, 201, { ok: true, asset })
  }

  const assetHandler = async (req, res, url) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return json(res, 405, { ok: false, code: 'method_not_allowed', message: '只接受 GET 或 HEAD。' })
    }
    const asset = await store.getAsset(url.searchParams.get('name') || '')
    const bytes = await fsp.readFile(asset.file)
    res.writeHead(200, {
      'content-type': asset.mime,
      'content-length': String(bytes.length),
      'cache-control': 'private, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    })
    if (req.method === 'HEAD') return res.end()
    return res.end(bytes)
  }

  const stateHandler = async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { ok: false, code: 'method_not_allowed', message: '只接受 GET。' })
    const state = await store.getState()
    return json(res, 200, { ok: true, state })
  }

  const routes = [
    { path: `${API_PREFIX}/health`, handler: (req, res) => json(res, 200, getHealth()) },
    { path: `${API_PREFIX}/state`, handler: stateHandler },
    { path: `${API_PREFIX}/bags`, handler: bagsHandler },
    { path: `${API_PREFIX}/works`, handler: worksHandler },
    { path: `${API_PREFIX}/assets`, handler: uploadHandler },
    { path: `${API_PREFIX}/asset`, handler: assetHandler },
  ]

  ctx.inject(['webServer'], webCtx => {
    const server = webCtx.webServer
    if (!server || typeof server.register !== 'function') {
      console.error('[dsh-works-tote] webServer 不可用，接口未注册')
      return
    }
    for (const route of routes) {
      try {
        webCtx.effect(() => server.register({
          kind: 'exact',
          path: route.path,
          handler: async (req, res) => {
            metrics.requests++
            try {
              const url = new URL(req.url || '/', 'http://127.0.0.1')
              return await route.handler(req, res, url)
            } catch (error) {
              metrics.errors++
              metrics.lastError = error && error.message ? error.message : String(error)
              if (error instanceof ToteError) {
                return json(res, error.status || 400, { ok: false, code: error.code, message: error.message })
              }
              console.error(`[dsh-works-tote] ${route.path} failed`, error)
              return json(res, 500, { ok: false, code: 'internal_error', message: '作品手提袋内部出错：' + metrics.lastError })
            }
          },
        }), `dsh-works-tote: ${route.path}`)
      } catch (error) {
        console.error(`[dsh-works-tote] 注册 ${route.path} 失败`, error)
      }
    }
    console.log('[dsh-works-tote] API ready: ' + API_PREFIX)
  })

  // ------------------------------------------------------------------ agent tools
  ctx.inject(['tools'], toolCtx => {
    const tools = toolCtx.tools
    if (!tools || typeof tools.register !== 'function') return
    const output = {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: String(value && value.text !== undefined ? value.text : JSON.stringify(value)) }],
    }
    const register = spec => {
      try {
        toolCtx.effect(() => tools.register({ ...spec, output }), `dsh-works-tote: ${spec.name}`)
      } catch (error) {
        console.error(`[dsh-works-tote] 注册工具 ${spec.name} 失败`, error)
      }
    }

    register({
      name: 'works_tote_list',
      description: '查看本机「作品手提袋」里已有的袋子和作品，以及哪些作品在等待画图标。只读。',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      async execute() {
        try {
          const state = await store.getState()
          const pending = state.works.filter(w => w.artStatus === 'requested')
          const lines = [`作品手提袋：${state.bags.length} 只袋子，${state.works.length} 件作品，${pending.length} 个待画图标。`]
          let budget = 28
          for (const bag of state.bags) {
            const items = state.works.filter(w => w.bagId === bag.id)
            const shown = items.slice(0, Math.max(0, budget))
            const names = shown.map(w => `《${w.name}》${w.artStatus === 'requested' ? '（待画）' : ''}`).join('、')
            lines.push(`· ${bag.name}（${items.length} 件）：${names || '空'}${items.length > shown.length ? ` …另有 ${items.length - shown.length} 件` : ''}`)
            budget -= shown.length
            if (budget <= 0) { lines.push('（其他袋子从略；可用 works_tote_art_queue 看完整的待画列表。）'); break }
          }
          if (pending.length) {
            lines.push('', '待画图标的作品：')
            for (const w of pending.slice(0, 12)) lines.push(`· 《${w.name}》 id=${w.id}`)
          }
          return { ok: true, text: lines.join('\n'), bags: state.bags.length, works: state.works.length, pending: pending.length }
        } catch (error) {
          return { ok: false, text: '读取作品手提袋失败：' + (error && error.message ? error.message : String(error)) }
        }
      },
    })

    register({
      name: 'works_tote_put',
      description: '把一件作品放进「作品手提袋」（新建或按 id 更新）。可按名字指定袋子，袋子不存在会新建；可给内置图标、本地图片作为图标，或写入绘画提示词。作品元数据只存本机。',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '已有作品的 id；不传就是新建。' },
          name: { type: 'string', description: '作品名；新建时必填。' },
          bag: { type: 'string', description: '放进哪只袋子（按名字找；没有会自动新建）；更新已有作品时省略则保持原袋子。' },
          summary: { type: 'string', description: '一两句话介绍这件作品做了什么、怎么用。' },
          tags: { type: 'array', items: { type: 'string' }, description: '最多 8 个标签，每个不超过 16 字。' },
          link: { type: 'string', description: '链接、安装目录或启动方式等位置线索。' },
          iconBuiltin: { type: 'string', enum: ICONS, description: '用内置线条图标作封面。' },
          iconTint: { type: 'string', enum: TINTS, description: '内置图标的底色，省略默认 amber。' },
          iconFile: { type: 'string', description: '本地图片的绝对路径（PNG/JPG/WebP/GIF，≤6 MB）。给了它就用这张图作为图标，并存进插件自己的数据目录。' },
          artPrompt: { type: 'string', description: '希望画成什么样的图标（中文提示词）。' },
          artStatus: { type: 'string', enum: ART_STATES, description: 'none / requested / done。通常不需要手动填。' },
        },
        additionalProperties: false,
      },
      async execute(args = {}) {
        try {
          const input = { ...args }
          let imported = null
          if (typeof input.iconFile === 'string' && input.iconFile.trim()) {
            imported = await store.importAssetFromFile(input.iconFile.trim())
            delete input.iconFile
          }
          // 画图提示词一旦写好，就应进入待画队列；调用方不必再手动填 artStatus。
          if (input.artStatus === undefined && typeof input.artPrompt === 'string' && input.artPrompt.trim()) {
            input.artStatus = 'requested'
          }
          const result = await store.putWork(input, imported)
          const state = result.state
          const work = state.works.find(w => w.id === result.outcome.id)
          return {
            ok: true,
            text: `${result.outcome.created ? '已新建并放入' : '已更新'}《${work ? work.name : (args.name || args.id)}》，在“${result.outcome.bagName}”袋子里（作品 id=${result.outcome.id}${imported ? '，图标图片已存入本机' : ''}）。`,
            workId: result.outcome.id,
            bagId: result.outcome.bagId,
            created: result.outcome.created,
          }
        } catch (error) {
          return { ok: false, text: '保存到作品手提袋失败：' + (error && error.message ? error.message : String(error)) }
        }
      },
    })

    register({
      name: 'works_tote_art_queue',
      description: '列出「作品手提袋」里等待肥鱼画图标的作品：每件带作品 id、名字、所属袋子和用户写好的绘画提示词。',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
      async execute() {
        try {
          const queue = await store.getArtQueue()
          if (!queue.length) return { ok: true, text: '现在没有等待画图标的作品。', count: 0, pending: [] }
          const lines = [`有 ${queue.length} 件作品在等图标：`]
          for (const item of queue) {
            lines.push('', `· 《${item.name}》 id=${item.id}（袋子：${item.bag}）`, `提示词：${item.artPrompt}`)
          }
          lines.push('', '画好后用 works_tote_art_apply，把 workId 和生成图片的本地绝对路径传进来回填。')
          return { ok: true, text: lines.join('\n'), count: queue.length, pending: queue }
        } catch (error) {
          return { ok: false, text: '读取绘画请求失败：' + (error && error.message ? error.message : String(error)) }
        }
      },
    })

    register({
      name: 'works_tote_art_apply',
      description: '把已经画好的本地图片回填成某件作品的图标。图片会复制进插件数据目录，作品状态改为已完成，不再挂在待画列表。',
      parameters: {
        type: 'object',
        properties: {
          workId: { type: 'string', description: '作品 id（从 works_tote_art_queue 或 works_tote_list 获取）。' },
          filePath: { type: 'string', description: '画好的图片在本机的绝对路径（PNG/JPG/WebP/GIF，≤6 MB，建议正方形）。' },
        },
        required: ['workId', 'filePath'],
        additionalProperties: false,
      },
      async execute(args = {}) {
        try {
          if (typeof args.workId !== 'string' || !args.workId.trim()) throw new Error('缺少 workId。')
          if (typeof args.filePath !== 'string' || !args.filePath.trim()) throw new Error('缺少 filePath。')
          const before = await store.getState()
          const target = before.works.find(w => w.id === args.workId.trim())
          if (!target) throw new Error('找不到这件作品：' + args.workId)
          const asset = await store.importAssetFromFile(args.filePath.trim())
          const result = await store.putWork({ id: target.id }, asset)
          return {
            ok: true,
            text: `已把《${target.name}》的图标换成生成图片，并移出待画列表（新图标 ${asset.url}）。`,
            workId: target.id,
            asset,
          }
        } catch (error) {
          return { ok: false, text: '回填图标失败：' + (error && error.message ? error.message : String(error)) }
        }
      },
    })
  })
}
