<script>
  import { push } from 'svelte-spa-router'
  import DropZone from '../components/DropZone.svelte'
  import SftpPanel from '../components/SftpPanel.svelte'
  import { logData, keepDetailData, resetFilterState } from '../stores/logData.js'
  import {
    parseLogContentToArray, enrichTransactions,
    convertCSVContentToLog,
  } from '../lib/parser.js'
  import {
    initIndexedDB, saveTransactionsToDB, loadLightTransactionsFromDB,
    clearIndexedDB, processVirtualChunk,
  } from '../lib/indexedDB.js'

  const CHUNK_SIZE_THRESHOLD = 300 * 1024 * 1024  // 300MB → IndexedDB mode
  const FILE_SIZE_LIMIT = 6 * 1024 * 1024 * 1024  // 6GB warning

  let sftpOpen = false
  let processing = false
  let progressPct = 0
  let progressText = ''
  let fileInfoMsg = ''
  let fileInfoClass = ''
  let showProgress = false
  let showChunkMode = false
  let error = ''

  function showFileInfo(msg, cls = '') {
    fileInfoMsg = msg
    fileInfoClass = cls
  }

  async function handleFiles(files) {
    error = ''
    const csvFiles = files.filter(f => f.name.toLowerCase().endsWith('.csv'))
    const logFiles = files.filter(f => !f.name.toLowerCase().endsWith('.csv'))

    if (csvFiles.length) {
      showFileInfo(`🔄 CSV Detected: Converting ${csvFiles.length} CSV file(s)...`)
      for (const csv of csvFiles) {
        try {
          const text = await csv.text()
          const converted = convertCSVContentToLog(text)
          const blob = new Blob([converted], { type: 'text/plain' })
          logFiles.push(new File([blob], csv.name.replace('.csv', '.log')))
        } catch (e) {
          error = `CSV conversion failed: ${e.message}`
          return
        }
      }
      showFileInfo(`✅ CSV Conversion Complete: ${csvFiles.length} file(s) converted`)
    }

    if (logFiles.length === 1) {
      await handleSingleFile(logFiles[0])
    } else if (logFiles.length > 1) {
      await handleMultipleFiles(logFiles)
    }
  }

  async function handleSingleFile(file) {
    const sizeMB = (file.size / 1024 / 1024).toFixed(2)
    const sizeGB = (file.size / 1024 / 1024 / 1024).toFixed(2)

    if (file.size > FILE_SIZE_LIMIT) {
      showFileInfo(`🛑 File: ${sizeGB} GB — exceeds 6GB recommended limit`, 'error')
      if (!confirm(`${sizeGB} GB exceeds recommended limit (6GB).\n\nContinue?`)) return
    }

    if (file.size > CHUNK_SIZE_THRESHOLD) {
      showFileInfo(`⚠️ Large File: ${sizeGB} GB — IndexedDB Mode`, 'warning')
      showChunkMode = true
      showProgress = true
      processing = true
      await clearIndexedDB()
      const db = await initIndexedDB()
      const VIRTUAL = 100 * 1024 * 1024
      let offset = 0
      let total = 0
      while (offset < file.size) {
        const chunk = file.slice(offset, Math.min(offset + VIRTUAL, file.size))
        progressText = `IndexedDB Mode: ${((offset / file.size) * 100).toFixed(1)}%`
        const txs = await processVirtualChunk(chunk, $keepDetailData)
        await saveTransactionsToDB(db, txs)
        total += txs.length
        txs.length = 0
        await new Promise(r => setTimeout(r, 100))
        offset += chunk.size
        progressPct = Math.min(100, (offset / file.size * 100))
      }
      const allTxs = await loadLightTransactionsFromDB(db)
      db.close()
      enrichTransactions(allTxs)
      setAndNavigate(allTxs, 0, true)
    } else {
      showFileInfo(`📄 File: ${file.name} (${sizeMB} MB)`, 'success')
      showProgress = true
      progressText = 'Parsing...'
      processing = true
      const text = await file.text()
      const { transactions, excludedCount } = parseLogContentToArray(text, $keepDetailData)
      enrichTransactions(transactions)
      setAndNavigate(transactions, excludedCount, false)
    }
  }

  async function handleMultipleFiles(files) {
    const totalSize = files.reduce((s, f) => s + f.size, 0)
    const totalMB = (totalSize / 1024 / 1024).toFixed(0)
    const useDB = totalSize > CHUNK_SIZE_THRESHOLD

    showProgress = true
    processing = true
    let totalExcluded = 0

    if (useDB) {
      showFileInfo(`📦 Multiple Files: ${files.length} files (${totalMB} MB) — IndexedDB Mode`, 'warning')
      showChunkMode = true
      await clearIndexedDB()
      const db = await initIndexedDB()
      let total = 0
      for (let i = 0; i < files.length; i++) {
        progressText = `IndexedDB: ${i + 1}/${files.length} — ${files[i].name}`
        progressPct = Math.round((i + 1) / files.length * 100)
        const text = await files[i].text()
        const lines = text.split('\n')
        const pendingCalls = new Map()
        const txs = []
        const state = { keepDetail: $keepDetailData, excluded: 0 }
        const { processLine } = await import('../lib/parser.js')
        for (const line of lines) processLine(line, pendingCalls, txs, state)
        totalExcluded += state.excluded
        await saveTransactionsToDB(db, txs)
        total += txs.length
        await new Promise(r => setTimeout(r, 200))
      }
      const allTxs = await loadLightTransactionsFromDB(db)
      db.close()
      enrichTransactions(allTxs)
      setAndNavigate(allTxs, totalExcluded, true)
    } else {
      showFileInfo(`📦 Multiple Files: ${files.length} files (${totalMB} MB)`)
      const allTxs = []
      for (let i = 0; i < files.length; i++) {
        progressText = `Processing ${i + 1}/${files.length}: ${files[i].name}`
        progressPct = Math.round((i + 1) / files.length * 100)
        const text = await files[i].text()
        const { transactions, excludedCount } = parseLogContentToArray(text, $keepDetailData)
        allTxs.push(...transactions)
        totalExcluded += excludedCount
      }
      enrichTransactions(allTxs)
      setAndNavigate(allTxs, totalExcluded, false)
    }
  }

  function setAndNavigate(transactions, excludedCount, isIndexedDB) {
    resetFilterState()
    logData.set({ transactions, excludedCount, duplicateCount: 0, isIndexedDB, error: null })
    processing = false
    showProgress = false
    push('/results')
  }

  function handleSftpParsed(e) {
    const { transactions, excludedCount, isIndexedDB } = e.detail
    resetFilterState()
    logData.set({ transactions, excludedCount, duplicateCount: 0, isIndexedDB, error: null })
    push('/results')
  }
</script>

<div class="container">
  <div class="header">
    <h1>MES Log Analyzer</h1>
  </div>

  <DropZone {processing} on:files={e => handleFiles(e.detail)} />

  <SftpPanel bind:open={sftpOpen} on:parsed={handleSftpParsed} />

  {#if fileInfoMsg}
  <div class="file-info {fileInfoClass}" style="display:block">
    {@html fileInfoMsg}
  </div>
  {/if}

  {#if showChunkMode}
  <div class="chunk-mode-info" style="display:block">
    <h3>⚠️ Large File Mode</h3>
    <p>💾 IndexedDB Mode: Processing with ~500MB memory</p>
    <label>
      <input type="checkbox" bind:checked={$keepDetailData} style="width:18px;height:18px;" />
      Keep Request/Response detail data
    </label>
  </div>
  {/if}

  {#if showProgress}
  <div class="progress-container" style="display:block">
    <div class="progress-bar">
      <div class="progress-fill" style="width:{progressPct}%">{progressPct.toFixed(0)}%</div>
    </div>
    <div class="progress-text">{progressText}</div>
  </div>
  {/if}

  {#if error}
  <div class="file-info error" style="display:block">
    <strong>Error:</strong> {error}
  </div>
  {/if}
</div>