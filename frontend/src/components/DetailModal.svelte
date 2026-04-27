<script>
  import { createEventDispatcher, onMount } from 'svelte'
  import { convertUTCtoLocal, getErrorInfo } from '../lib/parser.js'
  import { loadFullTransactionFromDB } from '../lib/indexedDB.js'

  export let transaction = null
  export let isIndexedDB = false
  export let keepDetail = true

  const dispatch = createEventDispatcher()

  let full = null

  $: if (transaction) {
    if (transaction._isLight && transaction._dbKey) {
      loadFullTransactionFromDB(transaction._dbKey)
        .then(r => {
          if (r) {
            const ti = convertUTCtoLocal(r.timestamp, r.messageId)
            r._localTime = ti.local
            r._timezone = ti.timezone
            r._isAlreadyLocal = ti.isAlreadyLocal || false
            full = r
          } else {
            full = transaction
          }
        })
        .catch(() => { full = transaction })
    } else {
      full = transaction
    }
  } else {
    full = null
  }

  function close() { dispatch('close') }

  $: timeInfo = full ? convertUTCtoLocal(full.timestamp, full.messageId) : null
  $: errorInfo = full && full._errorCode
    ? { code: full._errorCode, text: full._errorText }
    : (full ? getErrorInfo(full) : null)

  $: samePlaceNote = (() => {
    if (!full?.response?.details) return ''
    const checkSteps = (steps) => {
      for (const s of steps) {
        if (s.status === 'Fail' && s.meta?.ResponseBody?.details?.some(d => d.code === 'SamePlaceInventoryMovement')) return true
        if (s.meta?.NestedResults && checkSteps(s.meta.NestedResults)) return true
      }
      return false
    }
    for (const d of full.response.details) {
      if (d.code === 'SamePlaceInventoryMovement') return true
      if (d.target?.value?.steps && checkSteps(d.target.value.steps)) return true
    }
    return false
  })()
</script>

{#if full}
<div class="modal" style="display:block" role="dialog">
  <div class="modal-content" on:click|self={close} on:keydown={e => e.key === 'Escape' && close()} role="button" tabindex="0">
    <div class="modal-header">
      <h2>Transaction Details</h2>
      <span class="close" on:click={close} role="button" tabindex="0" on:keydown={e => e.key === 'Enter' && close()}>&times;</span>
    </div>
    <div id="modalBody">
      <div class="detail-section">
        <h3>Basic Information</h3>
        <div class="detail-grid">
          <div class="detail-row"><span class="detail-label">Time ({timeInfo.timezone}):</span><span class="detail-value">{timeInfo.local}</span></div>
          {#if !timeInfo.isAlreadyLocal}<div class="detail-row"><span class="detail-label">Time (UTC):</span><span class="detail-value">{full.timestamp}</span></div>{/if}
          <div class="detail-row"><span class="detail-label">API Name:</span><span class="detail-value">{full.apiName}</span></div>
          <div class="detail-row"><span class="detail-label">Message ID:</span><span class="detail-value">{full.messageId}</span></div>
          {#if full.environment}<div class="detail-row"><span class="detail-label">Environment:</span><span class="detail-value"><span class="badge-env-{full.environment.toLowerCase()}">{full.environment}</span></span></div>{/if}
          {#if full.groupID?.id}<div class="detail-row"><span class="detail-label">Group ID ({full.groupID.type}):</span><span class="detail-value">{full.groupID.id}</span></div>{/if}
          <div class="detail-row"><span class="detail-label">Machine ID:</span><span class="detail-value">{full.machineId}</span></div>
          {#if full.lotNo}<div class="detail-row"><span class="detail-label">Lot Number:</span><span class="detail-value">{full.lotNo}</span></div>{/if}
          {#if full.responseTime !== null}<div class="detail-row"><span class="detail-label">Response Time:</span><span class="detail-value">{full.responseTime} sec</span></div>{/if}
          <div class="detail-row">
            <span class="detail-label">Result:</span>
            <span class="detail-value"><span class="status-{full.hasError ? 'error' : 'success'}">{full.hasError ? 'Error' : 'Success'}</span></span>
          </div>
          {#if full.resultCode}<div class="detail-row"><span class="detail-label">Result Code:</span><span class="detail-value">{full.resultCode}</span></div>{/if}
          {#if errorInfo}
            <div class="detail-row"><span class="detail-label">Error Code:</span><span class="detail-value">{errorInfo.code}</span></div>
            <div class="detail-row"><span class="detail-label">Error Details:</span><span class="detail-value">{errorInfo.text}</span></div>
          {/if}
        </div>
        {#if samePlaceNote}<p style="color:#28a745;font-weight:bold;margin-top:10px;">💡 Solution: Return inventory to Material Source</p>{/if}
      </div>

      {#if full.request}
        <div class="detail-section"><h3>Request Data</h3><pre>{JSON.stringify(full.request, null, 2)}</pre></div>
      {:else if isIndexedDB && !keepDetail}
        <div class="detail-section"><p><em>※ Detailed data not saved for memory optimization</em></p></div>
      {/if}

      {#if full.response}
        <div class="detail-section"><h3>Response Data</h3><pre>{JSON.stringify(full.response, null, 2)}</pre></div>
      {/if}
    </div>
  </div>
</div>
{/if}