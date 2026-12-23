/**
 * dsh-works-tote · 本地收藏数据
 *
 * 数据只落在 <DSH_HOME>/storages/dsh-works-tote/：
 *   tote.json      袋子、作品、当前选中的袋子
 *   assets/        用户上传或由助手回填的图标图片
 *
 * 所有写操作串行执行；先写临时文件，再原子替换 tote.json。
 */
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

export const PLUGIN_ID = 'dsh-works-tote'
export const API_PREFIX = '/dsh-works-tote/api'
export const MAX_ASSET_BYTES = 6 * 1024 * 1024

export const BAG_COLORS = ['amber', 'cobalt', 'coral', 'sage', 'plum', 'teal', 'rose', 'ink']
export const PATTERNS = ['plain', 'dots', 'stripes', 'grid', 'waves', 'confetti']
export const EMBLEMS = ['spark', 'box', 'code', 'brush', 'book', 'film', 'gamepad', 'music', 'wrench', 'leaf', 'coffee', 'planet']
export const ICONS = EMBLEMS
export const TINTS = ['amber', 'mint', 'sky', 'coral', 'violet', 'slate']
export const ART_STATES = ['none', 'requested', 'done']

const ASSET_NAME_RE = /^a_[a-z0-9]+_[a-f0-9]+\.(?:png|jpg|gif|webp)$/
const ASSET_URL_RE = /^\/dsh-works-tote\/api\/asset\?name=(a_[a-z0-9]+_[a-f0-9]+\.(?:png|jpg|gif|webp))$/
const ID_RE = /^[a-z0-9_]{1,80}$/

export class ToteError extends Error {
  constructor(code, message, status = 400) {
    super(message)
    this.name = 'ToteError'
    this.code = code
    this.status = status
  }
}

function fail(code, message, status = 400) {
  throw new ToteError(code, message, status)
}

export function assetUrl(name) {
  return `${API_PREFIX}/asset?name=${name}`
}

export function assetNameFromUrl(value) {
  if (typeof value !== 'string') return null
  const match = ASSET_URL_RE.exec(value)
  return match ? match[1] : null
}

function newId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`
}

function charLength(value) {
  return [...value].length
}

function cleanLine(value, label, max, required = false) {
  if (value === undefined || value === null) value = ''
  if (typeof value !== 'string') fail('invalid_field', `${label}必须是文本。`)
  if (value.includes('\0')) fail('invalid_field', `${label}包含无效字符。`)
  const text = value.replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim()
  if (required && !text) fail('invalid_field', `请填写${label}。`)
  if (charLength(text) > max) fail('invalid_field', `${label}最多 ${max} 个字。`)
  return text
}

function cleanText(value, label, max, required = false) {
  if (value === undefined || value === null) value = ''
  if (typeof value !== 'string') fail('invalid_field', `${label}必须是文本。`)
  if (value.includes('\0')) fail('invalid_field', `${label}包含无效字符。`)
  const text = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
  if (required && !text) fail('invalid_field', `请填写${label}。`)
  if (charLength(text) > max) fail('invalid_field', `${label}最多 ${max} 个字。`)
  return text
}

function normalizeTags(value) {
  if (value === undefined || value === null) return []
  let list
  if (typeof value === 'string') list = value.split(/[,，、\n]+/)
  else if (Array.isArray(value)) list = value
  else fail('invalid_field', '标签格式不正确。')
  if (list.length > 40) fail('invalid_field', '标签太多了，每件作品最多 8 个标签。')
  const seen = new Set()
  const result = []
  for (const raw of list) {
    if (typeof raw !== 'string') fail('invalid_field', '标签必须是文本。')
    const tag = raw.replace(/^#+/, '').replace(/[\r\n\t]+/g, ' ').trim()
    if (!tag) continue
    if (charLength(tag) > 16) fail('invalid_field', `标签“${tag.slice(0, 18)}”太长了，每个标签最多 16 个字。`)
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(tag)
    if (result.length > 8) fail('invalid_field', '标签太多了，每件作品最多 8 个。')
  }
  return result
}

function normalizeIcon(icon) {
  if (!icon || typeof icon !== 'object' || Array.isArray(icon)) fail('invalid_field', '图标格式不正确。')
  if (icon.kind === 'image') {
    const name = assetNameFromUrl(icon.src)
    if (!name) fail('invalid_field', '图标图片地址无效，请重新上传。')
    return { kind: 'image', src: assetUrl(name) }
  }
  if (icon.kind === 'builtin') {
    if (!ICONS.includes(icon.value)) fail('invalid_field', '内置图标不在可选范围内。')
    if (!TINTS.includes(icon.tint)) fail('invalid_field', '图标底色不在可选范围内。')
    return { kind: 'builtin', value: icon.value, tint: icon.tint }
  }
  return fail('invalid_field', '图标类型只能是内置图标或本地图片。')
}

function normalizeAssetField(value, label) {
  if (value === null || value === undefined || value === '') return null
  const name = assetNameFromUrl(value)
  if (!name) fail('invalid_field', `${label}地址无效，请重新上传。`)
  return assetUrl(name)
}

function normalizePosition(value, label) {
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    fail('invalid_field', `${label}超出可摆放范围。`)
  }
  return Math.round(value * 10000) / 10000
}

function normalizeArtStatus(value) {
  if (!ART_STATES.includes(value)) fail('invalid_field', '绘画状态不正确。')
  return value
}

function detectImage(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 12) return null
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    if (bytes.length >= 33 && bytes.subarray(12, 16).toString('latin1') === 'IHDR') return { ext: 'png', mime: 'image/png' }
    return null
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (bytes.subarray(0, 6).toString('latin1') === 'GIF87a' || bytes.subarray(0, 6).toString('latin1') === 'GIF89a') {
    return { ext: 'gif', mime: 'image/gif' }
  }
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' }
  }
  return null
}

function mimeForAsset(name) {
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.jpg')) return 'image/jpeg'
  if (name.endsWith('.gif')) return 'image/gif'
  if (name.endsWith('.webp')) return 'image/webp'
  return 'application/octet-stream'
}

function createStarterState() {
  const now = new Date().toISOString()
  return {
    version: 1,
    rev: 0,
    selectedBagId: 'bag_starter',
    bags: [{
      id: 'bag_starter',
      name: '我的作品',
      tagline: '做好的，都装进来。',
      color: 'amber',
      pattern: 'dots',
      emblem: 'spark',
      printImage: null,
      x: null,
      y: null,
      createdAt: now,
      updatedAt: now,
    }],
    works: [],
    updatedAt: now,
  }
}

function assertStateShape(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return false
  if (state.version !== 1 || !Array.isArray(state.bags) || !Array.isArray(state.works)) return false
  if (typeof state.rev !== 'number' || !Number.isFinite(state.rev)) return false
  return true
}

function ensureUniqueBagName(draft, name, exceptId = null) {
  const needle = name.toLowerCase()
  const clash = draft.bags.find(b => b.id !== exceptId && String(b.name).toLowerCase() === needle)
  if (clash) fail('duplicate_bag_name', `已经有一只叫“${clash.name}”的袋子了，换个名字试试。`, 409)
}

function addBag(draft, input = {}) {
  if (draft.bags.length >= 200) fail('limit_reached', '最多放 200 只袋子。', 409)
  const name = cleanLine(input.name, '袋子名', 24, true)
  ensureUniqueBagName(draft, name)
  const now = new Date().toISOString()
  const index = draft.bags.length
  const color = input.color === undefined ? BAG_COLORS[index % BAG_COLORS.length] : input.color
  const pattern = input.pattern === undefined ? 'dots' : input.pattern
  const emblem = input.emblem === undefined ? EMBLEMS[(index + 3) % EMBLEMS.length] : input.emblem
  if (!BAG_COLORS.includes(color)) fail('invalid_field', '袋子颜色不在可选范围内。')
  if (!PATTERNS.includes(pattern)) fail('invalid_field', '袋子花纹不在可选范围内。')
  if (!EMBLEMS.includes(emblem)) fail('invalid_field', '袋子徽记不在可选范围内。')
  const bag = {
    id: newId('bag'),
    name,
    tagline: cleanLine(input.tagline, '吊牌副标', 48, false),
    color,
    pattern,
    emblem,
    printImage: normalizeAssetField(input.printImage, '袋面图片'),
    x: input.x === undefined ? null : normalizePosition(input.x, '袋子横向位置'),
    y: input.y === undefined ? null : normalizePosition(input.y, '袋子纵向位置'),
    createdAt: now,
    updatedAt: now,
  }
  draft.bags.push(bag)
  draft.selectedBagId = bag.id
  return bag
}

function applyBagPatch(draft, bag, patch = {}) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail('invalid_field', '袋子修改内容格式不正确。')
  let changed = false
  if (Object.hasOwn(patch, 'name')) {
    const name = cleanLine(patch.name, '袋子名', 24, true)
    ensureUniqueBagName(draft, name, bag.id)
    if (bag.name !== name) { bag.name = name; changed = true }
  }
  if (Object.hasOwn(patch, 'tagline')) {
    const tagline = cleanLine(patch.tagline, '吊牌副标', 48, false)
    if (bag.tagline !== tagline) { bag.tagline = tagline; changed = true }
  }
  for (const key of ['color', 'pattern', 'emblem']) {
    if (!Object.hasOwn(patch, key)) continue
    const allowed = key === 'color' ? BAG_COLORS : key === 'pattern' ? PATTERNS : EMBLEMS
    if (!allowed.includes(patch[key])) fail('invalid_field', `袋子${key}不在可选范围内。`)
    if (bag[key] !== patch[key]) { bag[key] = patch[key]; changed = true }
  }
  if (Object.hasOwn(patch, 'printImage')) {
    const printImage = normalizeAssetField(patch.printImage, '袋面图片')
    if (bag.printImage !== printImage) { bag.printImage = printImage; changed = true }
  }
  if (Object.hasOwn(patch, 'x') || Object.hasOwn(patch, 'y')) {
    const x = Object.hasOwn(patch, 'x') ? normalizePosition(patch.x, '袋子横向位置') : bag.x
    const y = Object.hasOwn(patch, 'y') ? normalizePosition(patch.y, '袋子纵向位置') : bag.y
    if (bag.x !== x || bag.y !== y) { bag.x = x; bag.y = y; changed = true }
  }
  if (changed) bag.updatedAt = new Date().toISOString()
  return changed
}

function findBag(draft, id) {
  const bag = draft.bags.find(b => b.id === id)
  if (!bag) fail('bag_not_found', '找不到这只袋子，可能已经被移走了。', 404)
  return bag
}

function findWork(draft, id) {
  const work = draft.works.find(w => w.id === id)
  if (!work) fail('work_not_found', '找不到这件作品，可能已经从袋子里拿走了。', 404)
  return work
}

function addWork(draft, input = {}) {
  if (draft.works.length >= 5000) fail('limit_reached', '作品太多了（上限 5000 件）。', 409)
  const bagId = typeof input.bagId === 'string' ? input.bagId : ''
  const bag = findBag(draft, bagId)
  const name = cleanLine(input.name, '作品名', 48, true)
  const icon = input.icon === undefined
    ? { kind: 'builtin', value: 'spark', tint: TINTS[draft.works.length % TINTS.length] }
    : normalizeIcon(input.icon)
  const artStatus = input.artStatus === undefined ? 'none' : normalizeArtStatus(input.artStatus)
  const artPrompt = cleanText(input.artPrompt, '绘画提示词', 2000, false)
  if (artStatus === 'requested' && !artPrompt) fail('invalid_field', '请求绘画前，先写好图标提示词。')
  const now = new Date().toISOString()
  const work = {
    id: newId('work'),
    bagId: bag.id,
    name,
    summary: cleanText(input.summary, '简介', 800, false),
    tags: normalizeTags(input.tags),
    link: cleanLine(input.link, '链接或位置', 500, false),
    icon,
    artStatus,
    artPrompt,
    createdAt: now,
    updatedAt: now,
  }
  draft.works.push(work)
  bag.updatedAt = now
  return work
}

function applyWorkPatch(draft, work, patch = {}) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail('invalid_field', '作品修改内容格式不正确。')
  const oldBagId = work.bagId
  let changed = false
  if (Object.hasOwn(patch, 'bagId')) {
    const nextBag = findBag(draft, String(patch.bagId))
    if (work.bagId !== nextBag.id) { work.bagId = nextBag.id; changed = true }
  }
  if (Object.hasOwn(patch, 'name')) {
    const name = cleanLine(patch.name, '作品名', 48, true)
    if (work.name !== name) { work.name = name; changed = true }
  }
  if (Object.hasOwn(patch, 'summary')) {
    const summary = cleanText(patch.summary, '简介', 800, false)
    if (work.summary !== summary) { work.summary = summary; changed = true }
  }
  if (Object.hasOwn(patch, 'tags')) {
    const tags = normalizeTags(patch.tags)
    if (JSON.stringify(tags) !== JSON.stringify(work.tags)) { work.tags = tags; changed = true }
  }
  if (Object.hasOwn(patch, 'link')) {
    const link = cleanLine(patch.link, '链接或位置', 500, false)
    if (work.link !== link) { work.link = link; changed = true }
  }
  if (Object.hasOwn(patch, 'icon')) {
    const icon = normalizeIcon(patch.icon)
    if (JSON.stringify(icon) !== JSON.stringify(work.icon)) { work.icon = icon; changed = true }
  }
  if (Object.hasOwn(patch, 'artStatus')) {
    const status = normalizeArtStatus(patch.artStatus)
    if (work.artStatus !== status) { work.artStatus = status; changed = true }
  }
  if (Object.hasOwn(patch, 'artPrompt')) {
    const prompt = cleanText(patch.artPrompt, '绘画提示词', 2000, false)
    if (work.artPrompt !== prompt) { work.artPrompt = prompt; changed = true }
  }
  if (work.artStatus === 'requested' && !work.artPrompt) fail('invalid_field', '请求绘画前，先写好图标提示词。')
  if (changed) {
    const now = new Date().toISOString()
    work.updatedAt = now
    const bag = draft.bags.find(b => b.id === work.bagId)
    if (bag) bag.updatedAt = now
    if (oldBagId !== work.bagId) {
      const oldBag = draft.bags.find(b => b.id === oldBagId)
      if (oldBag) oldBag.updatedAt = now
    }
  }
  return changed
}

export function createToteStore(options = {}) {
  const dshHome = options.dshHome || process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const rootDir = options.rootDir || path.join(dshHome, 'storages', PLUGIN_ID)
  const stateFile = path.join(rootDir, 'tote.json')
  const assetsDir = path.join(rootDir, 'assets')
  let cache = null
  let loading = null
  let queue = Promise.resolve()
  let writes = 0

  async function writeState(state) {
    await fsp.mkdir(rootDir, { recursive: true })
    const tmp = `${stateFile}.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString('hex')}.tmp`
    try {
      await fsp.writeFile(tmp, JSON.stringify(state, null, 2), 'utf8')
      let lastError = null
      for (let attempt = 0; attempt < 8; attempt++) {
        try {
          await fsp.rename(tmp, stateFile)
          lastError = null
          break
        } catch (error) {
          lastError = error
          if (!error || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || attempt === 7) throw error
          await new Promise(resolve => setTimeout(resolve, 25 * (attempt + 1)))
        }
      }
      if (lastError) throw lastError
      writes++
    } finally {
      await fsp.rm(tmp, { force: true }).catch(() => {})
    }
  }

  async function load() {
    if (cache) return cache
    if (loading) return loading
    loading = (async () => {
      try {
        const text = await fsp.readFile(stateFile, 'utf8')
        let parsed
        try { parsed = JSON.parse(text) } catch {
          fail('stored_state_invalid', '已保存的作品手提袋数据损坏，未覆盖原文件。', 500)
        }
        if (!assertStateShape(parsed)) fail('stored_state_invalid', '已保存的作品手提袋数据未通过校验，未覆盖原文件。', 500)
        cache = parsed
        return parsed
      } catch (error) {
        if (error && error.code === 'ENOENT') {
          const initial = createStarterState()
          await writeState(initial)
          cache = initial
          return initial
        }
        throw error
      }
    })()
    try { return await loading } finally { loading = null }
  }

  async function runExclusive(fn) {
    const run = queue.then(async () => {
      const base = await load()
      const draft = structuredClone(base)
      const outcome = await fn(draft)
      draft.rev = base.rev + 1
      draft.updatedAt = new Date().toISOString()
      await writeState(draft)
      cache = draft
      return { state: structuredClone(draft), outcome: outcome === undefined ? {} : outcome }
    })
    queue = run.then(() => undefined, () => undefined)
    return run
  }

  async function getState() {
    const state = await load()
    return structuredClone(state)
  }

  async function createBag(input = {}) {
    return runExclusive(draft => {
      const bag = addBag(draft, input)
      return { id: bag.id }
    })
  }

  async function updateBag(id, patch = {}) {
    return runExclusive(draft => {
      const bag = findBag(draft, String(id || ''))
      applyBagPatch(draft, bag, patch)
      return { id: bag.id }
    })
  }

  async function deleteBag(id, options = {}) {
    return runExclusive(draft => {
      const bag = findBag(draft, String(id || ''))
      const inside = draft.works.filter(w => w.bagId === bag.id)
      let moveTo = null
      if (inside.length > 0) {
        const targetId = typeof options.moveTo === 'string' ? options.moveTo : ''
        const target = draft.bags.find(b => b.id === targetId && b.id !== bag.id)
        if (!target) {
          fail('bag_not_empty', `“${bag.name}”里还有 ${inside.length} 件作品。先把它们移到另一只袋子，再删这只袋子。`, 409)
        }
        moveTo = target.id
        const now = new Date().toISOString()
        for (const work of inside) {
          work.bagId = target.id
          work.updatedAt = now
        }
        target.updatedAt = now
      }
      draft.bags = draft.bags.filter(b => b.id !== bag.id)
      if (draft.selectedBagId === bag.id) {
        draft.selectedBagId = moveTo || (draft.bags[0] ? draft.bags[0].id : null)
      }
      return { movedWorks: inside.length, moveTo, removedName: bag.name }
    })
  }

  async function moveBag(id, x, y) {
    return runExclusive(draft => {
      const bag = findBag(draft, String(id || ''))
      const nx = normalizePosition(x, '袋子横向位置')
      const ny = normalizePosition(y, '袋子纵向位置')
      if (nx === null || ny === null) fail('invalid_field', '袋子摆放位置不能为空。')
      if (bag.x !== nx || bag.y !== ny) {
        bag.x = nx
        bag.y = ny
        bag.updatedAt = new Date().toISOString()
      }
      return { id: bag.id }
    })
  }

  async function arrangeBags() {
    return runExclusive(draft => {
      const now = new Date().toISOString()
      for (const bag of draft.bags) {
        if (bag.x !== null || bag.y !== null) {
          bag.x = null
          bag.y = null
          bag.updatedAt = now
        }
      }
      return {}
    })
  }

  async function selectBag(id) {
    return runExclusive(draft => {
      const bag = findBag(draft, String(id || ''))
      draft.selectedBagId = bag.id
      return { id: bag.id }
    })
  }

  async function createWork(input = {}) {
    return runExclusive(draft => {
      const work = addWork(draft, input)
      return { id: work.id }
    })
  }

  async function updateWork(id, patch = {}) {
    return runExclusive(draft => {
      const work = findWork(draft, String(id || ''))
      applyWorkPatch(draft, work, patch)
      return { id: work.id }
    })
  }

  async function deleteWork(id) {
    return runExclusive(draft => {
      const work = findWork(draft, String(id || ''))
      draft.works = draft.works.filter(w => w.id !== work.id)
      const bag = draft.bags.find(b => b.id === work.bagId)
      if (bag) bag.updatedAt = new Date().toISOString()
      return { removedId: work.id, removedName: work.name }
    })
  }

  /**
   * 助手入库：按名字找袋子（没有就新建一只），按 id 更新或新建作品。
   * iconFile 必须在调用前读成字节交给 importAsset；这里只接受已经保存好的本地图标。
   */
  async function putWork(input = {}, importedIcon = null) {
    return runExclusive(draft => {
      let work = null
      let created = false
      let bag = null
      if (input.id) {
        work = findWork(draft, String(input.id))
      }
      if (input.bag !== undefined) {
        const bagName = cleanLine(input.bag, '袋子名', 24, true)
        bag = draft.bags.find(b => String(b.name).toLowerCase() === bagName.toLowerCase())
        if (!bag) bag = addBag(draft, { name: bagName })
      }
      const patch = {}
      for (const key of ['name', 'summary', 'tags', 'link', 'artPrompt', 'artStatus']) {
        if (Object.hasOwn(input, key)) patch[key] = input[key]
      }
      if (input.iconBuiltin !== undefined) {
        if (!ICONS.includes(input.iconBuiltin)) fail('invalid_field', `内置图标只能是：${ICONS.join('、')}`)
        const tint = input.iconTint === undefined ? 'amber' : input.iconTint
        if (!TINTS.includes(tint)) fail('invalid_field', `图标底色只能是：${TINTS.join('、')}`)
        patch.icon = { kind: 'builtin', value: input.iconBuiltin, tint }
      }
      if (importedIcon) {
        patch.icon = { kind: 'image', src: importedIcon.url }
        patch.artStatus = 'done'
      }
      if (work) {
        if (bag) patch.bagId = bag.id
        applyWorkPatch(draft, work, patch)
      } else {
        if (!bag) {
          bag = draft.bags.find(b => b.id === draft.selectedBagId) || draft.bags[0]
          if (!bag) bag = addBag(draft, { name: '我的作品' })
        }
        const createdWork = addWork(draft, { ...patch, bagId: bag.id })
        work = createdWork
        created = true
      }
      return { id: work.id, created, bagId: work.bagId, bagName: draft.bags.find(b => b.id === work.bagId).name }
    })
  }

  async function getArtQueue() {
    const state = await load()
    return state.works.filter(w => w.artStatus === 'requested').map(w => {
      const bag = state.bags.find(b => b.id === w.bagId)
      return { id: w.id, name: w.name, bag: bag ? bag.name : '', artPrompt: w.artPrompt, updatedAt: w.updatedAt }
    })
  }

  function validateAssetName(name) {
    if (typeof name !== 'string' || !ASSET_NAME_RE.test(name)) fail('invalid_asset_name', '图片编号不正确。', 400)
    return name
  }

  async function importAsset(buffer, meta = {}) {
    if (!Buffer.isBuffer(buffer)) buffer = Buffer.from(buffer || [])
    if (buffer.length === 0) fail('empty_image', '图片是空的。', 400)
    if (buffer.length > MAX_ASSET_BYTES) fail('payload_too_large', '图片超过 6 MB 上限，请换一张小一点的。', 413)
    const kind = detectImage(buffer)
    if (!kind) fail('unsupported_image', '只支持 PNG、JPG、WebP、GIF 图片。', 415)
    const originalName = cleanLine(meta.originalName, '原文件名', 120, false)
    const name = `a_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${kind.ext}`
    await fsp.mkdir(assetsDir, { recursive: true })
    await fsp.writeFile(path.join(assetsDir, name), buffer, { flag: 'wx' })
    return {
      name,
      url: assetUrl(name),
      mime: kind.mime,
      size: buffer.length,
      originalName,
    }
  }

  async function importAssetFromFile(filePath) {
    if (typeof filePath !== 'string' || !filePath.trim()) fail('invalid_field', '请提供本地图片文件的绝对路径。')
    let stat
    try { stat = await fsp.stat(filePath) } catch {
      fail('file_not_found', `读不到图片文件：${filePath}`, 404)
    }
    if (!stat.isFile()) fail('file_not_found', `这不是一个文件：${filePath}`, 400)
    if (stat.size > MAX_ASSET_BYTES) fail('payload_too_large', '图片超过 6 MB 上限，请换一张小一点的。', 413)
    const bytes = await fsp.readFile(filePath)
    return importAsset(bytes, { originalName: path.basename(filePath) })
  }

  async function getAsset(name) {
    validateAssetName(name)
    const file = path.join(assetsDir, name)
    let stat
    try { stat = await fsp.stat(file) } catch (error) {
      if (error && error.code === 'ENOENT') fail('asset_not_found', '找不到这张图片。', 404)
      throw error
    }
    if (!stat.isFile()) fail('asset_not_found', '找不到这张图片。', 404)
    return { name, file, size: stat.size, mime: mimeForAsset(name) }
  }

  return {
    rootDir,
    stateFile,
    assetsDir,
    getState,
    createBag,
    updateBag,
    deleteBag,
    moveBag,
    arrangeBags,
    selectBag,
    createWork,
    updateWork,
    deleteWork,
    putWork,
    getArtQueue,
    importAsset,
    importAssetFromFile,
    getAsset,
    stats() { return { writes, cached: !!cache, rev: cache ? cache.rev : null } },
  }
}
