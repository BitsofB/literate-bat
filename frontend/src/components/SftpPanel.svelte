<script>
  import { createEventDispatcher } from 'svelte'
  import { parseLogContentToArray, enrichTransactions } from '../lib/parser.js'
  import { processVirtualChunk, initIndexedDB, saveTransactionsToDB, clearIndexedDB, loadLightTransactionsFromDB } from '../lib/indexedDB.js'
  import { keepDetailData } from '../stores/logData.js'

  const dispatch = createEventDispatcher()

  const EQUIPMENT = {
    KE1:     { label: 'KE1',     group: 'Coating',      large: false },
    KE2:     { label: 'KE2',     group: 'Coating',      large: false },
    KA1_MC:  { label: 'KA1 MC',  group: 'Stack & Bake', large: false },
    KA1_OPC: { label: 'KA1 OPC', group: 'Stack & Bake', large: false },
    KA2_MC:  { label: 'KA2 MC',  group: 'Stack & Bake', large: false },
    KA2_OPC: { label: 'KA2 OPC', group: 'Stack & Bake', large: false },
    KA3_MC:  { label: 'KA3 MC',  group: 'Stack & Bake', large: false },
    KA3_OPC: { label: 'KA3 OPC', group: 'Stack & Bake', large: false },
    KA4_MC:  { label: 'KA4 MC',  group: 'Stack & Bake', large: false },
    KA4_OPC: { label: 'KA4 OPC', group: 'Stack & Bake', large: false },
    KV_MC:   { label: 'KV MC',   group: 'Slitting',     large: false },
    KV_OPC:  { label: 'KV OPC',  group: 'Slitting',     large: true  },
  }
  const KV_OPC_MAX_DAYS = 3

  export let open = false

  let selectedEq = new Set(Object.keys(EQUIPMENT))
  let startDate = ''
  let endDate = ''
  let fetching = false
  let progressPct = 0
  let progressText = ''
  let showProgress = false
  let resultBadges = []
  let error = ''

  function toggle() { open = !open }

  function setQuickDate(days) {
    const now = new Date()
    endDate = now.toISOString().split('T')[0]
    startDate = new Date(now - (days - 1) * 864e5).toISOString().split('T')[0]
  }

  function selectGroup(g) {
    selectedEq = g === 'all'
      ? new Set(Object.keys(EQUIPMENT))
      : new Set(Object.entries(EQUIPMENT).filter(([, v]) => v.group === g).map(([k]) => k))
  }

  $: coverageNote = (() => {
    if (!startDate || !endDate) return ''
    const ep1 = new Date(new Date(endDate).getTime() + 864e5).toISOString().split('T')[0]
    return `📋 UTC Range: ${startDate} ~ ${ep1} | Cached files skipped, today's files re-fetched`
  })()

  async function monitorProgress(sessionId) {
    return new Promise(resolve => {
      const es = new EventSource('/api/progress/' + sessionId)
      es.onmessage = e => {
        const d = JSON.parse(e.data)
        progressPct = d.total_eq > 0 ? Math.round(d.current_eq / d.total_eq * 100) : 0
        progressText = d.status
        if (d.done) {
          es.close()
          progressPct = 100
          if (d.results) {
            let nNew = 0, nCached = 0, nRefresh = 0, nErr = 0
            d.results.forEach(r => {
              nNew += r.files.length
              nCached += r.cached.length
              nRefresh += r.refreshed.length
              nErr += r.errors.length
            })
            resultBadges = [
              nNew     && { cls: 'new',       text: `New ${nNew}` },
              nCached  && { cls: 'cached',    text: `Cached ${nCached}` },
              nRefresh && { cls: 'refreshed', text: `Refreshed ${nRefresh}` },
              nErr     && { cls: 'error',     text: `Errors ${nErr}` },
            ].filter(Boolean)
          }
          resolve()
        }
      }
      es.onerror = () => { es.close(); resolve() }
    })
  }

  async function startFetch() {
    const equipment = [...selectedEq]
    if (!equipment.length) { error = 'Select at least one data source'; return }
    if (!startDate || !endDate) { error = 'Select date range'; return }
    const days = Math.ceil((new Date(endDate) - new Date(startDate)) / 864e5) + 1
    if (equipment.includes('KV_OPC') && days > KV_OPC_MAX_DAYS) {
      error = `KV OPC: max ${KV_OPC_MAX_DAYS} days (selected: ${days} days)`
      return
    }
    error = ''
    fetching = true
    showProgress = true
    progressPct = 0
    resultBadges = []

    try {
      const resp = await fetch('/api/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ equipment, start_date: startDate, end_date: endDate }),
      })
      const data = await resp.json()
      if (!resp.ok) { error = data.error || 'Fetch failed'; fetching = false; return }

      await monitorProgress(data.session_id)

      const filesResp = await fetch('/api/files?' + equipment.map(e => 'eq=' + e).join('&') + '&start=' + startDate + '&end=' + endDate)
      const filesData = await filesResp.json()
      const logFiles = (filesData.files || []).filter(f => f.filename.endsWith('.log'))

      if (!logFiles.length) {
        resultBadges = [{ cls: 'error', text: 'No log files' }]
        fetching = false
        return
      }

      const totalSizeMB = logFiles.reduce((s, f) => s + (f.size_mb || 0), 0)
      const useDB = totalSizeMB > 300 || logFiles.length > 10
      const keepDetail = $keepDetailData
      let totalExcluded = 0

      if (useDB) {
        await clearIndexedDB()
        const db = await initIndexedDB()
        let totalCount = 0
        for (let i = 0; i < logFiles.length; i++) {
          progressText = `IndexedDB: ${i + 1}/${logFiles.length} - ${logFiles[i].filename}`
          progressPct = Math.round((i + 1) / logFiles.length * 100)
          const r = await fetch('/api/file/' + logFiles[i].path)
          const blob = await r.blob()
          const VIRTUAL = 100 * 1024 * 1024
          let offset = 0
          while (offset < blob.size) {
            const chunk = blob.slice(offset, Math.min(offset + VIRTUAL, blob.size))
            const txs = await processVirtualChunk(chunk, keepDetail)
            await saveTransactionsToDB(db, txs)
            totalCount += txs.length
            offset += chunk.size
            await new Promise(r => setTimeout(r, 50))
          }
          await new Promise(r => setTimeout(r, 200))
        }
        const allTxs = await loadLightTransactionsFromDB(db)
        db.close()
        enrichTransactions(allTxs)
        dispatch('parsed', { transactions: allTxs, excludedCount: totalExcluded, isIndexedDB: true })
      } else {
        const allTxs = []
        for (let i = 0; i < logFiles.length; i++) {
          progressText = `Loading ${i + 1}/${logFiles.length}: ${logFiles[i].filename}`
          progressPct = Math.round((i + 1) / logFiles.length * 100)
          const r = await fetch('/api/file/' + logFiles[i].path)
          const text = await r.text()
          const { transactions, excludedCount } = parseLogContentToArray(text, keepDetail)
          allTxs.push(...transactions)
          totalExcluded += excludedCount
        }
        enrichTransactions(allTxs)
        dispatch('parsed', { transactions: allTxs, excludedCount: totalExcluded, isIndexedDB: false })
      }
    } catch (e) {
      error = 'Server error: ' + e.message
    } finally {
      fetching = false
      showProgress = false
    }
  }
</script>

<div class="sftp-toggle">
  <button class="sftp-toggle-btn" class:active={open} on:click={toggle}>
    📡 Auto-fetch from Server {open ? '▲' : '▼'}
  </button>
</div>

{#if open}
<div class="sftp-panel show">
  <div style="font-weight:600;color:#555;font-size:0.88em;margin-top:12px;">Data Source</div>
  <div class="sftp-eq-actions">
    <button on:click={() => selectGroup('all')}>All</button>
    <button on:click={() => selectGroup('Coating')}>Coating</button>
    <button on:click={() => selectGroup('Stack & Bake')}>Stack & Bake</button>
    <button on:click={() => selectGroup('Slitting')}>Slitting</button>
    <button on:click={() => (selectedEq = new Set())}>None</button>
  </div>
  <div class="sftp-eq-grid">
    {#each Object.entries(EQUIPMENT) as [id, eq]}
      <div class="sftp-eq-item" class:large={eq.large}>
        <input
          type="checkbox"
          id="sftp_{id}"
          checked={selectedEq.has(id)}
          on:change={e => {
            if (e.target.checked) selectedEq.add(id)
            else selectedEq.delete(id)
            selectedEq = new Set(selectedEq)
          }}
        />
        <label for="sftp_{id}">{eq.label}</label>
      </div>
    {/each}
  </div>

  <div style="font-weight:600;color:#555;font-size:0.88em;margin-top:12px;">Date Range (Local Time)</div>
  <div class="sftp-row">
    <div class="sftp-field"><label for="startDate">Start</label><input id="startDate" type="date" bind:value={startDate} /></div>
    <div class="sftp-field"><label for="endDate">End</label><input id="endDate" type="date" bind:value={endDate} /></div>
    <div class="sftp-quick">
      <button on:click={() => setQuickDate(1)}>Today</button>
      <button on:click={() => setQuickDate(3)}>3d</button>
      <button on:click={() => setQuickDate(7)}>7d</button>
    </div>
  </div>
  {#if coverageNote}<div class="sftp-note">{coverageNote}</div>{/if}

  <div class="sftp-fetch-row">
    <button class="sftp-fetch-btn" disabled={fetching} on:click={startFetch}>
      {fetching ? '⏳ Fetching...' : '📥 Fetch & Analyze'}
    </button>
  </div>

  {#if showProgress}
  <div class="sftp-progress" style="display:block">
    <div class="sftp-progress-bar"><div class="sftp-progress-fill" style="width:{progressPct}%"></div></div>
    <div class="sftp-progress-text">{progressText}</div>
  </div>
  {/if}

  {#if resultBadges.length}
  <div class="sftp-result">
    {#each resultBadges as b}<span class="sftp-result-badge {b.cls}">{b.text}</span>{/each}
  </div>
  {/if}

  {#if error}<div style="color:#dc3545;font-size:0.85em;margin-top:6px;">{error}</div>{/if}
</div>
{/if}