<script>
  import { onDestroy } from 'svelte'
  import { Chart, registerables } from 'chart.js'
  import 'chartjs-adapter-date-fns'
  import { filteredTransactions } from '../stores/logData.js'

  Chart.register(...registerables)

  $: apiGroups = (() => {
    const groups = {}
    $filteredTransactions.forEach(t => {
      if (!groups[t.apiName]) groups[t.apiName] = { total: 0, success: 0, error: 0, times: [], errors: {} }
      const g = groups[t.apiName]
      g.total++
      if (t._responseTimeNum !== null) g.times.push(t._responseTimeNum)
      if (t.hasError) {
        g.error++
        if (t._errorKey) g.errors[t._errorKey] = (g.errors[t._errorKey] || 0) + 1
      } else {
        g.success++
      }
    })
    return Object.entries(groups).sort((a, b) => b[1].total - a[1].total)
  })()

  let apiChartModal = null
  let apiChartTitle = ''
  let apiChartCanvas = null
  let apiChartInstance = null

  function openApiChart(apiName) {
    const txs = $filteredTransactions
      .filter(t => t.apiName === apiName)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    apiChartTitle = `📈 ${apiName} - Timeline Trend`
    apiChartModal = apiName
    setTimeout(() => {
      if (apiChartInstance) apiChartInstance.destroy()
      if (!apiChartCanvas) return
      const pts = txs
        .filter(t => t._localDateObj && t._responseTimeNum !== null)
        .map(t => ({ x: t._localDateObj, y: t._responseTimeNum, hasError: t.hasError }))
      apiChartInstance = new Chart(apiChartCanvas, {
        type: 'line',
        data: {
          datasets: [{
            label: 'Response Time (s)',
            data: pts,
            borderColor: 'rgba(47,97,89,0.5)',
            backgroundColor: 'rgba(47,97,89,0.1)',
            borderWidth: 2,
            pointRadius: 6,
            pointBackgroundColor: pts.map(p => p.hasError ? '#dc3545' : '#28a745'),
            pointBorderColor: pts.map(p => p.hasError ? '#dc3545' : '#28a745'),
            tension: 0.1,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { type: 'time', time: { unit: 'hour', displayFormats: { hour: 'MM/dd HH:mm' } } },
            y: { beginAtZero: true, title: { display: true, text: 'Response Time (s)' } },
          },
        },
      })
    }, 50)
  }

  function closeApiChart() {
    apiChartModal = null
    if (apiChartInstance) { apiChartInstance.destroy(); apiChartInstance = null }
  }

  onDestroy(() => { if (apiChartInstance) apiChartInstance.destroy() })
</script>

<div class="api-stats" style="display:block">
  <h3 style="margin-bottom:15px">📊 API Performance Summary</h3>
  <div id="apiStatsContent">
    {#each apiGroups as [apiName, stats]}
      {@const successPct = (stats.success / stats.total * 100).toFixed(1)}
      {@const errorPct = (stats.error / stats.total * 100).toFixed(1)}
      {@const avgTime = stats.times.length ? (stats.times.reduce((a, b) => a + b, 0) / stats.times.length).toFixed(3) : '-'}
      {@const minTime = stats.times.length ? Math.min(...stats.times).toFixed(3) : '-'}
      {@const maxTime = stats.times.length ? Math.max(...stats.times).toFixed(3) : '-'}
      <div class="api-card">
        <div class="api-card-header">
          <span class="api-card-title">{apiName}</span>
          <div class="api-card-stats">
            <div class="api-stat-box"><div class="api-stat-label">Total</div><div class="api-stat-value">{stats.total.toLocaleString()}</div></div>
            <div class="api-stat-box"><div class="api-stat-label">Avg</div><div class="api-stat-value" style="font-size:1em">{avgTime}s</div></div>
            <div class="api-stat-box"><div class="api-stat-label">Min</div><div class="api-stat-value" style="font-size:1em">{minTime}s</div></div>
            <div class="api-stat-box"><div class="api-stat-label">Max</div><div class="api-stat-value" style="font-size:1em">{maxTime}s</div></div>
            <button class="btn btn-warning" style="padding:6px 12px;font-size:0.85em" on:click={() => openApiChart(apiName)}>📈 Chart</button>
          </div>
        </div>
        <div class="progress-bar-container">
          <div class="progress-success" style="width:{successPct}%">{successPct}%</div>
          <div class="progress-error" style="width:{errorPct}%">{errorPct}%</div>
        </div>
        {#if Object.keys(stats.errors).length}
        <div class="error-list">
          {#each Object.entries(stats.errors).sort((a, b) => b[1] - a[1]).slice(0, 5) as [key, count]}
            {@const [code, text] = key.split('|')}
            <div class="error-item">
              <span class="error-code">{code}</span> {text}
              <span class="error-count">{count}</span>
            </div>
          {/each}
        </div>
        {/if}
      </div>
    {/each}
  </div>
</div>

<!-- API-specific chart modal -->
{#if apiChartModal}
<div class="api-chart-modal" style="display:flex" role="dialog" aria-modal="true">
  <div class="api-chart-modal-content" on:click|self={closeApiChart} on:keydown={e => e.key === 'Escape' && closeApiChart()} role="button" tabindex="0">
    <div class="api-chart-modal-header">
      <h2>{apiChartTitle}</h2>
      <span class="close" on:click={closeApiChart} on:keydown={e => e.key === 'Enter' && closeApiChart()} role="button" tabindex="0">&times;</span>
    </div>
    <div class="api-chart-canvas-wrapper">
      <canvas bind:this={apiChartCanvas}></canvas>
    </div>
  </div>
</div>
{/if}