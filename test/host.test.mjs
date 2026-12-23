import test from 'node:test'
import assert from 'node:assert/strict'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { createToteStore, ToteError, API_PREFIX } from '../lib/tote-store.js'
import * as plugin from '../index.js'

const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')

async function tempDir(prefix) {
  return await fsp.mkdtemp(path.join(os.tmpdir(), prefix))
}

async function rejectsCode(promise, code) {
  await assert.rejects(promise, error => {
    assert.equal(error.code, code)
    return true
  })
}

test('store: starter state, persistence, corruption guard', async t => {
  const dir = await tempDir('tote-store-')
  t.after(() => fsp.rm(dir, { recursive: true, force: true }))
  const store = createToteStore({ rootDir: dir })
  const s = await store.getState()
  assert.equal(s.version, 1)
  assert.equal(s.bags.length, 1)
  assert.equal(s.bags[0].id, 'bag_starter')
  assert.equal(s.selectedBagId, 'bag_starter')
  assert.equal(s.works.length, 0)
  const disk = JSON.parse(await fsp.readFile(path.join(dir, 'tote.json'), 'utf8'))
  assert.equal(disk.rev, 0)
  const again = createToteStore({ rootDir: dir })
  assert.equal((await again.getState()).rev, 0)

  await fsp.writeFile(path.join(dir, 'tote.json'), '{broken json', 'utf8')
  const broken = createToteStore({ rootDir: dir })
  await rejectsCode(broken.getState(), 'stored_state_invalid')
  assert.equal(await fsp.readFile(path.join(dir, 'tote.json'), 'utf8'), '{broken json')
})

test('store: bags CRUD, unique name, position, arrange, select', async t => {
  const dir = await tempDir('tote-bags-')
  t.after(() => fsp.rm(dir, { recursive: true, force: true }))
  const store = createToteStore({ rootDir: dir })
  const a = await store.createBag({ name: '手作', tagline: '慢慢做', color: 'sage', pattern: 'grid', emblem: 'leaf' })
  assert.ok(a.outcome.id.startsWith('bag_'))
  assert.equal(a.state.selectedBagId, a.outcome.id)
  await rejectsCode(store.createBag({ name: '手作' }), 'duplicate_bag_name')
  await rejectsCode(store.createBag({ name: '手作', color: 'nope' }), 'duplicate_bag_name')
  await rejectsCode(store.createBag({ name: '另一只', color: 'nope' }), 'invalid_field')
  await rejectsCode(store.createBag({ name: '' }), 'invalid_field')
  const renamed = await store.updateBag(a.outcome.id, { name: '慢手作', tagline: '', color: 'coral', pattern: 'waves', emblem: 'coffee' })
  assert.equal(renamed.state.bags.find(b => b.id === a.outcome.id).name, '慢手作')
  const moved = await store.moveBag(a.outcome.id, 0.123456, 0.654321)
  const bag = moved.state.bags.find(b => b.id === a.outcome.id)
  assert.equal(bag.x, 0.1235)
  assert.equal(bag.y, 0.6543)
  await rejectsCode(store.moveBag(a.outcome.id, -0.1, 0.5), 'invalid_field')
  await rejectsCode(store.moveBag(a.outcome.id, 0.5, 1.2), 'invalid_field')
  const sel = await store.selectBag('bag_starter')
  assert.equal(sel.state.selectedBagId, 'bag_starter')
  const arr = await store.arrangeBags()
  assert.ok(arr.state.bags.every(b => b.x === null && b.y === null))
  await rejectsCode(store.updateBag('missing', { name: 'x' }), 'bag_not_found')
})

test('store: works CRUD, tags, art queue, bag migration on delete', async t => {
  const dir = await tempDir('tote-works-')
  t.after(() => fsp.rm(dir, { recursive: true, force: true }))
  const store = createToteStore({ rootDir: dir })
  const b1 = (await store.createBag({ name: '工具' })).outcome.id
  const b2 = (await store.createBag({ name: '灵感' })).outcome.id
  const created = await store.createWork({
    bagId: b1, name: '手提袋小工具', summary: '第一行\n第二行', tags: '#命令行， 插件,命令行', link: ' E:\\demo ',
    icon: { kind: 'builtin', value: 'code', tint: 'sky' },
    artPrompt: '  一只鲸鱼  ', artStatus: 'requested',
  })
  const id = created.outcome.id
  let w = created.state.works.find(x => x.id === id)
  assert.deepEqual(w.tags, ['命令行', '插件'])
  assert.equal(w.summary, '第一行\n第二行')
  assert.equal(w.link, 'E:\\demo')
  assert.equal(w.artPrompt, '一只鲸鱼')
  assert.equal(w.artStatus, 'requested')
  const queue = await store.getArtQueue()
  assert.equal(queue.length, 1)
  assert.equal(queue[0].id, id)
  assert.equal(queue[0].bag, '工具')

  await rejectsCode(store.createWork({ bagId: b1, name: '没提示词', artStatus: 'requested' }), 'invalid_field')
  await rejectsCode(store.createWork({ bagId: b1, name: '太多标签', tags: ['1','2','3','4','5','6','7','8','9'] }), 'invalid_field')
  await rejectsCode(store.createWork({ bagId: b1, name: '超长标签', tags: ['12345678901234567'] }), 'invalid_field')
  await rejectsCode(store.updateWork(id, { artPrompt: '' }), 'invalid_field')

  const moved = await store.updateWork(id, { bagId: b2, name: '手提袋', artStatus: 'done', icon: { kind: 'builtin', value: 'box', tint: 'amber' } })
  w = moved.state.works.find(x => x.id === id)
  assert.equal(w.bagId, b2)
  assert.equal(w.artStatus, 'done')
  assert.equal((await store.getArtQueue()).length, 0)

  const emptyB1 = await store.deleteBag(b1)
  assert.equal(emptyB1.state.bags.some(b => b.id === b1), false)
  await rejectsCode(store.deleteBag(b2), 'bag_not_empty')
  const del = await store.deleteBag(b2, { moveTo: 'bag_starter' })
  assert.equal(del.outcome.movedWorks, 1)
  assert.ok(del.state.works.find(x => x.id === id).bagId === 'bag_starter')

  const removed = await store.deleteWork(id)
  assert.equal(removed.state.works.some(x => x.id === id), false)
  await rejectsCode(store.deleteWork(id), 'work_not_found')
})

test('store: asset import by magic, traversal rejection, file import', async t => {
  const dir = await tempDir('tote-assets-')
  t.after(() => fsp.rm(dir, { recursive: true, force: true }))
  const store = createToteStore({ rootDir: dir })
  const asset = await store.importAsset(PNG_1X1, { originalName: '我的图.png' })
  assert.match(asset.name, /^a_[a-z0-9]+_[a-f0-9]+\.png$/)
  assert.equal(asset.mime, 'image/png')
  assert.equal(asset.size, PNG_1X1.length)
  assert.equal(asset.url, API_PREFIX + '/asset?name=' + asset.name)
  assert.equal(asset.originalName, '我的图.png')
  const loaded = await store.getAsset(asset.name)
  assert.deepEqual(await fsp.readFile(loaded.file), PNG_1X1)
  await rejectsCode(store.getAsset('../../tote.json'), 'invalid_asset_name')
  await rejectsCode(store.getAsset('a_zzz_deadbeef.svg'), 'invalid_asset_name')
  await rejectsCode(store.importAsset(Buffer.from('not an image at all'), {}), 'unsupported_image')
  await rejectsCode(store.importAsset(Buffer.alloc(0), {}), 'empty_image')
  await rejectsCode(store.importAsset(Buffer.concat([PNG_1X1, Buffer.alloc(6 * 1024 * 1024)]), {}), 'payload_too_large')
  const local = path.join(dir, 'source.png')
  await fsp.writeFile(local, PNG_1X1)
  const fromFile = await store.importAssetFromFile(local)
  assert.equal(fromFile.originalName, 'source.png')
  await rejectsCode(store.importAssetFromFile(path.join(dir, 'missing.png')), 'file_not_found')
  await rejectsCode(store.importAssetFromFile(dir), 'file_not_found')
  const work = await store.createWork({ bagId: 'bag_starter', name: '用本地图', icon: { kind: 'image', src: fromFile.url }, artStatus: 'done' })
  assert.equal(work.state.works[0].icon.src, fromFile.url)
  await rejectsCode(store.createWork({ bagId: 'bag_starter', name: '坏图', icon: { kind: 'image', src: 'https://evil.example/x.png' } }), 'invalid_field')
})

test('store: agent putWork creates category, updates by id, uses imported icon', async t => {
  const dir = await tempDir('tote-agent-')
  t.after(() => fsp.rm(dir, { recursive: true, force: true }))
  const store = createToteStore({ rootDir: dir })
  const asset = await store.importAsset(PNG_1X1, { originalName: 'gen.png' })
  const first = await store.putWork({ name: '甲', bag: '新分类', summary: 's', tags: ['a'], iconBuiltin: 'spark', artPrompt: '画画', artStatus: 'requested' })
  assert.equal(first.outcome.created, true)
  assert.equal(first.outcome.bagName, '新分类')
  const id = first.outcome.id
  assert.equal((await store.getArtQueue()).length, 1)
  const second = await store.putWork({ id }, asset)
  assert.equal(second.outcome.created, false)
  const w = second.state.works.find(x => x.id === id)
  assert.equal(w.icon.kind, 'image')
  assert.equal(w.icon.src, asset.url)
  assert.equal(w.artStatus, 'done')
  assert.equal((await store.getArtQueue()).length, 0)
  const third = await store.putWork({ name: '乙', bag: '新分类', iconBuiltin: 'book', iconTint: 'mint' })
  assert.equal(third.state.works.filter(x => x.bagId === first.outcome.bagId).length, 2)
  assert.equal(third.state.bags.filter(b => b.name === '新分类').length, 1)
  await rejectsCode(store.putWork({ name: '丙', iconBuiltin: 'nope' }), 'invalid_field')
  await rejectsCode(store.putWork({ id: 'work_missing', name: 'x' }), 'work_not_found')
})

test('store: concurrent writes serialize without lost updates', async t => {
  const dir = await tempDir('tote-race-')
  t.after(() => fsp.rm(dir, { recursive: true, force: true }))
  const store = createToteStore({ rootDir: dir })
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => store.createBag({ name: '袋' + i })))
  const state = (await createToteStore({ rootDir: dir })).getState ? await (await createToteStore({ rootDir: dir })).getState() : null
  assert.equal(results.length, 12)
  assert.equal(state.bags.length, 13)
  assert.equal(new Set(results.map(r => r.outcome.id)).size, 12)
  assert.equal(state.rev, 12)
  await Promise.all(Array.from({ length: 10 }, (_, i) => store.moveBag(results[i].outcome.id, i / 10, (i + 1) / 11)))
  const final = await store.getState()
  for (let i = 0; i < 10; i++) {
    const bag = final.bags.find(b => b.id === results[i].outcome.id)
    assert.ok(Math.abs(bag.x - i / 10) < 0.0001)
  }
})

test('plugin: fake host registers routes and tools; real HTTP roundtrip', async t => {
  const home = await tempDir('tote-home-')
  const previous = process.env.DSH_HOME
  process.env.DSH_HOME = home
  t.after(async () => { if (previous === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = previous; await fsp.rm(home, { recursive: true, force: true }) })
  const routes = new Map()
  const tools = new Map()
  const effects = []
  const fakeCtx = {
    webServer: { register(route) { routes.set(route.path, route.handler); return () => routes.delete(route.path) } },
    tools: { register(def) { tools.set(def.name, def); return () => tools.delete(def.name) } },
    slots: {},
    inject(_names, cb) { cb(fakeCtx) },
    effect(fn) { effects.push(fn()) },
  }
  plugin.apply(fakeCtx)
  assert.equal(plugin.name, 'dsh-works-tote')
  assert.deepEqual(plugin.inject, [])
  for (const p of ['health', 'state', 'bags', 'works', 'assets', 'asset']) assert.ok(routes.has(API_PREFIX + '/' + p), 'route ' + p)
  for (const name of ['works_tote_list', 'works_tote_put', 'works_tote_art_queue', 'works_tote_art_apply']) assert.ok(tools.has(name), 'tool ' + name)
  for (const def of tools.values()) {
    assert.ok(def.description && def.parameters && def.output && typeof def.execute === 'function')
    assert.equal(typeof def.output.render, 'function')
    const rendered = def.output.render({}, { text: 'ok' })
    assert.deepEqual(rendered, [{ type: 'text', text: 'ok' }])
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const handler = routes.get(url.pathname)
    if (!handler) { res.statusCode = 404; res.end('not found'); return }
    await handler(req, res)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const base = 'http://127.0.0.1:' + server.address().port

  const health = await (await fetch(base + API_PREFIX + '/health')).json()
  assert.equal(health.ok, true)
  assert.equal(health.name, 'dsh-works-tote')
  assert.equal(health.version, '0.1.0')
  assert.equal(typeof health.uptimeMs, 'number')
  let state = (await (await fetch(base + API_PREFIX + '/state')).json()).state
  assert.equal(state.bags.length, 1)

  const jsonPost = async (endpoint, body) => {
    const r = await fetch(base + API_PREFIX + endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    return { status: r.status, body: await r.json() }
  }
  let r = await jsonPost('/bags', { action: 'create', name: '绘画', color: 'teal', tagline: '画出来的' })
  assert.equal(r.status, 200)
  assert.equal(r.body.ok, true)
  const bagId = r.body.id
  state = r.body.state
  assert.equal(state.bags.length, 2)
  assert.equal(state.selectedBagId, bagId)
  r = await jsonPost('/bags', { action: 'create', name: '绘画' })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'duplicate_bag_name')
  r = await jsonPost('/bags', { action: 'create', name: 'x', color: 'bogus' })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'invalid_field')
  r = await jsonPost('/bags', { action: 'update', id: bagId, patch: { tagline: '改过' } })
  assert.equal(r.status, 200)
  assert.equal(r.body.state.bags.find(b => b.id === bagId).tagline, '改过')
  r = await jsonPost('/bags', { action: 'move', id: bagId, x: 0.4, y: 0.6 })
  assert.equal(r.status, 200)
  assert.equal(r.body.state.bags.find(b => b.id === bagId).x, 0.4)
  r = await jsonPost('/bags', { action: 'wat' })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'unknown_action')

  // raw invalid bodies
  let raw = await fetch(base + API_PREFIX + '/state', { method: 'POST' })
  assert.equal(raw.status, 405)
  raw = await fetch(base + API_PREFIX + '/bags', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' })
  assert.equal(raw.status, 400)
  assert.equal((await raw.json()).code, 'invalid_json')
  raw = await fetch(base + API_PREFIX + '/bags', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })
  assert.equal(raw.status, 415)
  raw = await fetch(base + API_PREFIX + '/bags', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'create', name: 'x'.repeat(600000) }) })
  assert.equal(raw.status, 413)

  // upload via HTTP
  raw = await fetch(base + API_PREFIX + '/assets', { method: 'POST', headers: { 'content-type': 'image/png', 'x-file-name': encodeURIComponent('封面 一.png') }, body: PNG_1X1 })
  assert.equal(raw.status, 201)
  const up = await raw.json()
  assert.equal(up.ok, true)
  assert.equal(up.asset.originalName, '封面 一.png')
  const imgRes = await fetch(base + up.asset.url)
  assert.equal(imgRes.status, 200)
  assert.equal(imgRes.headers.get('content-type'), 'image/png')
  assert.equal(imgRes.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(Buffer.from(await imgRes.arrayBuffer()), PNG_1X1)
  const headRes = await fetch(base + up.asset.url, { method: 'HEAD' })
  assert.equal(headRes.status, 200)
  const badAsset = await fetch(base + API_PREFIX + '/asset?name=../../tote.json')
  assert.equal(badAsset.status, 400)
  assert.equal((await badAsset.json()).code, 'invalid_asset_name')
  raw = await fetch(base + API_PREFIX + '/assets', { method: 'POST', headers: { 'content-type': 'image/png' }, body: Buffer.from('nope nope nope') })
  assert.equal(raw.status, 415)
  assert.equal((await raw.json()).code, 'unsupported_image')

  r = await jsonPost('/works', { action: 'create', bagId, name: '小画', summary: '简介', tags: '手绘，测试', link: 'E:\\art', icon: { kind: 'image', src: up.asset.url }, artStatus: 'none', artPrompt: '' })
  assert.equal(r.status, 200)
  const workId = r.body.id
  assert.equal(r.body.state.works.length, 1)
  assert.deepEqual(r.body.state.works[0].tags, ['手绘', '测试'])
  r = await jsonPost('/works', { action: 'update', id: workId, patch: { name: '改名的画', artPrompt: '画一只鲸鱼', artStatus: 'requested' } })
  assert.equal(r.status, 200)
  assert.equal(r.body.state.works[0].artStatus, 'requested')
  r = await jsonPost('/works', { action: 'update', id: workId, patch: { artPrompt: '' } })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'invalid_field')

  // agent tools through the same store/process
  const queue = await tools.get('works_tote_art_queue').execute({})
  assert.equal(queue.ok, true)
  assert.equal(queue.count, 1)
  assert.equal(queue.pending[0].name, '改名的画')
  assert.match(queue.text, /画一只鲸鱼/)
  const sourceFile = path.join(home, 'drawn.png')
  await fsp.writeFile(sourceFile, PNG_1X1)
  const applied = await tools.get('works_tote_art_apply').execute({ workId, filePath: sourceFile })
  assert.equal(applied.ok, true)
  assert.equal(applied.asset.originalName, 'drawn.png')
  state = (await (await fetch(base + API_PREFIX + '/state')).json()).state
  assert.equal(state.works[0].icon.kind, 'image')
  assert.equal(state.works[0].icon.src, applied.asset.url)
  assert.equal(state.works[0].artStatus, 'done')
  const put = await tools.get('works_tote_put').execute({ name: '新作品', bag: '读书', iconBuiltin: 'book', iconTint: 'mint', summary: '一本好书', tags: ['书'] })
  assert.equal(put.ok, true)
  assert.equal(put.created, true)
  // 只写提示词、省略 artStatus 时也应自动进入待画队列。
  const promptOnly = await tools.get('works_tote_put').execute({ name: '只给提示词', bag: '读书', artPrompt: '一只戴眼镜的鲸鱼' })
  assert.equal(promptOnly.ok, true)
  const queuedAfterPromptOnly = await tools.get('works_tote_art_queue').execute({})
  assert.equal(queuedAfterPromptOnly.ok, true)
  assert.ok(queuedAfterPromptOnly.pending.some(p => p.name === '只给提示词' && p.artPrompt === '一只戴眼镜的鲸鱼'))
  const listed = await tools.get('works_tote_list').execute({})
  assert.equal(listed.ok, true)
  assert.match(listed.text, /读书/)
  assert.match(listed.text, /新作品/)
  const afterUploadPut = await tools.get('works_tote_put').execute({ name: '带图作品', bag: '读书', iconFile: sourceFile })
  assert.equal(afterUploadPut.ok, true)
  state = (await (await fetch(base + API_PREFIX + '/state')).json()).state
  const withImg = state.works.find(w => w.name === '带图作品')
  assert.equal(withImg.icon.kind, 'image')

  // delete bag with works must 409, with moveTo succeeds
  r = await jsonPost('/bags', { action: 'delete', id: bagId })
  assert.equal(r.status, 409)
  const other = state.bags.find(b => b.id !== bagId).id
  r = await jsonPost('/bags', { action: 'delete', id: bagId, moveTo: other })
  assert.equal(r.status, 200)
  assert.equal(r.body.movedWorks, 1)
  // delete work
  r = await jsonPost('/works', { action: 'delete', id: workId })
  assert.equal(r.status, 200)
  r = await jsonPost('/works', { action: 'delete', id: workId })
  assert.equal(r.status, 404)
  assert.equal(r.body.code, 'work_not_found')

  const finalHealth = await (await fetch(base + API_PREFIX + '/health')).json()
  assert.ok(finalHealth.requests > 10)
  assert.ok(finalHealth.errors >= 1)
  assert.ok(finalHealth.uploads >= 1)
  assert.ok(finalHealth.store.writes > 0)

  // dispose effects (unregister routes/tools)
  for (const dispose of effects) if (typeof dispose === 'function') dispose()
})
