<script>
  import { filteredTransactions, logData } from '../stores/logData.js'

  $: total = $filteredTransactions.length
  $: errors = $filteredTransactions.filter(t => t.hasError).length
  $: success = total - errors
  $: excluded = $logData?.excludedCount ?? 0
  $: duplicate = $logData?.duplicateCount ?? 0
</script>

<div class="stats" style="display:flex">
  <div class="stats-grid">
    <div class="stat-item"><span class="stat-label">Total Transactions</span><span class="stat-value">{total.toLocaleString()}</span></div>
    <div class="stat-item"><span class="stat-label">Success</span><span class="stat-value status-success">{success.toLocaleString()}</span></div>
    <div class="stat-item"><span class="stat-label">Error</span><span class="stat-value status-error">{errors.toLocaleString()}</span></div>
    <div class="stat-item"><span class="stat-label">Excluded Records</span><span class="stat-value">{excluded.toLocaleString()}</span></div>
    <div class="stat-item"><span class="stat-label">Duplicate Records</span><span class="stat-value" style="color:#ff9800">{duplicate.toLocaleString()}</span></div>
  </div>
</div>