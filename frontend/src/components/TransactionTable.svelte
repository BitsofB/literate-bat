<script>
  import { createEventDispatcher } from 'svelte'
  import { filteredTransactions } from '../stores/logData.js'

  const dispatch = createEventDispatcher()

  const PAGE_SIZE = 200

  let sortCol = 'timestamp'
  let sortDir = 'asc'
  let displayCount = PAGE_SIZE

  $: sorted = (() => {
    const txs = [...$filteredTransactions]
    if (!sortCol) return txs
    txs.sort((a, b) => {
      let va = a[sortCol], vb = b[sortCol]
      if (sortCol === 'responseTime') { va = parseFloat(va) || 0; vb = parseFloat(vb) || 0 }
      if (sortCol === 'timestamp' || sortCol === '_localTime') { va = va || ''; vb = vb || '' }
      if (va < vb) return sortDir === 'asc' ? -1 : 1
      if (va > vb) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return txs
  })()

  $: displayed = sorted.slice(0, displayCount)
  $: remaining = sorted.length - displayCount

  $: if ($filteredTransactions) displayCount = PAGE_SIZE

  function setSort(col) {
    if (sortCol === col) sortDir = sortDir === 'asc' ? 'desc' : 'asc'
    else { sortCol = col; sortDir = 'asc' }
  }

  function sortClass(col) {
    if (sortCol !== col) return 'sortable'
    return sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc'
  }
</script>

<div class="nav-buttons" style="display:flex">
  <button class="btn btn-primary" on:click={() => {
    const el = document.getElementById('timelineChart');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      console.warn('timelineChart element not found');
    }
  }}>
    📈 Charts
  </button>
  <button class="btn btn-secondary" on:click={() => { if (confirm('Clear data and start over?')) window.location.hash = '/' }}>
    🔄 New Analysis
  </button>
</div>

<div class="table-container" style="display:block">
  <table>
    <thead>
      <tr>
        <th class={sortClass('_localTime')} on:click={() => setSort('_localTime')}>Time</th>
        <th class={sortClass('apiName')} on:click={() => setSort('apiName')}>API</th>
        <th class={sortClass('environment')} on:click={() => setSort('environment')}>Env</th>
        <th class={sortClass('groupID')} on:click={() => setSort('groupID')}>Group ID</th>
        <th class={sortClass('messageId')} on:click={() => setSort('messageId')}>Message ID</th>
        <th class={sortClass('machineId')} on:click={() => setSort('machineId')}>Machine</th>
        <th class={sortClass('responseTime')} on:click={() => setSort('responseTime')}>Response</th>
        <th class={sortClass('hasError')} on:click={() => setSort('hasError')}>Status</th>
        <th>Detail</th>
      </tr>
    </thead>
    <tbody>
      {#each displayed as t (t.messageId + t.timestamp)}
        <tr
          class:env-qa={t.environment === 'QA'}
          class:env-stub={t.environment === 'Stub'}
          on:click={() => dispatch('rowClick', t)}
        >
          <td>
            <div style="line-height:1.4">
              <div style="font-weight:600">{t._localTime} {t._timezone}</div>
              {#if !t._isAlreadyLocal}<div style="font-size:0.85em;color:#666">{t.timestamp} UTC</div>{/if}
            </div>
          </td>
          <td>{t.apiName}</td>
          <td>
            {#if t.environment === 'Prod'}<span class="badge-env-prod">Prod</span>
            {:else if t.environment === 'QA'}<span class="badge-env-qa">QA</span>
            {:else if t.environment === 'Stub'}<span class="badge-env-stub">Stub</span>{/if}
          </td>
          <td>
            {#if t.groupID?.id}
              <div style="line-height:1.3">
                <div style="font-size:0.8em;color:#666">{t.groupID.type}:</div>
                <div style="font-weight:500">{t.groupID.id}</div>
              </div>
            {:else}-{/if}
          </td>
          <td>{t.messageId}</td>
          <td>{t.machineId}</td>
          <td>{t.responseTime ? t.responseTime + 's' : '-'}</td>
          <td>
            {#if t.hasError}
              <span class="badge badge-error">Error</span>
            {:else}
              <span class="badge badge-success">Success</span>
            {/if}
          </td>
          <td><button class="btn btn-primary" style="padding:4px 12px;font-size:0.85em" on:click|stopPropagation={() => dispatch('rowClick', t)}>Details</button></td>
        </tr>
      {/each}
    </tbody>
  </table>

  {#if remaining > 0}
  <div style="text-align:center;padding:12px;cursor:pointer;color:#2F6159;font-weight:600;border-top:1px solid #e9ecef"
    on:click={() => (displayCount = sorted.length)}
    role="button" tabindex="0"
    on:keydown={e => e.key === 'Enter' && (displayCount = sorted.length)}
  >
    ▼ Show All ({remaining.toLocaleString()} remaining)
  </div>
  {/if}
</div>