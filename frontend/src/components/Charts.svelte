<script>
  import { onMount, onDestroy } from 'svelte'
  import { Chart, registerables } from 'chart.js'
  import 'chartjs-adapter-date-fns'
  import { filteredTransactions } from '../stores/logData.js'

  Chart.register(...registerables)

  let timelineCanvas
  let paretoCanvas
  let timelineChart = null
  let paretoChart = null

  function buildTimelineData(txs) {
    return txs
      .filter(t => t._localDateObj && t._responseTimeNum !== null)
      .map(t => ({
        x: t._localDateObj,
        y: t._responseTimeNum,
        backgroundColor: t.hasError ? 'rgba(220,53,69,0.7)' : 'rgba(40,167,69,0.5)',
        borderColor: t.hasError ? '#dc3545' : '#28a745',
      }))
  }

  function buildParetoData(txs) {
    const errorTxs = txs.filter(t => t.hasError && t._errorKey)
    const counts = {}
    errorTxs.forEach(t => { counts[t._errorKey] = (counts[t._errorKey] || 0) + 1 })
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 20)
    let cum = 0
    const total = sorted.reduce((s, [, c]) => s + c, 0)
    return {
      labels: sorted.map(([k]) => k.split('|')[1] || k),
      counts: sorted.map(([, c]) => c),
      cumulative: sorted.map(([, c]) => { cum += c; return total ? parseFloat((cum / total * 100).toFixed(1)) : 0 }),
    }
  }

  function renderTimeline(txs) {
    if (timelineChart) timelineChart.destroy()
    if (!timelineCanvas) return
    const pts = buildTimelineData(txs)
    timelineChart = new Chart(timelineCanvas, {
      type: 'scatter',
      data: {
        datasets: [{
          label: 'Response Time (s)',
          data: pts,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: pts.map(p => p.backgroundColor),
          pointBorderColor: pts.map(p => p.borderColor),
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { type: 'time', time: { unit: 'hour', displayFormats: { hour: 'MM/dd HH:mm' } }, title: { display: true, text: 'Time (CST/CDT)' } },
          y: { title: { display: true, text: 'Response Time (s)' }, beginAtZero: true },
        },
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          label: ctx => {
            const t = txs.filter(t => t._localDateObj && t._responseTimeNum !== null)[ctx.dataIndex]
            return t ? [`${t.apiName}`, `${ctx.parsed.y}s`, t.hasError ? '❌ Error' : '✅ Success'] : []
          }
        }}},
      },
    })
  }

  function renderPareto(txs) {
    if (paretoChart) paretoChart.destroy()
    const errorTxs = txs.filter(t => t.hasError)
    const section = document.getElementById('errorParetoSection')
    if (section) section.style.display = errorTxs.length ? 'block' : 'none'
    if (!paretoCanvas || !errorTxs.length) return
    const { labels, counts, cumulative } = buildParetoData(txs)
    paretoChart = new Chart(paretoCanvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { type: 'bar', label: 'Count', data: counts, backgroundColor: 'rgba(220,53,69,0.7)', yAxisID: 'y' },
          { type: 'line', label: 'Cumulative %', data: cumulative, borderColor: '#2F6159', borderWidth: 2, pointRadius: 3, yAxisID: 'y1' },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, title: { display: true, text: 'Count' } },
          y1: { position: 'right', min: 0, max: 100, title: { display: true, text: 'Cumulative %' }, grid: { drawOnChartArea: false } },
          x: { ticks: { maxRotation: 45 } },
        },
      },
    })
  }

  $: if ($filteredTransactions && timelineCanvas && paretoCanvas) {
    renderTimeline($filteredTransactions)
    renderPareto($filteredTransactions)
  }

  onDestroy(() => {
    if (timelineChart) timelineChart.destroy()
    if (paretoChart) paretoChart.destroy()
  })
</script>

<div class="timeline-chart" id="timelineChart">
  <div class="chart-container">
    <div class="chart-title">📈 Response Time Trend (Timeline)</div>
    <div class="chart-canvas-wrapper">
      <canvas bind:this={timelineCanvas}></canvas>
    </div>
  </div>
</div>

<div class="timeline-chart" id="errorParetoSection" style="display:none">
  <div class="chart-container">
    <div class="chart-title">📊 Error Cause Pareto Chart</div>
    <div class="chart-canvas-wrapper">
      <canvas bind:this={paretoCanvas}></canvas>
    </div>
  </div>
</div>