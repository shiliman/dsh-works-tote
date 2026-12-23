/* dsh-works-tote · 作品手提袋（浏览器半）
 * 侧栏背包 + 可弹出的大面板。所有数据经由宿主同源接口落本机。
 */
window.__ModuleLoader__.load({
  id: 'dsh-works-tote',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useMemo } = React
    let ReactDOM = null
    try { ReactDOM = require('react-dom') } catch {}

    const API = '/dsh-works-tote/api'
    const TAB_KIND = 'dsh-works-tote'
    const MAX_UPLOAD = 6 * 1024 * 1024

    // ------------------------------------------------------------------ palettes
    const BAG_COLORS = ['amber', 'cobalt', 'coral', 'sage', 'plum', 'teal', 'rose', 'ink']
    const PATTERNS = ['plain', 'dots', 'stripes', 'grid', 'waves', 'confetti']
    const EMBLEMS = ['spark', 'box', 'code', 'brush', 'book', 'film', 'gamepad', 'music', 'wrench', 'leaf', 'coffee', 'planet']
    const TINTS = ['amber', 'mint', 'sky', 'coral', 'violet', 'slate']
    const BAG_PALETTE = {
      amber: { bg: '#e8b15d', soft: '#f7dba8', ink: '#38230c', label: '琥珀' },
      cobalt: { bg: '#6288c4', soft: '#b7d1f1', ink: '#0e2038', label: '钴蓝' },
      coral: { bg: '#e48872', soft: '#f8c2b3', ink: '#42190f', label: '珊瑚' },
      sage: { bg: '#96b58a', soft: '#cfe2c4', ink: '#1d321d', label: '鼠尾草' },
      plum: { bg: '#a88abb', soft: '#dcc9ea', ink: '#2c1938', label: '梅子' },
      teal: { bg: '#54a6a0', soft: '#b0e0da', ink: '#092e2c', label: '青碧' },
      rose: { bg: '#e29ba8', soft: '#f8cbd3', ink: '#421a23', label: '玫瑰' },
      ink: { bg: '#566174', soft: '#c2ccda', ink: '#f1f4f9', label: '墨蓝' },
    }
    const TINT_PALETTE = {
      amber: { a: '#f5dba8', b: '#e7b768', ink: '#5d3a0f', label: '麦芽' },
      mint: { a: '#cbe7d4', b: '#93c7ae', ink: '#1c513e', label: '薄荷' },
      sky: { a: '#c9e0f7', b: '#94bfe8', ink: '#1b4571', label: '晴空' },
      coral: { a: '#f7cbbd', b: '#e99b85', ink: '#722c1c', label: '蜜桃' },
      violet: { a: '#dfd0f4', b: '#b9a0e0', ink: '#472c75', label: '紫藤' },
      slate: { a: '#d6dce6', b: '#a9b6c9', ink: '#2a384d', label: '石板' },
    }
    const PATTERN_LABEL = { plain: '素面', dots: '细点', stripes: '斜纹', grid: '格纹', waves: '水波', confetti: '纸屑' }

    // ------------------------------------------------------------------ glyphs
    const PATHS = {
      bag: ['M6 8.2h12l1.1 11.3H4.9L6 8.2z', 'M9 8.2V6.4a3 3 0 016 0v1.8'],
      plus: ['M12 5v14', 'M5 12h14'],
      close: ['M6 6l12 12', 'M18 6L6 18'],
      edit: ['M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19l-4 1z', 'M14.5 6.5l3 3'],
      trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6.5 7l1 13h9l1-13', 'M10 11v5.5', 'M14 11v5.5'],
      expand: ['M9 4H4v5', 'M15 4h5v5', 'M20 15v5h-5', 'M4 15v5h5'],
      collapse: ['M4 9h5V4', 'M20 9h-5V4', 'M15 20v-5h5', 'M4 15h5v5'],
      check: ['M5 12.5l4.2 4.2L19 7'],
      upload: ['M12 16V4', 'M7.5 8.5L12 4l4.5 4.5', 'M4 16v4h16v-4'],
      image: ['M4 5h16v14H4z', 'M4 16l5-5 4 4 2.5-2.5L20 17', 'M8.2 9.2h.01'],
      grid: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
      arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
      wand: ['M4 20L15.5 8.5', 'M14 4l6 6', 'M18.5 3l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1z', 'M5.5 5l.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6.6-1.8z'],
      lock: ['M6 11h12v9H6z', 'M8.5 11V8a3.5 3.5 0 017 0v3'],
      spark: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z', 'M18.5 16l.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6.6-1.7z'],
      box: ['M3.5 8L12 3.5 20.5 8v8L12 20.5 3.5 16V8z', 'M3.5 8L12 12.5 20.5 8', 'M12 12.5v8'],
      code: ['M8.5 7.5L4 12l4.5 4.5', 'M15.5 7.5L20 12l-4.5 4.5', 'M13.5 5l-3 14'],
      brush: ['M18.5 3.5l2 2L9.5 16.5l-3 1 1-3L18.5 3.5z', 'M5 20c2.5 0 4.5-1 4.5-3.5'],
      book: ['M4 5.5c2.6-1 5.6-.8 8 .8 2.4-1.6 5.4-1.8 8-.8V19c-2.6-1-5.6-.8-8 .8-2.4-1.6-5.4-1.8-8-.8V5.5z', 'M12 6.3v13.5'],
      film: ['M4 5h16v14H4z', 'M8 5v14', 'M16 5v14', 'M4 9.5h4', 'M16 9.5h4', 'M4 14.5h4', 'M16 14.5h4'],
      gamepad: ['M7.5 8.5h9a4 4 0 014 4l.8 4a2.3 2.3 0 01-4 1.8L16.2 16H7.8l-1.1 1.6a2.3 2.3 0 01-4-1.8l.8-4a4 4 0 014-3.3z', 'M8 11.5v4', 'M6 13.5h4', 'M15.5 12h.01', 'M18 14h.01'],
      music: ['M9 17.5V6l10-2v11.5', 'M9 10l10-2', 'M6.5 17.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z', 'M16.5 15.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z'],
      wrench: ['M14.2 6.2a4.2 4.2 0 00-5.3 5.2L3.8 16.5l3.7 3.7 5.1-5.1a4.2 4.2 0 005.2-5.3l-2.8 2.8-2.4-.5-.5-2.4 2.1-3.5z'],
      leaf: ['M5 19c0-8 5-13 14-14 0 9-5 14-13 14', 'M5 19c2-5 5-8 9-10'],
      coffee: ['M4 8h12v5a5 5 0 01-5 5H9a5 5 0 01-5-5V8z', 'M16 9.5h2a3 3 0 010 6h-2', 'M7.5 4c0 1-1 1.5-1 2.5', 'M11.5 3.5c0 1-1 1.5-1 2.5'],
      planet: ['M12 4a7 7 0 110 14 7 7 0 010-14z', 'M4.5 15.5c2.8-3.2 8-6.2 12.4-7.2 2.2-.5 3.6-.2 3.2.9-.8 2.4-8.6 6.5-13.6 7.5-1.8.4-2.8 0-2-1.2z'],
    }
    function Glyph({ name, size = 18, stroke = 1.7, className = '' }) {
      const paths = PATHS[name] || PATHS.spark
      return h('svg', { className: 'tote-glyph ' + className, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        paths.map((d, i) => h('path', { key: i, d })))
    }

    // ------------------------------------------------------------------ module store
    let snapshot = {
      state: null,
      loaded: false,
      loading: false,
      error: '',
      saving: false,
      roomOpen: false,
      openingBagId: null,
      modal: null,
      toast: null,
    }
    const subscribers = new Set()
    let loadPromise = null
    let toastTimer = null
    let toastSeq = 0
    let pendingMutations = 0
    let pendingUploads = 0
    let lastMutationError = ''

    function setSnap(patch) {
      snapshot = Object.assign({}, snapshot, patch)
      subscribers.forEach(fn => { try { fn() } catch {} })
    }
    function subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn) }
    function useSnap() {
      const [, force] = React.useReducer(x => x + 1, 0)
      useEffect(() => subscribe(force), [])
      return snapshot
    }
    function toast(text, kind = 'ok') {
      const id = ++toastSeq
      setSnap({ toast: { id, text, kind } })
      if (toastTimer) clearTimeout(toastTimer)
      toastTimer = setTimeout(() => {
        if (snapshot.toast && snapshot.toast.id === id) setSnap({ toast: null })
      }, kind === 'error' ? 4200 : 2600)
    }

    async function fetchJson(path, options) {
      let res
      try { res = await fetch(API + path, options) } catch (error) {
        throw new Error('连不上本机宿主接口：' + (error && error.message ? error.message : String(error)))
      }
      let data = null
      try { data = await res.json() } catch {}
      if (!res.ok || !data || data.ok !== true) {
        throw new Error((data && data.message) || ('宿主返回了 ' + res.status + '，没有保存成功。'))
      }
      return data
    }
    function applyServerState(next) {
      if (!next) return
      if (!snapshot.state || next.rev >= snapshot.state.rev) setSnap({ state: next })
    }

    function ensureLoaded(force = false) {
      if (loadPromise) return loadPromise
      if (snapshot.state && !force) return Promise.resolve()
      setSnap({ loading: true, error: '' })
      loadPromise = fetchJson('/state').then(data => {
        setSnap({ state: data.state, loaded: true, loading: false, error: '' })
      }).catch(error => {
        setSnap({ loading: false, error: error.message || String(error) })
      }).finally(() => { loadPromise = null })
      return loadPromise
    }

    async function mutate(path, payload) {
      pendingMutations++
      lastMutationError = ''
      setSnap({ saving: true })
      try {
        const data = await fetchJson(path, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
        applyServerState(data.state)
        return data
      } catch (error) {
        lastMutationError = error.message || String(error)
        toast('没保存上：' + lastMutationError, 'error')
        return null
      } finally {
        pendingMutations = Math.max(0, pendingMutations - 1)
        setSnap({ saving: pendingMutations > 0 })
      }
    }

    async function uploadAsset(file) {
      if (!file) throw new Error('没有选中图片。')
      if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type || '')) throw new Error('只支持 PNG、JPG、WebP、GIF 图片。')
      if (file.size > MAX_UPLOAD) throw new Error('图片超过 6 MB 上限，请换一张小一点的。')
      pendingUploads++
      try {
        let res
        try {
          res = await fetch(API + '/assets', {
            method: 'POST',
            headers: { 'content-type': file.type, 'x-file-name': encodeURIComponent(file.name || 'image') },
            body: file,
          })
        } catch (error) {
          throw new Error('图片没有传上去：' + (error && error.message ? error.message : String(error)))
        }
        let data = null
        try { data = await res.json() } catch {}
        if (!res.ok || !data || data.ok !== true || !data.asset) throw new Error((data && data.message) || '图片没有存进本机。')
        return data.asset
      } finally {
        pendingUploads = Math.max(0, pendingUploads - 1)
      }
    }

    function selectBag(id) {
      const before = snapshot.state
      if (!before || before.selectedBagId === id) return Promise.resolve(null)
      setSnap({ state: Object.assign({}, before, { selectedBagId: id }) })
      return fetchJson('/bags', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'select', id }),
      }).then(data => {
        applyServerState(data.state)
        return data
      }).catch(error => {
        const current = snapshot.state
        if (current && current.selectedBagId === id) {
          if (current.rev > before.rev) ensureLoaded(true)
          else setSnap({ state: Object.assign({}, current, { selectedBagId: before.selectedBagId }) })
        }
        toast('没切换成功：' + error.message, 'error')
        return null
      })
    }

    function openRoom() { setSnap({ roomOpen: true }) }
    function closeRoom() { if (snapshot.openingBagId) return; setSnap({ roomOpen: false }) }
    function openBagModal(bagId = null) { setSnap({ modal: { type: 'bag', bagId } }) }
    function openWorkModal(workId = null, bagId = null) { setSnap({ modal: { type: 'work', workId, bagId } }) }
    function closeModal() { if (pendingMutations > 0 || pendingUploads > 0) return; setSnap({ modal: null }) }
    function openBagFromRoom(id) {
      if (snapshot.openingBagId) return
      setSnap({ openingBagId: id, modal: null })
      setTimeout(() => {
        selectBag(id)
        setSnap({ openingBagId: null, roomOpen: false })
      }, 430)
    }

    function bagStyle(bag) {
      const c = BAG_PALETTE[bag.color] || BAG_PALETTE.amber
      return { '--bag-bg': c.bg, '--bag-soft': c.soft, '--bag-ink': c.ink }
    }
    function tintStyle(tint) {
      const t = TINT_PALETTE[tint] || TINT_PALETTE.amber
      return { background: 'linear-gradient(145deg, ' + t.a + ', ' + t.b + ')', color: t.ink }
    }
    function isCharCounter(text, max) { return ([...String(text || '')].length) + ' / ' + max }

    // ------------------------------------------------------------------ bag face
    function BagFace({ bag, count, onEdit, className = '' }) {
      const printStyle = bag.printImage ? {
        backgroundImage: 'linear-gradient(rgba(22,19,16,.42), rgba(22,19,16,.62)), url("' + bag.printImage + '")',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: '#fffaf2',
      } : undefined
      const editBtn = onEdit ? h('button', {
        type: 'button',
        className: 'tote-bag-edit',
        'data-bag-action': 'edit',
        title: '编辑这只袋子',
        'aria-label': '编辑袋子 ' + bag.name,
        onPointerDown: e => e.stopPropagation(),
        onKeyDown: e => e.stopPropagation(),
        onClick: e => { e.stopPropagation(); onEdit() },
        onDoubleClick: e => e.stopPropagation(),
      }, h(Glyph, { name: 'edit', size: 14 })) : null
      return h('div', { className: 'tote-bag-face ' + className, style: bagStyle(bag) },
        h('svg', { className: 'tote-bag-handle', viewBox: '0 0 100 48', 'aria-hidden': 'true' },
          h('path', { d: 'M18 48 C18 7, 82 7, 82 48', fill: 'none', stroke: 'currentColor', strokeWidth: 4.6, strokeLinecap: 'round' }),
          h('path', { d: 'M18 48 C18 7, 82 7, 82 48', fill: 'none', stroke: 'rgba(255,255,255,.28)', strokeWidth: 1.3, strokeLinecap: 'round', strokeDasharray: '3 5' })),
        h('div', { className: 'tote-bag-body', style: printStyle },
          h('span', { className: 'tote-bag-fold' }),
          bag.printImage ? null : h('span', { className: 'tote-bag-pattern pat-' + bag.pattern }),
          h('span', { className: 'tote-bag-hole tote-bag-hole-l' }),
          h('span', { className: 'tote-bag-hole tote-bag-hole-r' }),
          h('div', { className: 'tote-bag-content' },
            h('div', { className: 'tote-bag-top' },
              h('span', { className: 'tote-bag-emblem' }, h(Glyph, { name: bag.emblem, size: 23, stroke: 1.6 })),
              h('span', { className: 'tote-bag-count' }, count + ' 件'),
              editBtn),
            h('div', { className: 'tote-bag-foot' },
              h('div', { className: 'tote-bag-name', title: bag.name }, bag.name),
              h('div', { className: 'tote-bag-tag', title: bag.tagline }, bag.tagline || '双击打开，看看里面')))))
    }

    // ------------------------------------------------------------------ shared bits
    function IconButton({ icon, label, onClick, className = '', children }) {
      return h('button', { type: 'button', className: 'tote-icon-btn ' + className, title: label, 'aria-label': label, onClick }, children || h(Glyph, { name: icon, size: 16 }))
    }
    function ToastViewport() {
      const snap = useSnap()
      if (!snap.toast) return null
      return h('div', { className: 'tote-toast-layer', 'aria-live': 'polite' },
        h('div', { key: snap.toast.id, className: 'tote-toast ' + (snap.toast.kind === 'error' ? 'is-error' : '') },
          h('span', { className: 'tote-toast-dot' }), h('span', null, snap.toast.text)))
    }
    function ModalShell({ eyebrow, title, onClose, children, footer, width = 640 }) {
      useEffect(() => {
        const onKey = e => {
          if (e.key !== 'Escape') return
          if (pendingMutations > 0 || pendingUploads > 0) return
          e.stopImmediatePropagation()
          setSnap({ modal: null })
        }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
      }, [])
      const node = h('div', {
        className: 'tote-modal-layer',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': title,
        onMouseDown: e => { if (e.target === e.currentTarget) closeModal() },
      },
        h('div', { className: 'tote-modal', style: { width: 'min(' + width + 'px, calc(100vw - 32px))' } },
          h('div', { className: 'tote-modal-head' },
            h('div', { className: 'tote-modal-titles' },
              eyebrow ? h('div', { className: 'tote-eyebrow' }, eyebrow) : null,
              h('div', { className: 'tote-modal-title' }, title)),
            h('button', { type: 'button', className: 'tote-modal-x', 'aria-label': '关闭', title: '关闭', onClick: closeModal }, h(Glyph, { name: 'close', size: 18 }))),
          h('div', { className: 'tote-modal-body' }, children),
          footer ? h('div', { className: 'tote-modal-foot' }, footer) : null))
      if (ReactDOM && ReactDOM.createPortal) return ReactDOM.createPortal(node, document.body)
      return node
    }

    // ------------------------------------------------------------------ sidebar backpack
    function SidebarTab() {
      const snap = useSnap()
      useEffect(() => { ensureLoaded() }, [])
      const state = snap.state

      if (!state) {
        return h('div', { className: 'tote-side' },
          h('div', { className: 'tote-side-loading' },
            snap.loading ? h(React.Fragment, null,
              h('div', { className: 'tote-spinner' }),
              h('div', { className: 'tote-loading-title' }, '正在打开作品手提袋…'),
              h('div', { className: 'tote-loading-sub' }, '只读本机数据，不会上传任何东西。')) :
              h(React.Fragment, null,
                h('div', { className: 'tote-error-title' }, '作品手提袋没有打开'),
                h('div', { className: 'tote-error-text' }, snap.error || '宿主接口没有回应。'),
                h('button', { type: 'button', className: 'tote-btn tote-btn-primary', onClick: () => ensureLoaded(true) }, '再试一次'))))
      }

      const selected = state.bags.find(b => b.id === state.selectedBagId) || state.bags[0] || null
      const works = selected ? state.works.filter(w => w.bagId === selected.id) : []
      const counts = {}
      for (const bag of state.bags) counts[bag.id] = 0
      for (const w of state.works) if (Object.prototype.hasOwnProperty.call(counts, w.bagId)) counts[w.bagId]++

      const chips = state.bags.map(bag => {
        const c = BAG_PALETTE[bag.color] || BAG_PALETTE.amber
        const active = selected && bag.id === selected.id
        return h('button', {
          key: bag.id,
          type: 'button',
          className: 'tote-chip' + (active ? ' is-active' : ''),
          title: bag.name + ' · ' + (counts[bag.id] || 0) + ' 件',
          onClick: () => selectBag(bag.id),
        },
          h('span', { className: 'tote-chip-dot', style: { background: c.bg } }),
          h('span', { className: 'tote-chip-name' }, bag.name),
          h('span', { className: 'tote-chip-count' }, String(counts[bag.id] || 0)))
      })
      chips.push(h('button', { key: 'add-bag', type: 'button', className: 'tote-chip tote-chip-add', title: '新做一只袋子', onClick: () => openBagModal(null) },
        h(Glyph, { name: 'plus', size: 13 }), '新袋子'))

      const grid = works.map(work => {
        const icon = work.icon || { kind: 'builtin', value: 'spark', tint: 'amber' }
        const art = icon.kind === 'image'
          ? h('img', { src: icon.src, alt: '', draggable: false })
          : h('span', { className: 'tote-work-glyph' }, h(Glyph, { name: icon.value, size: 40, stroke: 1.45 }))
        const summary = String(work.summary || '').trim()
        const tags = Array.isArray(work.tags) ? work.tags.filter(Boolean) : []
        const link = String(work.link || '').trim()
        const linkHref = /^https?:\/\//i.test(link) ? link : null
        return h('div', {
          key: work.id,
          role: 'button',
          tabIndex: 0,
          className: 'tote-work-card',
          title: work.name + (work.summary ? '\n' + work.summary : ''),
          onClick: () => openWorkModal(work.id, selected.id),
          onKeyDown: e => {
            if (e.target !== e.currentTarget) return
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWorkModal(work.id, selected.id) }
          },
        },
          h('div', { className: 'tote-work-art' + (icon.kind === 'image' ? ' is-image' : ''), style: icon.kind === 'image' ? undefined : tintStyle(icon.tint) },
            art,
            work.artStatus === 'requested' ? h('span', { className: 'tote-work-flag' }, '待画') : null),
          h('div', { className: 'tote-work-meta' },
            h('span', { className: 'tote-work-name' }, work.name),
            summary ? h('span', { className: 'tote-work-summary' }, summary) : null,
            tags.length ? h('span', { className: 'tote-work-tags' }, tags.map((tag, i) => h('span', { key: i, className: 'tote-work-tag' }, '#' + tag))) : null,
            link ? (linkHref
              ? h('a', { className: 'tote-work-link', href: linkHref, target: '_blank', rel: 'noopener noreferrer', title: link, onClick: e => e.stopPropagation() }, link)
              : h('span', { className: 'tote-work-link', title: link }, link)) : null))
      })

      let main = null
      if (!selected) {
        main = h('div', { className: 'tote-empty' },
          h('div', { className: 'tote-empty-art' }, h(Glyph, { name: 'bag', size: 34, stroke: 1.5 })),
          h('div', { className: 'tote-empty-title' }, '还没有袋子'),
          h('div', { className: 'tote-empty-text' }, '先做一只袋子，再把你做好的作品分门别类装进去。'),
          h('button', { type: 'button', className: 'tote-btn tote-btn-primary', onClick: () => openBagModal(null) }, h(Glyph, { name: 'plus', size: 15 }), '做一只袋子'))
      } else if (works.length === 0) {
        main = h('div', { className: 'tote-empty' },
          h('div', { className: 'tote-empty-art' }, h(Glyph, { name: bagIconFor(selected), size: 34, stroke: 1.5 })),
          h('div', { className: 'tote-empty-title' }, '这只袋子还空着'),
          h('div', { className: 'tote-empty-text' }, '把做好的第一件东西装进来。之后点它的图标，就能改简介、换封面或让肥鱼画一个。'),
          h('button', { type: 'button', className: 'tote-btn tote-btn-primary', onClick: () => openWorkModal(null, selected.id) }, h(Glyph, { name: 'plus', size: 15 }), '放第一件作品'))
      } else {
        main = h('div', { className: 'tote-grid' }, grid)
      }

      return h('div', { className: 'tote-side' },
        h('div', { className: 'tote-side-head' },
          h('div', { className: 'tote-side-heading' },
            h('div', { className: 'tote-side-mark' }, h(Glyph, { name: 'bag', size: 22, stroke: 1.7 })),
            h('div', null,
              h('div', { className: 'tote-side-title' }, '作品手提袋'),
              h('div', { className: 'tote-side-slogan' }, '做好的，都装进来。'))),
          h('button', { type: 'button', className: 'tote-btn tote-btn-room', onClick: openRoom, title: '弹出作品陈列室大面板' },
            h(Glyph, { name: 'expand', size: 14 }), '弹出大面板')),
        h('div', { className: 'tote-side-scroll' },
          h('div', { className: 'tote-chips', role: 'tablist', 'aria-label': '按袋子分类' }, chips),
          selected ? h('div', { className: 'tote-inv' },
            h('div', { className: 'tote-inv-head' },
              h('div', { className: 'tote-inv-titles' },
                h('div', { className: 'tote-inv-title' }, h('span', { className: 'tote-inv-dot', style: { background: (BAG_PALETTE[selected.color] || BAG_PALETTE.amber).bg } }), selected.name),
                h('div', { className: 'tote-inv-sub' }, (selected.tagline ? selected.tagline + ' · ' : '') + works.length + ' 件作品')),
              h('div', { className: 'tote-inv-actions' },
                h('button', { type: 'button', className: 'tote-btn tote-btn-primary tote-btn-small', onClick: () => openWorkModal(null, selected.id) }, h(Glyph, { name: 'plus', size: 14 }), '放作品'),
                h('button', { type: 'button', className: 'tote-btn tote-btn-small', title: '编辑这只袋子的名字、颜色和花纹', onClick: () => openBagModal(selected.id) }, h(Glyph, { name: 'edit', size: 14 }), '编辑袋子'))),
            main) : main,
          h('div', { className: 'tote-side-foot' }, h(Glyph, { name: 'lock', size: 12 }), '作品资料只存在这台电脑上')),
        snap.error ? h('div', { className: 'tote-mini-warn' }, h('span', null, '刷新状态失败：' + snap.error), h('button', { type: 'button', onClick: () => ensureLoaded(true) }, '重试')) : null)
    }
    function bagIconFor(bag) { return bag && PATHS[bag.emblem] ? bag.emblem : 'bag' }

    // ------------------------------------------------------------------ big room
    function autoPosition(index, rows, cols, floorWidth, bagWidth) {
      const row = Math.floor(index / cols)
      const col = index % cols
      const halfBag = bagWidth / 2
      const padX = Math.max(6, Math.min(18, floorWidth * 0.015))
      const usable = Math.max(0, floorWidth - halfBag * 2 - padX * 2)
      const x = cols === 1 ? 0.5 : (halfBag + padX + col * (usable / (cols - 1))) / floorWidth
      return { x: Math.min(1, Math.max(0, x)), y: (row + 0.55) / rows }
    }

    function RoomView() {
      const snap = useSnap()
      const state = snap.state
      const [, force] = React.useReducer(x => x + 1, 0)
      const dragRef = useRef(null)
      const didDragRef = useRef(false)
      const [drag, setDrag] = useState(null)
      useEffect(() => {
        const onKey = e => {
          if (e.key !== 'Escape' || snapshot.openingBagId) return
          if (snapshot.modal) return
          closeRoom()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])
      useEffect(() => {
        let lastW = 0, lastH = 0
        const syncSize = () => {
          const floor = typeof document !== 'undefined' ? document.querySelector('.tote-room-floor') : null
          const w = floor ? floor.clientWidth : (window.innerWidth || 0)
          const h = floor ? floor.clientHeight : 0
          if (w === lastW && h === lastH) return
          lastW = w; lastH = h
          force()
        }
        window.addEventListener('resize', syncSize)
        let ro = null
        if (typeof ResizeObserver !== 'undefined') {
          const floor = document.querySelector('.tote-room-floor')
          if (floor) { ro = new ResizeObserver(syncSize); ro.observe(floor) }
        }
        syncSize()
        return () => { window.removeEventListener('resize', syncSize); if (ro) ro.disconnect() }
      }, [])
      if (!state) return null
      const bags = state.bags
      const works = state.works
      const viewportW = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1280
      const narrow = viewportW <= 760
      const panelW = narrow ? viewportW - 20 : Math.min(1240, viewportW - 48)
      const floorWGuess = Math.max(240, panelW - (narrow ? 22 : 42))
      const bagWGuess = narrow ? 156 : Math.min(204, Math.max(172, viewportW * 0.17))
      const cols = Math.max(1, Math.min(4, Math.floor((floorWGuess - 12) / (bagWGuess + 18))))
      const rows = Math.max(narrow ? 1 : 2, Math.ceil(Math.max(1, bags.length) / cols))
      const floorHeight = Math.max(540, rows * 250 + 42)
      const counts = {}
      for (const bag of bags) counts[bag.id] = 0
      for (const w of works) if (Object.prototype.hasOwnProperty.call(counts, w.bagId)) counts[w.bagId]++
      const positions = {}
      bags.forEach((bag, i) => {
        if (typeof bag.x === 'number' && typeof bag.y === 'number') positions[bag.id] = { x: bag.x, y: bag.y }
        else positions[bag.id] = autoPosition(i, rows, cols, floorWGuess, bagWGuess)
      })
      const selected = bags.find(b => b.id === state.selectedBagId) || bags[0] || null

      const onPointerDown = (e, bag) => {
        if (e.button !== 0) return
        if (e.target && e.target.closest && e.target.closest('[data-bag-action]')) return
        if (snap.openingBagId) return
        const el = e.currentTarget
        const floor = el.closest('.tote-room-floor')
        if (!floor) return
        const rect = floor.getBoundingClientRect()
        const pos = positions[bag.id]
        dragRef.current = {
          id: bag.id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY,
          origX: pos.x, origY: pos.y, rect, w: el.offsetWidth, h: el.offsetHeight, moved: false,
        }
        try { el.setPointerCapture(e.pointerId) } catch {}
      }
      const onPointerMove = e => {
        const d = dragRef.current
        if (!d || d.pointerId !== e.pointerId) return
        const dx = e.clientX - d.startX
        const dy = e.clientY - d.startY
        if (!d.moved) {
          if (Math.hypot(dx, dy) < 4) return
          d.moved = true
          didDragRef.current = true
        }
        const halfW = d.w / 2 + 6
        const halfH = d.h / 2 + 6
        const maxX = Math.max(halfW, d.rect.width - halfW)
        const maxY = Math.max(halfH, d.rect.height - halfH)
        const px = Math.min(Math.max(d.origX * d.rect.width + dx, halfW), maxX)
        const py = Math.min(Math.max(d.origY * d.rect.height + dy, halfH), maxY)
        d.lastX = px / d.rect.width
        d.lastY = py / d.rect.height
        setDrag({ id: d.id, x: d.lastX, y: d.lastY })
      }
      const onPointerUp = e => {
        const d = dragRef.current
        if (!d || d.pointerId !== e.pointerId) return
        dragRef.current = null
        try { e.currentTarget.releasePointerCapture(e.pointerId) } catch {}
        setDrag(null)
        if (d.moved) {
          const beforeState = snapshot.state
          const beforeBag = beforeState && beforeState.bags ? beforeState.bags.find(b => b.id === d.id) : null
          if (beforeBag) {
            setSnap({
              state: Object.assign({}, beforeState, {
                bags: beforeState.bags.map(b => b.id === d.id ? Object.assign({}, b, { x: d.lastX, y: d.lastY }) : b),
              }),
            })
          }
          mutate('/bags', { action: 'move', id: d.id, x: d.lastX, y: d.lastY })
            .then(res => {
              if (res || !beforeBag || !snapshot.state || !snapshot.state.bags) return
              const current = snapshot.state
              const moved = current.bags.find(b => b.id === d.id)
              if (!moved || moved.x !== d.lastX || moved.y !== d.lastY) return
              setSnap({
                state: Object.assign({}, current, {
                  bags: current.bags.map(b => b.id === d.id ? Object.assign({}, b, { x: beforeBag.x, y: beforeBag.y }) : b),
                }),
              })
            })
          setTimeout(() => { didDragRef.current = false }, 90)
        }
      }
      const onPointerCancel = e => {
        const d = dragRef.current
        if (!d || d.pointerId !== e.pointerId) return
        dragRef.current = null
        setDrag(null)
        didDragRef.current = false
      }
      const arrange = async () => {
        const res = await mutate('/bags', { action: 'arrange' })
        if (res) { didDragRef.current = false; force(); toast('袋子们都排整齐了') }
      }

      const bagNodes = bags.map((bag, i) => {
        const pos = drag && drag.id === bag.id ? drag : positions[bag.id]
        const active = selected && selected.id === bag.id
        const opening = snap.openingBagId === bag.id
        return h('div', {
          key: bag.id,
          className: 'tote-room-bag' + (active ? ' is-selected' : '') + (drag && drag.id === bag.id ? ' is-dragging' : '') + (opening ? ' is-opening' : ''),
          style: { left: (pos.x * 100) + '%', top: (pos.y * 100) + '%' },
          role: 'button',
          tabIndex: 0,
          'aria-label': bag.name + '，' + (counts[bag.id] || 0) + ' 件作品。回车打开，按住拖动可挪位置。',
          title: bag.name + ' · ' + (counts[bag.id] || 0) + ' 件\n单击选中 · 双击开袋 · 按住拖动摆位',
          onPointerDown: e => onPointerDown(e, bag),
          onPointerMove,
          onPointerUp,
          onPointerCancel,
          onClick: () => {
            if (didDragRef.current || snap.openingBagId) return
            if (!active) selectBag(bag.id)
          },
          onDoubleClick: e => {
            if (didDragRef.current || snap.openingBagId) return
            e.preventDefault()
            openBagFromRoom(bag.id)
          },
          onKeyDown: e => {
            if (e.target !== e.currentTarget) return
            if (e.key === 'Enter') { e.preventDefault(); openBagFromRoom(bag.id) }
            else if (e.key === ' ') { e.preventDefault(); selectBag(bag.id) }
          },
        }, h(BagFace, { bag, count: counts[bag.id] || 0, onEdit: () => openBagModal(bag.id) }))
      })

      return h('div', { className: 'tote-room-scrim', onMouseDown: e => { if (e.target === e.currentTarget && !snap.openingBagId) closeRoom() } },
        h('div', { className: 'tote-room-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': '作品手提袋大面板' },
          h('div', { className: 'tote-room-head' },
            h('div', { className: 'tote-room-brand' },
              h('div', { className: 'tote-room-mark' }, h(Glyph, { name: 'bag', size: 24, stroke: 1.6 })),
              h('div', { className: 'tote-room-brandtext' },
                h('div', { className: 'tote-room-eyebrow' }, '作品陈列室'),
                h('div', { className: 'tote-room-title' }, '作品手提袋'))),
            h('div', { className: 'tote-room-tools' },
              h('button', { type: 'button', className: 'tote-btn tote-btn-primary', onClick: () => openBagModal(null) }, h(Glyph, { name: 'plus', size: 15 }), '新袋子'),
              h('button', { type: 'button', className: 'tote-btn', onClick: arrange }, h(Glyph, { name: 'grid', size: 14 }), '全部排齐'),
              h('button', { type: 'button', className: 'tote-btn tote-btn-quiet', onClick: closeRoom }, h(Glyph, { name: 'collapse', size: 15 }), '收起大面板'))),
          h('div', { className: 'tote-room-stage' },
            h('div', { className: 'tote-room-floor' + (snap.openingBagId ? ' is-opening' : ''), style: { minHeight: floorHeight + 'px' } },
              h('div', { className: 'tote-room-floor-label' }, h('span', { className: 'tote-room-floor-line' }), '自由摆放 · 自动保存'),
              bags.length ? bagNodes : h('div', { className: 'tote-room-empty' },
                h('div', { className: 'tote-room-empty-icon' }, h(Glyph, { name: 'bag', size: 42, stroke: 1.3 })),
                h('div', { className: 'tote-room-empty-title' }, '陈列室还是空的'),
                h('div', { className: 'tote-room-empty-text' }, '做一只属于你的袋子，把做好的东西一件件装进来。'),
                h('button', { type: 'button', className: 'tote-btn tote-btn-primary tote-btn-room-empty', onClick: () => openBagModal(null) }, h(Glyph, { name: 'plus', size: 16 }), '做第一只袋子')))),
          h('div', { className: 'tote-room-foot' },
            h('div', { className: 'tote-room-hints' },
              h('span', { className: 'tote-hint-chip' }, h(Glyph, { name: 'bag', size: 13 }), '点一下选中'),
              h('span', { className: 'tote-hint-sep' }, '·'),
              h('span', { className: 'tote-hint-chip' }, h(Glyph, { name: 'arrow', size: 13 }), '双击开袋'),
              h('span', { className: 'tote-hint-sep' }, '·'),
              h('span', { className: 'tote-hint-chip' }, h(Glyph, { name: 'expand', size: 13 }), '按住拖动摆位')),
            h('div', { className: 'tote-room-status' },
              selected ? h('span', { className: 'tote-room-current' }, '当前：' + selected.name) : null,
              snap.saving ? h('span', { className: 'tote-saving' }, h('span', { className: 'tote-saving-dot' }), '正在保存…') : h('span', { className: 'tote-saved' }, '已保存在本机')))))
    }

    // ------------------------------------------------------------------ bag modal
    function BagModal({ bagId }) {
      const snap = useSnap()
      const state = snap.state
      const editing = !!(bagId && state)
      const bag = editing ? state.bags.find(b => b.id === bagId) : null
      const presetColor = state && state.bags ? BAG_COLORS[state.bags.length % BAG_COLORS.length] : 'amber'
      const [name, setName] = useState(bag ? bag.name : '')
      const [tagline, setTagline] = useState(bag ? bag.tagline : '')
      const [color, setColor] = useState(bag ? bag.color : presetColor)
      const [pattern, setPattern] = useState(bag ? bag.pattern : 'dots')
      const [emblem, setEmblem] = useState(bag ? bag.emblem : 'spark')
      const [printImage, setPrintImage] = useState(bag ? bag.printImage : null)
      const [uploading, setUploading] = useState(false)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [confirmDelete, setConfirmDelete] = useState(false)
      const [moveTo, setMoveTo] = useState('')
      const fileRef = useRef(null)
      if (editing && !bag) return null
      if (!state) return null
      const inside = editing ? state.works.filter(w => w.bagId === bag.id) : []
      const otherBags = editing ? state.bags.filter(b => b.id !== bag.id) : []
      const draftBag = {
        name: name.trim() || '新袋子', tagline: tagline.trim(), color, pattern, emblem,
        printImage: printImage || null,
      }
      const busyNow = busy || snap.saving || uploading

      const pickFile = async e => {
        const file = e.target && e.target.files && e.target.files[0]
        if (e.target) e.target.value = ''
        if (!file) return
        setError('')
        setUploading(true)
        try {
          const asset = await uploadAsset(file)
          setPrintImage(asset.url)
          toast('袋面图片已存进本机')
        } catch (err) { setError(err.message || String(err)) } finally { setUploading(false) }
      }
      const save = async () => {
        setError('')
        const trimmed = name.trim()
        if (!trimmed) { setError('先给袋子起个名字。'); return }
        setBusy(true)
        const fields = { name: trimmed, tagline: tagline.trim(), color, pattern, emblem, printImage: printImage || null }
        const res = editing
          ? await mutate('/bags', { action: 'update', id: bag.id, patch: fields })
          : await mutate('/bags', Object.assign({ action: 'create' }, fields))
        setBusy(false)
        if (!res) { setError(lastMutationError || '袋子没有保存成功，请再试一次。'); return }
        setSnap({ modal: null })
        toast(editing ? '袋子改好了' : '新袋子做好了')
      }
      const remove = async () => {
        setError('')
        if (inside.length > 0 && !moveTo) { setError('先选一只袋子接住里面的作品。'); return }
        setBusy(true)
        const res = await mutate('/bags', { action: 'delete', id: bag.id, moveTo: inside.length > 0 ? moveTo : undefined })
        setBusy(false)
        if (!res) { setError(lastMutationError || '袋子没有删除成功，请再试一次。'); return }
        setSnap({ modal: null })
        toast(inside.length > 0 ? ('袋子删掉了，' + inside.length + ' 件作品已经搬到新袋子') : '空袋子删掉了')
      }

      const footerLeft = editing
        ? h('button', { type: 'button', className: 'tote-btn tote-btn-danger-quiet', disabled: busyNow || confirmDelete, onClick: () => { setConfirmDelete(true); setMoveTo(otherBags[0] ? otherBags[0].id : '') } },
          h(Glyph, { name: 'trash', size: 14 }), '删掉袋子')
        : null
      const footerRight = h('div', { className: 'tote-foot-actions' },
        h('button', { type: 'button', className: 'tote-btn', disabled: busyNow || confirmDelete, onClick: closeModal }, '取消'),
        h('button', { type: 'button', className: 'tote-btn tote-btn-primary', disabled: busyNow || confirmDelete, onClick: save }, busyNow ? '保存中…' : (editing ? '保存修改' : '做好这只袋子')))

      return h(ModalShell, { eyebrow: editing ? '编辑袋子' : '新袋子', title: editing ? '改一改这只袋子' : '做一只新袋子', onClose: closeModal, width: 680, footer: h(React.Fragment, null, footerLeft, footerRight) },
        h('div', { className: 'tote-bag-editor' },
          h('div', { className: 'tote-bag-preview-col' },
            h('div', { className: 'tote-bag-preview' }, h(BagFace, { bag: draftBag, count: inside.length })),
            h('div', { className: 'tote-preview-caption' }, editing ? '改一下，看看它变成什么样。' : '它会出现在陈列室里，随时可以再改。')),
          h('div', { className: 'tote-bag-fields' },
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '袋子名'), h('span', { className: 'tote-counter' }, isCharCounter(name, 24))),
              h('input', { className: 'tote-input', type: 'text', maxLength: 24, value: name, placeholder: '比如：下班后的手作', autoFocus: true, onChange: e => setName(e.target.value) })),
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '吊牌小标语', h('em', null, '可选')), h('span', { className: 'tote-counter' }, isCharCounter(tagline, 48))),
              h('input', { className: 'tote-input', type: 'text', maxLength: 48, value: tagline, placeholder: '一句想印在袋子上的话', onChange: e => setTagline(e.target.value) })),
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '纸袋颜色')),
              h('div', { className: 'tote-swatches' }, BAG_COLORS.map(key => {
                const c = BAG_PALETTE[key]
                return h('button', { key, type: 'button', className: 'tote-swatch' + (color === key ? ' is-active' : ''), title: c.label, 'aria-label': c.label, style: { background: c.bg, color: c.ink }, onClick: () => setColor(key) }, color === key ? h(Glyph, { name: 'check', size: 14, stroke: 2.2 }) : null)
              }))),
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '花纹')),
              h('div', { className: 'tote-patterns' }, PATTERNS.map(key => h('button', { key, type: 'button', className: 'tote-pattern-btn' + (pattern === key ? ' is-active' : ''), title: PATTERN_LABEL[key], 'aria-label': PATTERN_LABEL[key], onClick: () => setPattern(key) }, h('span', { className: 'tote-pattern-chip pat-' + key }), h('span', { className: 'tote-pattern-name' }, PATTERN_LABEL[key]))))),
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '袋子上的小徽记')),
              h('div', { className: 'tote-emblem-grid' }, EMBLEMS.map(key => h('button', { key, type: 'button', className: 'tote-emblem-btn' + (emblem === key ? ' is-active' : ''), title: key, 'aria-label': '徽记 ' + key, onClick: () => setEmblem(key) }, h(Glyph, { name: key, size: 18 }))))),
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '袋面印图', h('em', null, '可选'))),
              h('div', { className: 'tote-print-row' },
                h('button', { type: 'button', className: 'tote-btn tote-btn-small', disabled: uploading || busyNow, onClick: () => fileRef.current && fileRef.current.click() }, h(Glyph, { name: uploading ? 'image' : 'upload', size: 14 }), uploading ? '正在存入…' : (printImage ? '换一张印图' : '上传一张印图')),
                printImage ? h('button', { type: 'button', className: 'tote-link-btn', onClick: () => setPrintImage(null) }, '拿掉印图') : null,
                h('input', { ref: fileRef, type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', style: { display: 'none' }, onChange: pickFile })),
              h('div', { className: 'tote-field-hint' }, 'PNG / JPG / WebP / GIF，不超过 6 MB。印图会铺在袋面上；不传就用纯色纸袋和花纹。')),
            error ? h('div', { className: 'tote-form-error', role: 'alert' }, error) : null,
            confirmDelete ? h('div', { className: 'tote-confirm-box' },
              h('div', { className: 'tote-confirm-title' }, inside.length > 0 ? ('这只是“' + bag.name + '”，里面还有 ' + inside.length + ' 件作品') : ('确定删掉空袋子“' + bag.name + '”？')),
              inside.length > 0 ? h('div', { className: 'tote-confirm-row' },
                h('span', { className: 'tote-confirm-text' }, '作品会搬到：'),
                otherBags.length ? h('select', { className: 'tote-select tote-select-small', value: moveTo, onChange: e => setMoveTo(e.target.value) }, otherBags.map(b => h('option', { key: b.id, value: b.id }, b.name)))
                  : h('span', { className: 'tote-confirm-warn' }, '没有别的袋子可以接住它们。先新建一只袋子，或取消删除。'),
                otherBags.length ? h('button', { type: 'button', className: 'tote-btn tote-btn-danger tote-btn-small', disabled: busyNow, onClick: remove }, '确认搬家并删除') : null)
                : h('div', { className: 'tote-confirm-row' },
                  h('span', { className: 'tote-confirm-text' }, '只删袋子本身，不会动任何作品文件。'),
                  h('button', { type: 'button', className: 'tote-btn tote-btn-danger tote-btn-small', disabled: busyNow, onClick: remove }, '确认删除')),
              h('div', { className: 'tote-confirm-cancel' }, h('button', { type: 'button', className: 'tote-link-btn', disabled: busyNow, onClick: () => { setConfirmDelete(false); setError('') } }, '先不删了'))) : null)))
    }

    // ------------------------------------------------------------------ work modal
    function WorkModal({ workId, bagId }) {
      const snap = useSnap()
      const state = snap.state
      if (!state) return null
      const editing = !!workId
      const work = editing ? state.works.find(w => w.id === workId) : null
      if (editing && !work) return null
      return h(WorkEditor, { key: workId || 'new', work, defaultBagId: bagId || work && work.bagId || state.selectedBagId || (state.bags[0] && state.bags[0].id) })
    }

    function WorkEditor({ work, defaultBagId }) {
      const snap = useSnap()
      const state = snap.state
      const editing = !!work
      const initialIcon = work ? work.icon : { kind: 'builtin', value: 'spark', tint: TINTS[(state.works.length || 0) % TINTS.length] }
      const [name, setName] = useState(work ? work.name : '')
      const [bagId, setBagId] = useState(defaultBagId || '')
      const [summary, setSummary] = useState(work ? work.summary : '')
      const [tagsText, setTagsText] = useState(work && work.tags ? work.tags.join('，') : '')
      const [link, setLink] = useState(work ? work.link : '')
      const [icon, setIcon] = useState(initialIcon)
      const [initialPrompt] = useState(work ? work.artPrompt : '')
      const [artPrompt, setArtPrompt] = useState(work ? work.artPrompt : '')
      const [uploadedNow, setUploadedNow] = useState(false)
      const [uploading, setUploading] = useState(false)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [confirmDelete, setConfirmDelete] = useState(false)
      const fileRef = useRef(null)

      const bags = state.bags
      const editStatus = work ? work.artStatus : 'none'
      const promptNow = artPrompt.trim()
      let nextStatus = 'none'
      if (promptNow) {
        if (uploadedNow) nextStatus = 'done'
        else if (editStatus === 'requested') nextStatus = 'requested'
        else if (editStatus === 'done') nextStatus = promptNow !== initialPrompt ? 'requested' : 'done'
        else nextStatus = 'requested'
      }
      const willRequest = nextStatus === 'requested'
      const promptChanged = promptNow !== initialPrompt
      const busyNow = busy || snap.saving || uploading
      const selectedBag = bags.find(b => b.id === bagId) || null
      const previewBag = selectedBag || { name: '先做一只袋子', color: 'slate', pattern: 'plain', emblem: 'bag', tagline: '', printImage: null }

      const pickFile = async e => {
        const file = e.target && e.target.files && e.target.files[0]
        if (e.target) e.target.value = ''
        if (!file) return
        setError('')
        setUploading(true)
        try {
          const asset = await uploadAsset(file)
          setIcon({ kind: 'image', src: asset.url })
          setUploadedNow(true)
          toast('图标图片已存进本机')
        } catch (err) { setError(err.message || String(err)) } finally { setUploading(false) }
      }
      const chooseBuiltin = value => {
        setUploadedNow(false)
        setIcon(prev => ({ kind: 'builtin', value, tint: prev.kind === 'builtin' ? prev.tint : 'amber' }))
      }
      const chooseTint = tint => {
        setUploadedNow(false)
        setIcon(prev => ({ kind: 'builtin', value: prev.kind === 'builtin' ? prev.value : 'spark', tint }))
      }
      const save = async () => {
        setError('')
        const trimmed = name.trim()
        if (!trimmed) { setError('先给作品起个名字。'); return }
        if (!bagId || !selectedBag) { setError('先选一只袋子。'); return }
        let finalIcon = icon
        if (finalIcon.kind === 'builtin' && !TINTS.includes(finalIcon.tint)) finalIcon = { kind: 'builtin', value: finalIcon.value, tint: 'amber' }
        const payload = {
          name: trimmed, bagId, summary: summary.trim(), tags: tagsText, link: link.trim(),
          icon: finalIcon, artPrompt: artPrompt, artStatus: nextStatus,
        }
        setBusy(true)
        const res = editing
          ? await mutate('/works', { action: 'update', id: work.id, patch: payload })
          : await mutate('/works', Object.assign({ action: 'create' }, payload))
        setBusy(false)
        if (!res) { setError(lastMutationError || '作品没有保存成功，请再试一次。'); return }
        setSnap({ modal: null })
        toast(editing ? '《' + trimmed + '》改好了' : (willRequest ? '《' + trimmed + '》已装进袋子，并放进了待画清单' : '《' + trimmed + '》已装进“' + selectedBag.name + '”'))
      }
      const remove = async () => {
        setBusy(true)
        const res = await mutate('/works', { action: 'delete', id: work.id })
        setBusy(false)
        if (!res) { setError(lastMutationError || '作品没有拿出来，请再试一次。'); return }
        setSnap({ modal: null })
        toast('《' + work.name + '》已从袋子里拿出来（作品文件没动）')
      }

      const iconPreview = icon.kind === 'image'
        ? h('img', { src: icon.src, alt: '图标预览', draggable: false })
        : h('span', { className: 'tote-icon-preview-glyph' }, h(Glyph, { name: icon.value, size: 56, stroke: 1.35 }))

      let artBadge = null
      if (editStatus === 'requested' && !uploadedNow) artBadge = h('span', { className: 'tote-art-badge is-pending' }, h('span', { className: 'tote-badge-dot' }), '已在待画清单')
      else if (editStatus === 'done' && !promptChanged) artBadge = h('span', { className: 'tote-art-badge is-done' }, h(Glyph, { name: 'check', size: 12, stroke: 2 }), '图标已回填')
      else if (promptNow && willRequest) artBadge = h('span', { className: 'tote-art-badge is-pending' }, h('span', { className: 'tote-badge-dot' }), '保存后进待画清单')
      else if (editStatus === 'done' && promptChanged && promptNow) artBadge = h('span', { className: 'tote-art-badge is-pending' }, h('span', { className: 'tote-badge-dot' }), '提示词改过，将重新排队')
      else if (!promptNow) artBadge = h('span', { className: 'tote-art-badge' }, '未申请')

      let saveLabel = editing ? '保存修改' : '装进袋子'
      if (willRequest && (!editing || editStatus !== 'requested' || uploadedNow || promptChanged)) saveLabel = editing ? '保存并放进待画清单' : '装进袋子并放进待画清单'
      const footerLeft = editing
        ? h('button', { type: 'button', className: 'tote-btn tote-btn-danger-quiet', disabled: busyNow || confirmDelete, onClick: () => setConfirmDelete(true) }, h(Glyph, { name: 'trash', size: 14 }), '拿出这件作品')
        : null

      return h(ModalShell, { eyebrow: editing ? '作品详情' : '新作品', title: editing ? '《' + work.name + '》' : '把作品装进来', onClose: closeModal, width: 660,
        footer: h(React.Fragment, null, footerLeft,
          h('div', { className: 'tote-foot-actions' },
            h('button', { type: 'button', className: 'tote-btn', disabled: busyNow || confirmDelete, onClick: closeModal }, '取消'),
            h('button', { type: 'button', className: 'tote-btn tote-btn-primary', disabled: busyNow || confirmDelete, onClick: save }, busyNow ? '保存中…' : saveLabel))) },
        h('div', { className: 'tote-work-form' },
          h('div', { className: 'tote-icon-section' },
            h('div', { className: 'tote-icon-preview' + (icon.kind === 'image' ? ' is-image' : ''), style: icon.kind === 'image' ? undefined : tintStyle(icon.tint) }, iconPreview),
            h('div', { className: 'tote-icon-choices' },
              h('div', { className: 'tote-field-label' }, h('span', null, '封面图标'), h('span', { className: 'tote-label-aside' }, icon.kind === 'image' ? '当前：你上传的图片' : '内置线条图标')),
              h('div', { className: 'tote-icon-grid' }, EMBLEMS.map(key => h('button', {
                key, type: 'button', title: key, 'aria-label': '内置图标 ' + key,
                className: 'tote-icon-choice' + (icon.kind === 'builtin' && icon.value === key ? ' is-active' : ''),
                style: icon.kind === 'builtin' && icon.value === key ? tintStyle(icon.tint) : undefined,
                onClick: () => chooseBuiltin(key),
              }, h(Glyph, { name: key, size: 18 })))),
              h('div', { className: 'tote-icon-under' },
                h('div', { className: 'tote-tint-row', role: 'group', 'aria-label': '图标底色' }, TINTS.map(key => {
                  const t = TINT_PALETTE[key]
                  return h('button', { key, type: 'button', title: '底色：' + t.label, 'aria-label': '底色 ' + t.label, className: 'tote-tint' + (icon.kind === 'builtin' && icon.tint === key ? ' is-active' : ''), style: { background: 'linear-gradient(145deg, ' + t.a + ', ' + t.b + ')' }, onClick: () => chooseTint(key) })
                })),
                h('button', { type: 'button', className: 'tote-btn tote-btn-small tote-upload-btn', disabled: uploading || busyNow, onClick: () => fileRef.current && fileRef.current.click() }, h(Glyph, { name: 'upload', size: 14 }), uploading ? '正在存入…' : '上传自己的图'),
                h('input', { ref: fileRef, type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', style: { display: 'none' }, onChange: pickFile }))),
            ),
          h('div', { className: 'tote-form-grid' },
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '作品名'), h('span', { className: 'tote-counter' }, isCharCounter(name, 48))),
              h('input', { className: 'tote-input', type: 'text', maxLength: 48, value: name, placeholder: '给它一个一眼能认出来的名字', autoFocus: true, onChange: e => setName(e.target.value) })),
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '装在哪个袋子里')),
              bags.length ? h('select', { className: 'tote-select', value: bagId, onChange: e => setBagId(e.target.value) }, bags.map(b => h('option', { key: b.id, value: b.id }, b.name + ' · ' + state.works.filter(w => w.bagId === b.id).length + ' 件')))
                : h('div', { className: 'tote-inline-warn' }, '还没有袋子，先取消并新建一只袋子。'))),
          h('div', { className: 'tote-field' },
            h('div', { className: 'tote-field-label' }, h('span', null, '一两句介绍', h('em', null, '可选')), h('span', { className: 'tote-counter' }, isCharCounter(summary, 800))),
            h('textarea', { className: 'tote-textarea', rows: 3, maxLength: 800, value: summary, placeholder: '它是什么、怎么用、做到哪一步了。过几个月回来看，这几句最值钱。', onChange: e => setSummary(e.target.value) })),
          h('div', { className: 'tote-form-grid' },
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '标签', h('em', null, '用逗号分开，最多 8 个'))),
              h('input', { className: 'tote-input', type: 'text', value: tagsText, maxLength: 220, placeholder: '例如：命令行，插件，画画', onChange: e => setTagsText(e.target.value) })),
            h('div', { className: 'tote-field' },
              h('div', { className: 'tote-field-label' }, h('span', null, '位置或链接', h('em', null, '可选'))),
              h('input', { className: 'tote-input', type: 'text', value: link, maxLength: 500, placeholder: '安装目录、启动方式或网址', onChange: e => setLink(e.target.value) }))),
          h('div', { className: 'tote-art-box' + (willRequest ? ' is-pending' : '') },
            h('div', { className: 'tote-art-head' },
              h('div', { className: 'tote-art-title' }, h('span', { className: 'tote-art-mark' }, h(Glyph, { name: 'wand', size: 17 })), '让肥鱼画图标'),
              artBadge),
            h('div', { className: 'tote-field-label tote-art-label' }, h('span', null, '想要的封面（提示词）', h('em', null, '选填'))),
            h('textarea', { className: 'tote-textarea tote-art-textarea', rows: 3, maxLength: 2000, value: artPrompt, placeholder: '比如：一只趴在作品上的小鲸鱼，暖色纸感，线条简洁，正方形图标', onChange: e => setArtPrompt(e.target.value) }),
            h('div', { className: 'tote-art-hint' },
              h(Glyph, { name: 'wand', size: 13 }),
              h('span', null, promptNow
                ? '存下后这件作品会留在待画清单里；对肥鱼说一声“把手提袋里等画图标的画了”，它就会按提示词画好并回填。不会在后台自动调用模型。'
                : '不填就先用上面的图标。写了想要的画面，保存后会进待画清单，等肥鱼来画。')))
          , error ? h('div', { className: 'tote-form-error', role: 'alert' }, error) : null,
          confirmDelete ? h('div', { className: 'tote-confirm-box' },
            h('div', { className: 'tote-confirm-title' }, '把《' + work.name + '》从“' + (selectedBag ? selectedBag.name : '袋子') + '”里拿出来？'),
            h('div', { className: 'tote-confirm-row' },
              h('span', { className: 'tote-confirm-text' }, '只会删掉袋子里这条作品记录；它原来的文件、程序或网址都不受影响，图标图片也还留在本机。'),
              h('button', { type: 'button', className: 'tote-btn tote-btn-danger tote-btn-small', disabled: busyNow, onClick: remove }, '确认拿出')),
            h('div', { className: 'tote-confirm-cancel' }, h('button', { type: 'button', className: 'tote-link-btn', disabled: busyNow, onClick: () => setConfirmDelete(false) }, '先不拿了'))) : null))
    }

    // ------------------------------------------------------------------ overlay host
    function OverlayHost() {
      const snap = useSnap()
      useEffect(() => { ensureLoaded() }, [])
      let modal = null
      if (snap.modal && snap.state) {
        if (snap.modal.type === 'bag') modal = h(BagModal, { key: 'bag-' + (snap.modal.bagId || 'new'), bagId: snap.modal.bagId })
        else if (snap.modal.type === 'work') modal = h(WorkModal, { key: 'work-' + (snap.modal.workId || 'new'), workId: snap.modal.workId, bagId: snap.modal.bagId })
      }
      const content = h(React.Fragment, null,
        snap.roomOpen && snap.state ? h(RoomView) : null,
        modal,
        h(ToastViewport))
      if (ReactDOM && ReactDOM.createPortal && typeof document !== 'undefined' && document.body) {
        return ReactDOM.createPortal(content, document.body)
      }
      return content
    }

    // ------------------------------------------------------------------ styles
    const CSS = `
.tote-glyph{display:block;flex:0 0 auto}
.tote-side{height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden;color:var(--dsw-alias-label-primary,#f3f3f3);font-family:var(--dsw-font-sans,"Segoe UI","Microsoft YaHei UI",system-ui,sans-serif);font-size:13px;line-height:1.5}
.tote-side *,.tote-room-scrim *,.tote-modal-layer *{box-sizing:border-box}
.tote-side button,.tote-room-scrim button,.tote-modal-layer button{font-family:inherit}
.tote-side-head{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:12px 14px 10px 16px}
.tote-side-heading{display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 auto}
.tote-side-mark{width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;flex:0 0 auto;color:#3a250b;background:linear-gradient(145deg,#f4cf8f,#e0a94e);box-shadow:inset 0 1px 0 rgba(255,255,255,.42),0 2px 6px rgba(0,0,0,.22)}
.tote-side-title{font-size:15px;font-weight:650;letter-spacing:.01em;line-height:1.25;white-space:nowrap}
.tote-side-slogan{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#9ca1a8);line-height:1.4;margin-top:1px;white-space:nowrap}
.tote-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:30px;padding:0 11px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));background:var(--dsw-alias-bg-layer-1,#232324);color:var(--dsw-alias-label-primary,#f3f3f3);font-size:12.5px;font-weight:550;line-height:1;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s,transform .15s,opacity .15s}
.tote-btn:hover{background:var(--dsw-alias-bg-layer-2,#2d2d2f);border-color:var(--dsw-alias-border-l3,rgba(255,255,255,.22))}
.tote-btn:active{transform:translateY(1px)}
.tote-btn:disabled{opacity:.48;cursor:not-allowed;transform:none}
.tote-btn-small{height:28px;padding:0 9px;font-size:12px;border-radius:7px}
.tote-btn-primary{background:#e8b15d;border-color:#e8b15d;color:#2a1a07;font-weight:650;box-shadow:inset 0 1px 0 rgba(255,255,255,.32),0 1px 2px rgba(0,0,0,.2)}
.tote-btn-primary:hover{background:#f1bd6c;border-color:#f1bd6c}
.tote-btn-danger{background:#d95c4f;border-color:#d95c4f;color:#fff;font-weight:600}
.tote-btn-danger:hover{background:#e56b5e;border-color:#e56b5e}
.tote-btn-danger-quiet{color:#e58c82;border-color:rgba(229,140,130,.28);background:transparent}
.tote-btn-danger-quiet:hover{background:rgba(217,92,79,.12);border-color:rgba(229,140,130,.45)}
.tote-btn-room{flex:0 0 auto;height:30px;padding:0 10px;gap:6px;background:var(--dsw-alias-bg-layer-1,#232324)}
.tote-btn-quiet{background:transparent}
.tote-link-btn{background:none;border:none;padding:2px 4px;color:var(--dsw-alias-label-secondary,#b7bcc2);font-size:12px;cursor:pointer;text-decoration:underline;text-decoration-color:rgba(255,255,255,.22);text-underline-offset:2px}
.tote-link-btn:hover{color:var(--dsw-alias-label-primary,#f3f3f3)}
.tote-link-btn:disabled{opacity:.45;cursor:not-allowed}
.tote-side-scroll{flex:1 1 auto;min-height:0;overflow:auto;padding-bottom:16px;scrollbar-width:thin}
.tote-chips{display:flex;gap:7px;overflow-x:auto;padding:2px 16px 10px;scrollbar-width:thin}
.tote-chip{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;height:30px;max-width:190px;padding:0 10px 0 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.07));background:var(--dsw-alias-bg-layer-1,#232324);color:var(--dsw-alias-label-secondary,#b7bcc2);font-size:12px;cursor:pointer;transition:border-color .15s,background .15s,color .15s}
.tote-chip:hover{background:var(--dsw-alias-bg-layer-2,#2d2d2f);color:var(--dsw-alias-label-primary,#f3f3f3)}
.tote-chip.is-active{border-color:rgba(232,177,93,.62);background:rgba(232,177,93,.11);color:var(--dsw-alias-label-primary,#f8f3ea);font-weight:600}
.tote-chip-dot{width:9px;height:9px;border-radius:50%;flex:0 0 auto;box-shadow:inset 0 0 0 1px rgba(0,0,0,.16)}
.tote-chip-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tote-chip-count{font-size:10.5px;opacity:.62;font-variant-numeric:tabular-nums}
.tote-chip-add{border-style:dashed;color:var(--dsw-alias-label-tertiary,#9ca1a8);padding:0 11px 0 8px}
.tote-inv{display:block;padding:0 16px}
.tote-inv-head{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:6px 0 12px}
.tote-inv-titles{min-width:0;flex:1 1 170px}
.tote-inv-title{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:650;letter-spacing:.01em;line-height:1.35;overflow-wrap:anywhere}
.tote-inv-dot{width:10px;height:10px;border-radius:3px;flex:0 0 auto;transform:rotate(-8deg)}
.tote-inv-sub{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#9ca1a8);margin-top:2px;line-height:1.4}
.tote-inv-actions{display:flex;gap:6px;flex:0 0 auto}
.tote-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:12px}
.tote-work-card{display:flex;flex-direction:column;min-width:0;padding:0;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.08));border-radius:14px;overflow:hidden;background:var(--dsw-alias-bg-layer-1,#232324);color:var(--dsw-alias-label-primary,#f3f3f3);cursor:pointer;text-align:left;box-shadow:0 1px 2px rgba(0,0,0,.16);transition:transform .16s,border-color .16s,box-shadow .16s}
.tote-work-card:hover{transform:translateY(-2px);border-color:rgba(232,177,93,.5);box-shadow:0 8px 20px rgba(0,0,0,.28)}
.tote-work-card:active{transform:translateY(0)}
.tote-work-art{position:relative;aspect-ratio:1.12/1;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#333}
.tote-work-art::before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.34) 1px,transparent 1.2px);background-size:12px 12px;opacity:.5;pointer-events:none}
.tote-work-art.is-image{background:#1c1c1d}
.tote-work-art.is-image img{width:100%;height:100%;display:block;object-fit:cover}
.tote-work-glyph{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;width:66px;height:66px;border-radius:20px;background:rgba(255,255,255,.27);box-shadow:inset 0 1px 0 rgba(255,255,255,.36),0 4px 12px rgba(0,0,0,.10);transform:rotate(-2deg)}
.tote-work-flag{position:absolute;top:7px;right:7px;z-index:2;padding:2px 7px;border-radius:999px;background:rgba(28,22,14,.76);color:#f7dca6;border:1px solid rgba(247,220,166,.35);font-size:10.5px;font-weight:600;line-height:1.5;backdrop-filter:blur(4px)}
.tote-work-meta{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:8px 10px 10px;min-width:0;width:100%}
.tote-work-name{font-size:12.5px;font-weight:600;line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.tote-work-summary{font-size:11px;line-height:1.55;color:var(--dsw-alias-label-secondary,#aeb2b7);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;max-width:100%}
.tote-work-tags{display:flex;flex-wrap:wrap;gap:4px;max-height:42px;overflow:hidden;max-width:100%}
.tote-work-tag{font-size:10px;line-height:1.2;padding:3px 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#2d2d2f);color:var(--dsw-alias-label-secondary,#b7bcc2);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.tote-work-link{font-size:10.5px;line-height:1.5;color:#d9ac6a;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-decoration:none}
a.tote-work-link:hover{text-decoration:underline}
.tote-work-card:focus-visible{outline:2px solid #efbf72;outline-offset:2px}
.tote-empty{margin:8px 0 6px;padding:34px 20px 30px;border:1px dashed var(--dsw-alias-border-l2,rgba(255,255,255,.15));border-radius:16px;background:var(--dsw-alias-bg-layer-1,#232324);text-align:center}
.tote-empty-art{margin:0 auto 12px;width:72px;height:72px;border-radius:22px;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#f2cf95,#ddab60);color:#3b260b;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 5px 14px rgba(0,0,0,.22);transform:rotate(-3deg)}
.tote-empty-title{font-size:14px;font-weight:650;margin-bottom:5px}
.tote-empty-text{max-width:320px;margin:0 auto 16px;font-size:12px;line-height:1.7;color:var(--dsw-alias-label-secondary,#a6abb1)}
.tote-side-foot{display:flex;align-items:center;justify-content:center;gap:5px;padding:22px 12px 4px;font-size:11px;color:var(--dsw-alias-label-quaternary,#7f858c)}
.tote-side-loading{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:30px;text-align:center}
.tote-spinner{width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,.14);border-top-color:#e8b15d;animation:tote-spin .8s linear infinite;margin-bottom:12px}
@keyframes tote-spin{to{transform:rotate(360deg)}}
.tote-loading-title,.tote-error-title{font-size:13.5px;font-weight:600;margin-bottom:5px}
.tote-loading-sub,.tote-error-text{font-size:12px;color:var(--dsw-alias-label-tertiary,#9ca1a8);max-width:320px;line-height:1.6;margin-bottom:14px;overflow-wrap:anywhere}
.tote-mini-warn{display:flex;justify-content:space-between;gap:8px;margin:8px 16px 0;padding:7px 10px;border-radius:8px;background:rgba(217,92,79,.12);color:#f0a297;font-size:11.5px}
.tote-mini-warn button{background:none;border:none;color:inherit;text-decoration:underline;cursor:pointer;padding:0;font-size:11.5px}
/* ---------- bag face ---------- */
.tote-bag-face{position:relative;width:100%;padding-top:23px;color:var(--bag-ink);filter:drop-shadow(0 14px 16px rgba(0,0,0,.22));transition:transform .2s cubic-bezier(.2,.8,.2,1),filter .2s}
.tote-bag-handle{position:absolute;left:50%;top:0;width:84px;height:44px;transform:translateX(-50%);color:var(--bag-ink);z-index:0}
.tote-bag-body{position:relative;z-index:1;display:flex;flex-direction:column;min-height:186px;padding:15px 14px 13px;border-radius:9px 9px 17px 17px;background-color:var(--bag-bg);color:var(--bag-ink);overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.26),inset 0 -10px 18px rgba(0,0,0,.065),0 3px 0 rgba(0,0,0,.08);transition:box-shadow .18s,outline-color .18s}
.tote-bag-body::before{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(255,255,255,.10),rgba(255,255,255,0) 16%,rgba(0,0,0,0) 82%,rgba(0,0,0,.07)),repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 1px,transparent 1px 3px);z-index:3}
.tote-bag-fold{position:absolute;left:0;right:0;top:0;height:31px;background:linear-gradient(180deg,rgba(255,255,255,.26),rgba(255,255,255,.05) 62%,rgba(0,0,0,.055));border-bottom:1px solid rgba(0,0,0,.12);box-shadow:0 1px 0 rgba(255,255,255,.12);pointer-events:none;z-index:2}
.tote-bag-pattern{position:absolute;inset:0;pointer-events:none;z-index:1;opacity:.62}
.tote-bag-pattern.pat-dots,.tote-pattern-chip.pat-dots{background-image:radial-gradient(rgba(255,255,255,.36) 1.25px,transparent 1.4px);background-size:11px 11px}
.tote-bag-pattern.pat-stripes,.tote-pattern-chip.pat-stripes{background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.23) 0 2px,transparent 2px 11px)}
.tote-bag-pattern.pat-grid,.tote-pattern-chip.pat-grid{background-image:linear-gradient(rgba(255,255,255,.24) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.24) 1px,transparent 1px);background-size:13px 13px}
.tote-bag-pattern.pat-waves,.tote-pattern-chip.pat-waves{background-image:repeating-radial-gradient(circle at 50% 120%,transparent 0 7px,rgba(255,255,255,.30) 8px 9px,transparent 10px 15px);background-size:30px 16px}
.tote-bag-pattern.pat-confetti,.tote-pattern-chip.pat-confetti{background-image:radial-gradient(circle at 18% 22%,rgba(255,255,255,.38) 0 2px,transparent 2.5px),radial-gradient(circle at 72% 38%,rgba(255,255,255,.3) 0 1.5px,transparent 2px),linear-gradient(38deg,transparent 46%,rgba(255,255,255,.25) 47% 53%,transparent 54%),radial-gradient(circle at 32% 78%,rgba(255,255,255,.28) 0 1.5px,transparent 2px),radial-gradient(circle at 86% 86%,rgba(255,255,255,.32) 0 2px,transparent 2.5px);background-size:54px 46px}
.tote-bag-pattern.pat-plain,.tote-pattern-chip.pat-plain{background-image:none}
.tote-bag-hole{position:absolute;top:11px;width:6px;height:6px;border-radius:50%;background:rgba(0,0,0,.30);box-shadow:inset 0 1px 1px rgba(0,0,0,.35),0 1px 0 rgba(255,255,255,.16);z-index:4;pointer-events:none}
.tote-bag-hole-l{left:22%}.tote-bag-hole-r{right:22%}
.tote-bag-content{position:relative;z-index:5;flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:12px;min-width:0}
.tote-bag-top{display:flex;align-items:center;gap:8px;min-height:38px}
.tote-bag-emblem{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:0 0 auto;background:rgba(255,255,255,.25);box-shadow:inset 0 1px 0 rgba(255,255,255,.36),0 2px 5px rgba(0,0,0,.09);margin-top:2px}
.tote-bag-count{margin-left:auto;font-size:11px;font-weight:600;line-height:1.4;padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.23);border:1px solid rgba(255,255,255,.19);white-space:nowrap;font-variant-numeric:tabular-nums}
.tote-bag-edit{width:25px;height:25px;padding:0;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.18);color:inherit;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto;opacity:.72;transition:opacity .15s,background .15s}
.tote-bag-edit:hover,.tote-bag-edit:focus-visible{opacity:1;background:rgba(255,255,255,.34);outline:none}
.tote-bag-foot{min-width:0}
.tote-bag-name{font-family:var(--dsw-font-serif,ui-serif,"Noto Serif CJK SC","Songti SC","STZhongsong",Georgia,serif);font-size:17.5px;font-weight:700;line-height:1.3;letter-spacing:.015em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;text-shadow:0 1px 0 rgba(255,255,255,.10)}
.tote-bag-tag{margin-top:4px;font-size:11.5px;line-height:1.5;opacity:.72;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* ---------- big room ---------- */
.tote-room-scrim{position:fixed;inset:0;z-index:2147482900;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(8,9,10,.72);backdrop-filter:blur(7px) saturate(.9);color:var(--dsw-alias-label-primary,#f3f3f3);font-family:var(--dsw-font-sans,"Segoe UI","Microsoft YaHei UI",system-ui,sans-serif);font-size:13px;line-height:1.5;animation:tote-fade-in .18s ease-out both}
@keyframes tote-fade-in{from{opacity:0}to{opacity:1}}
.tote-room-panel{width:min(1240px,calc(100vw - 48px));height:min(840px,calc(100vh - 48px));display:flex;flex-direction:column;overflow:hidden;border-radius:24px;border:1px solid rgba(255,255,255,.11);background:radial-gradient(900px 340px at 12% 0%,rgba(232,177,93,.10),transparent 62%),radial-gradient(700px 320px at 92% 8%,rgba(84,166,160,.075),transparent 60%),var(--dsw-alias-bg-layer-1,#1f1f20);box-shadow:0 36px 90px rgba(0,0,0,.6),0 2px 0 rgba(255,255,255,.05) inset;animation:tote-room-in .24s cubic-bezier(.2,.8,.2,1) both}
@keyframes tote-room-in{from{opacity:0;transform:translateY(12px) scale(.985)}to{opacity:1;transform:none}}
.tote-room-head{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:17px 22px 15px 24px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.07))}
.tote-room-brand{display:flex;align-items:center;gap:12px;min-width:0}
.tote-room-mark{width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;flex:0 0 auto;color:#3a250b;background:linear-gradient(145deg,#f4cf8f,#dfa74a);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 3px 10px rgba(0,0,0,.25)}
.tote-room-eyebrow{font-size:10.5px;font-weight:600;letter-spacing:.22em;color:#d9ac6a;line-height:1.3;margin-bottom:1px}
.tote-room-title{font-family:var(--dsw-font-serif,ui-serif,"Noto Serif CJK SC","Songti SC","STZhongsong",Georgia,serif);font-size:22px;font-weight:700;letter-spacing:.035em;line-height:1.3}
.tote-room-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.tote-room-tools .tote-btn{height:32px;padding:0 12px;border-radius:9px;font-size:12.5px}
.tote-room-stage{flex:1 1 auto;min-height:0;overflow:auto;padding:16px 20px 14px;scrollbar-width:thin}
.tote-room-floor{position:relative;width:100%;border-radius:19px;overflow:hidden;border:1px solid rgba(255,255,255,.07);background:radial-gradient(900px 420px at 30% 0%,rgba(255,233,197,.055),transparent 70%),radial-gradient(700px 420px at 90% 100%,rgba(124,186,180,.05),transparent 70%),linear-gradient(180deg,#242425,#1c1c1d);box-shadow:inset 0 1px 0 rgba(255,255,255,.045),inset 0 10px 30px rgba(0,0,0,.22)}
.tote-room-floor::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(rgba(255,255,255,.075) 1px,transparent 1.2px);background-size:20px 20px;mask-image:linear-gradient(180deg,rgba(0,0,0,.85),rgba(0,0,0,.35))}
.tote-room-floor-label{position:absolute;left:18px;top:14px;display:flex;align-items:center;gap:8px;font-size:10.5px;letter-spacing:.12em;color:rgba(255,255,255,.32);z-index:2;pointer-events:none;user-select:none}
.tote-room-floor-line{display:inline-block;width:18px;height:1px;background:rgba(232,177,93,.55)}
.tote-room-bag{position:absolute;width:clamp(172px,17vw,204px);transform:translate(-50%,-50%);z-index:3;outline:none;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;border-radius:20px;transition:left .2s cubic-bezier(.2,.8,.2,1),top .2s cubic-bezier(.2,.8,.2,1);-webkit-tap-highlight-color:transparent}
.tote-room-bag:hover .tote-bag-face{transform:translateY(-4px) rotate(-.55deg)}
.tote-room-bag:focus-visible .tote-bag-body{outline:2px solid #f4cc86;outline-offset:4px}
.tote-room-bag.is-selected .tote-bag-body{outline:2px solid #efbf72;outline-offset:4px;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 0 30px rgba(232,177,93,.20),0 3px 0 rgba(0,0,0,.08)}
.tote-room-bag.is-selected .tote-bag-face{filter:drop-shadow(0 16px 20px rgba(0,0,0,.30))}
.tote-room-bag.is-dragging{z-index:9;cursor:grabbing;transition:none}
.tote-room-bag.is-dragging .tote-bag-face{transform:scale(1.045) rotate(1.2deg);filter:drop-shadow(0 26px 24px rgba(0,0,0,.42));transition:none;cursor:grabbing}
.tote-room-bag.is-opening{z-index:10}
.tote-room-bag.is-opening .tote-bag-face{animation:tote-open-bag .42s cubic-bezier(.32,.02,.22,1) both;transform-origin:50% 78%}
.tote-room-floor.is-opening .tote-room-bag:not(.is-opening){opacity:.42;transition:opacity .25s}
@keyframes tote-open-bag{0%{transform:scale(1) rotate(0);opacity:1}26%{transform:scale(1.075) rotate(-2.2deg);opacity:1}55%{transform:scale(1.045) rotate(1.5deg) translateY(-4px);opacity:1}100%{transform:scale(.86) rotate(0) translateY(20px);opacity:0}}
.tote-room-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px;z-index:1}
.tote-room-empty-icon{width:82px;height:82px;border-radius:26px;display:flex;align-items:center;justify-content:center;margin-bottom:16px;color:#3a260b;background:linear-gradient(145deg,#f2cf95,#dba552);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 8px 24px rgba(0,0,0,.28);transform:rotate(-3deg)}
.tote-room-empty-title{font-family:var(--dsw-font-serif,ui-serif,"Noto Serif CJK SC","Songti SC",Georgia,serif);font-size:20px;font-weight:700;margin-bottom:6px}
.tote-room-empty-text{font-size:12.5px;color:var(--dsw-alias-label-secondary,#aeb2b7);max-width:360px;line-height:1.7;margin-bottom:18px}
.tote-room-empty .tote-btn-room-empty{height:34px;padding:0 15px}
.tote-room-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:10px 24px 13px}
.tote-room-hints{display:flex;align-items:center;gap:7px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#989da3);flex-wrap:wrap}
.tote-hint-chip{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.tote-hint-sep{opacity:.45}
.tote-room-status{display:flex;align-items:center;gap:12px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#989da3);min-width:0}
.tote-room-current{color:#d9b47c;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tote-saving{display:inline-flex;align-items:center;gap:5px;color:#d9b47c}
.tote-saving-dot{width:6px;height:6px;border-radius:50%;background:#e8b15d;animation:tote-pulse .9s ease-in-out infinite}
@keyframes tote-pulse{0%,100%{opacity:.35}50%{opacity:1}}
.tote-saved{white-space:nowrap}
/* ---------- modals ---------- */
.tote-modal-layer{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(6,7,8,.62);backdrop-filter:blur(5px);font-family:var(--dsw-font-sans,"Segoe UI","Microsoft YaHei UI",system-ui,sans-serif);font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary,#f3f3f3);animation:tote-modal-bg .16s ease-out both}
@keyframes tote-modal-bg{from{opacity:0}to{opacity:1}}
.tote-modal{max-height:calc(100vh - 40px);display:flex;flex-direction:column;overflow:hidden;border-radius:20px;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.13));background:var(--dsw-alias-bg-layer-1,#222224);box-shadow:0 30px 80px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.06);animation:tote-modal-in .2s cubic-bezier(.2,.8,.2,1) both}
@keyframes tote-modal-in{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}
.tote-modal-head{flex:0 0 auto;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:19px 22px 13px 24px}
.tote-eyebrow{font-size:10.5px;font-weight:650;letter-spacing:.16em;color:#d8ab69;margin-bottom:3px}
.tote-modal-title{font-family:var(--dsw-font-serif,ui-serif,"Noto Serif CJK SC","Songti SC",Georgia,serif);font-size:19px;font-weight:700;line-height:1.35;letter-spacing:.015em;overflow-wrap:anywhere}
.tote-modal-x{width:30px;height:30px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary,#b7bcc2);display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}
.tote-modal-x:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.08));color:var(--dsw-alias-label-primary,#f3f3f3)}
.tote-modal-body{flex:1 1 auto;min-height:0;overflow:auto;padding:2px 24px 18px;scrollbar-width:thin}
.tote-modal-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 22px 15px 24px;border-top:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.075));background:rgba(0,0,0,.08)}
.tote-foot-actions{display:flex;gap:8px;margin-left:auto}
.tote-modal-foot .tote-btn{height:34px;padding:0 14px;border-radius:9px;font-size:13px}
.tote-field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px;min-width:0}
.tote-field-label{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#c9ccd0);letter-spacing:.01em;line-height:1.4}
.tote-field-label em{font-style:normal;font-weight:400;font-size:11px;color:var(--dsw-alias-label-tertiary,#949aa1);margin-left:5px}
.tote-counter{font-weight:400;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#858b93);font-variant-numeric:tabular-nums;white-space:nowrap}
.tote-label-aside{font-weight:400;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#949aa1);white-space:nowrap}
.tote-input,.tote-textarea,.tote-select{width:100%;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.13));background:var(--dsw-alias-bg-base,#171719);color:var(--dsw-alias-label-primary,#f3f3f3);border-radius:10px;padding:8px 11px;font-family:inherit;font-size:13px;line-height:1.55;outline:none;transition:border-color .15s,box-shadow .15s,background .15s}
.tote-input{height:36px}
.tote-textarea{display:block;resize:vertical;min-height:82px}
.tote-select{height:36px;padding-right:30px;cursor:pointer}
.tote-select option{background:#222224;color:#f3f3f3}
.tote-input::placeholder,.tote-textarea::placeholder{color:var(--dsw-alias-label-quaternary,#7c828a)}
.tote-input:hover,.tote-textarea:hover,.tote-select:hover{border-color:var(--dsw-alias-border-l3,rgba(255,255,255,.22))}
.tote-input:focus,.tote-textarea:focus,.tote-select:focus{border-color:#e0aa55;box-shadow:0 0 0 3px rgba(232,177,93,.15);background:var(--dsw-alias-bg-base,#171719)}
.tote-field-hint{font-size:11px;color:var(--dsw-alias-label-tertiary,#8f959c);line-height:1.6}
.tote-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.tote-form-grid .tote-field{min-width:0}
.tote-form-error{margin:2px 0 12px;padding:8px 11px;border-radius:9px;background:rgba(217,92,79,.14);border:1px solid rgba(217,92,79,.3);color:#f2a298;font-size:12px;line-height:1.55;overflow-wrap:anywhere}
.tote-inline-warn{padding:8px 10px;border-radius:9px;background:rgba(232,177,93,.10);color:#e2bc84;font-size:12px}
/* bag modal */
.tote-bag-editor{display:grid;grid-template-columns:208px minmax(0,1fr);gap:22px;align-items:start}
.tote-bag-preview-col{position:sticky;top:0;padding:12px 0 0}
.tote-bag-preview{width:196px;margin:0 auto}
.tote-bag-preview .tote-bag-body{min-height:202px}
.tote-preview-caption{text-align:center;font-size:11px;color:var(--dsw-alias-label-tertiary,#8f959c);line-height:1.6;margin-top:10px;padding:0 8px}
.tote-bag-fields{min-width:0}
.tote-swatches{display:flex;flex-wrap:wrap;gap:8px}
.tote-swatch{width:27px;height:27px;border-radius:50%;border:2px solid transparent;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;box-shadow:0 0 0 1px rgba(0,0,0,.18),inset 0 1px 0 rgba(255,255,255,.32);transition:transform .12s,box-shadow .12s}
.tote-swatch:hover{transform:scale(1.1)}
.tote-swatch.is-active{box-shadow:0 0 0 2px #222224,0 0 0 4px #efbf72;transform:scale(1.04)}
.tote-patterns{display:flex;flex-wrap:wrap;gap:7px}
.tote-pattern-btn{display:flex;flex-direction:column;align-items:center;gap:3px;padding:4px 3px 3px;width:48px;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--dsw-alias-label-tertiary,#9aa0a6);cursor:pointer}
.tote-pattern-btn:hover{background:rgba(255,255,255,.05);color:var(--dsw-alias-label-primary,#f3f3f3)}
.tote-pattern-btn.is-active{background:rgba(232,177,93,.12);border-color:rgba(232,177,93,.55);color:#f0c17c}
.tote-pattern-chip{width:32px;height:28px;border-radius:7px;background-color:#91806b;background-blend-mode:normal;display:block;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}
.tote-pattern-name{font-size:10px;line-height:1.2;white-space:nowrap}
.tote-emblem-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:5px}
.tote-emblem-btn{height:30px;padding:0;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary,#b6bbc0);display:flex;align-items:center;justify-content:center;cursor:pointer}
.tote-emblem-btn:hover{background:rgba(255,255,255,.07);color:var(--dsw-alias-label-primary,#f3f3f3)}
.tote-emblem-btn.is-active{background:rgba(232,177,93,.14);border-color:rgba(232,177,93,.55);color:#f2c37e}
.tote-print-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tote-confirm-box{margin-top:10px;padding:11px 12px;border-radius:11px;border:1px solid rgba(217,92,79,.28);background:rgba(217,92,79,.075)}
.tote-confirm-title{font-size:12.5px;font-weight:600;color:#f0b3aa;line-height:1.55;margin-bottom:7px}
.tote-confirm-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tote-confirm-text{font-size:11.5px;color:var(--dsw-alias-label-secondary,#b0b5ba);line-height:1.6;flex:1 1 170px;min-width:0}
.tote-confirm-warn{font-size:11.5px;color:#efb2a8;line-height:1.6;flex:1 1 100%}
.tote-confirm-cancel{margin-top:5px}
.tote-select-small{height:28px;font-size:12px;padding:4px 8px;width:auto;max-width:170px;flex:0 1 auto}
/* work modal */
.tote-icon-section{display:flex;gap:16px;align-items:flex-start;margin-bottom:16px}
.tote-icon-preview{width:108px;height:108px;border-radius:19px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.42),0 5px 14px rgba(0,0,0,.22);position:relative}
.tote-icon-preview::after{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.32) 1px,transparent 1.2px);background-size:11px 11px;opacity:.55;pointer-events:none}
.tote-icon-preview-glyph{position:relative;z-index:1;transform:rotate(-2deg)}
.tote-icon-preview.is-image{background:#161618}
.tote-icon-preview.is-image::after{display:none}
.tote-icon-preview img{width:100%;height:100%;object-fit:cover;display:block}
.tote-icon-choices{flex:1 1 auto;min-width:0}
.tote-icon-grid{display:grid;grid-template-columns:repeat(6,34px);gap:5px;margin:7px 0 7px}
.tote-icon-choice{width:34px;height:32px;padding:0;border-radius:8px;border:1px solid transparent;background:rgba(255,255,255,.055);color:var(--dsw-alias-label-secondary,#c4c8cc);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .12s,box-shadow .12s}
.tote-icon-choice:hover{background:rgba(255,255,255,.11);color:#fff;transform:translateY(-1px)}
.tote-icon-choice.is-active{box-shadow:0 0 0 2px #222224,0 0 0 4px #efbf72;color:inherit}
.tote-icon-under{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.tote-tint-row{display:flex;align-items:center;gap:5px}
.tote-tint{width:20px;height:20px;border-radius:50%;border:none;padding:0;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22),0 0 0 1px rgba(0,0,0,.2)}
.tote-tint:hover{transform:scale(1.1)}
.tote-tint.is-active{box-shadow:0 0 0 2px #222224,0 0 0 3.5px #efbf72}
.tote-upload-btn{margin-left:auto}
.tote-art-box{margin-top:2px;padding:12px 13px 11px;border-radius:13px;border:1px solid var(--dsw-alias-border-l1,rgba(255,255,255,.085));background:rgba(255,255,255,.022);transition:border-color .18s,background .18s}
.tote-art-box.is-pending{border-color:rgba(232,177,93,.32);background:rgba(232,177,93,.045)}
.tote-art-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:9px;flex-wrap:wrap}
.tote-art-title{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:650;color:var(--dsw-alias-label-primary,#f3f3f3)}
.tote-art-mark{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:rgba(232,177,93,.15);color:#edbb6e}
.tote-art-badge{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:999px;font-size:10.5px;font-weight:550;white-space:nowrap;background:rgba(255,255,255,.055);color:var(--dsw-alias-label-tertiary,#989da3);border:1px solid transparent}
.tote-art-badge.is-pending{background:rgba(232,177,93,.13);color:#f0c37f;border-color:rgba(232,177,93,.26)}
.tote-art-badge.is-done{background:rgba(110,183,148,.13);color:#9cd4b4;border-color:rgba(110,183,148,.24)}
.tote-badge-dot{width:5px;height:5px;border-radius:50%;background:currentColor}
.tote-art-label{margin-bottom:6px}
.tote-art-textarea{min-height:72px;background:rgba(0,0,0,.15)}
.tote-art-hint{display:flex;gap:6px;align-items:flex-start;margin-top:8px;font-size:11px;line-height:1.65;color:var(--dsw-alias-label-tertiary,#949aa1)}
.tote-art-hint .tote-glyph{margin-top:2px;color:#d9ac6a;flex:0 0 auto}
/* toasts */
.tote-toast-layer{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483600;pointer-events:none;display:flex;justify-content:center;max-width:calc(100vw - 32px)}
.tote-toast{display:flex;align-items:center;gap:8px;padding:9px 14px;border-radius:11px;background:#2b2b2d;border:1px solid rgba(255,255,255,.14);color:#f3f3f3;font-size:12.5px;font-family:var(--dsw-font-sans,"Segoe UI","Microsoft YaHei UI",system-ui,sans-serif);line-height:1.5;box-shadow:0 12px 34px rgba(0,0,0,.45);animation:tote-toast-in .22s cubic-bezier(.2,.8,.2,1) both;overflow-wrap:anywhere}
.tote-toast-dot{width:7px;height:7px;border-radius:50%;background:#e8b15d;flex:0 0 auto}
.tote-toast.is-error{border-color:rgba(217,92,79,.45);background:#2f2323;color:#ffd7d1}
.tote-toast.is-error .tote-toast-dot{background:#e06a5d}
@keyframes tote-toast-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (max-width:760px){
  .tote-bag-editor{grid-template-columns:1fr}
  .tote-bag-preview-col{position:static;padding-top:0}
  .tote-bag-preview{width:176px}
  .tote-form-grid{grid-template-columns:1fr;gap:0}
  .tote-room-scrim{padding:10px}
  .tote-room-panel{width:calc(100vw - 20px);height:calc(100vh - 20px);border-radius:17px}
  .tote-room-head{padding:12px 14px;flex-wrap:wrap}
  .tote-room-title{font-size:19px}
  .tote-room-stage{padding:10px 10px 8px}
  .tote-room-foot{padding:8px 14px 10px}
  .tote-room-bag{width:156px}
  .tote-bag-body{min-height:168px;padding:13px 11px 11px}
  .tote-bag-name{font-size:15.5px}
  .tote-emblem-grid{grid-template-columns:repeat(6,1fr)}
  .tote-icon-section{gap:12px}
  .tote-icon-preview{width:92px;height:92px;border-radius:16px}
  .tote-icon-grid{grid-template-columns:repeat(6,32px)}
  .tote-icon-choice{width:32px}
}
@media (prefers-reduced-motion:reduce){
  .tote-room-panel,.tote-modal,.tote-room-scrim,.tote-modal-layer,.tote-toast{animation:none}
  .tote-room-bag,.tote-bag-face,.tote-work-card{transition:none}
}
`
    function injectStyle() {
      if (typeof document === 'undefined') return
      const existing = document.getElementById('dsh-works-tote-style')
      if (existing) existing.remove()
      const el = document.createElement('style')
      el.id = 'dsh-works-tote-style'
      el.textContent = CSS
      document.head.appendChild(el)
    }

    return {
      name: 'dsh-works-tote',
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        injectStyle()

        ctx.inject(['sidebarRight', 'sidebarRightTabs'], owner => {
          const tabs = owner.sidebarRightTabs || (typeof owner.get === 'function' ? owner.get('sidebarRightTabs') : undefined)
          if (!tabs) { console.warn('[dsh-works-tote] sidebarRightTabs unavailable'); return }
          const title = () => '作品手提袋'
          const GuideGlyph = ({ size = 22, className } = {}) => h('svg', {
            width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
            strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', className, 'aria-hidden': true,
            style: { color: '#f2c260' },
          },
            h('path', { d: 'M5.2 8.4h13.6l1.3 11a1.6 1.6 0 0 1-1.6 1.8h-13a1.6 1.6 0 0 1-1.6-1.8z' }),
            h('path', { d: 'M8.6 8.4V6.7a3.4 3.4 0 0 1 6.8 0v1.7' }),
            h('path', { d: 'M12 11.8l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3z', fill: 'currentColor', stroke: 'none' }),
          )
          owner.effect(() => tabs.register({
            id: TAB_KIND,
            kind: TAB_KIND,
            priority: 'extension',
            title,
            guide: [{ order: 45, title, icon: GuideGlyph, description: () => '把做好的作品自由分装进纸袋；侧栏背包常驻，一键弹出陈列室' }],
          }), 'dsh-works-tote: tab type')
          owner.slots.inject('sidebar.right.pane.tab', () => owner.slots.register({
            name: 'sidebar.right.pane.tab',
            key: TAB_KIND,
            label: title,
            locale: TAB_KIND,
          }, SidebarTab))
        })

        ctx.inject(['slots'], slotCtx => {
          slotCtx.effect(() => slotCtx.slots.register({
            name: 'shell.overlay',
            id: 'dsh-works-tote-room',
            order: 120,
            label: '作品手提袋',
          }, OverlayHost), 'dsh-works-tote: overlay room')
        })
      },
    }
  },
})
