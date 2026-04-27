<script>
  import { filteredTransactions, logData } from '../stores/logData.js'
  import { convertUTCtoLocal } from '../lib/parser.js'

  function download(blob, filename) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = filename
    link.click()
    URL.revokeObjectURL(link.href)
  }

  function exportCSV() {
    let csv = 'Timestamp_UTC,Timestamp_CST_CDT,Timezone,API,MessageID,Environment,GroupIDType,GroupID,MachineID,LotNo,Output,ResponseTime,Status,ResultCodeText\n'
    $filteredTransactions.forEach(t => {
      const ti = convertUTCtoLocal(t.timestamp, t.messageId)
      csv += `"${t.timestamp}","${ti.local}","${ti.timezone}","${t.apiName}","${t.messageId}","${t.environment || ''}","${t.groupID?.type || ''}","${t.groupID?.id || ''}","${t.machineId}","${t.lotNo || ''}","${t.outputQuantity ?? ''}","${t.responseTime || ''}","${t.hasError ? 'Error' : 'Success'}","${t.hasError ? t._errorText : ''}"\n`
    })
    download(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `mes_log_${new Date().toISOString().slice(0, 10)}.csv`)
  }

  function exportJSON() {
    download(new Blob([JSON.stringify($filteredTransactions, null, 2)], { type: 'application/json' }), `mes_log_${new Date().toISOString().slice(0, 10)}.json`)
  }

  function downloadResults() {
    const summary = {
      file_info: {
        processing_mode: $logData?.isIndexedDB ? 'indexeddb' : 'normal',
        total_transactions: $logData?.transactions?.length ?? 0,
        excluded_records: $logData?.excludedCount ?? 0,
        timestamp: new Date().toISOString(),
      },
      statistics: {
        total: $filteredTransactions.length,
        success: $filteredTransactions.filter(t => !t.hasError).length,
        error: $filteredTransactions.filter(t => t.hasError).length,
      },
      transactions: $filteredTransactions,
    }
    download(new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }), `mes_log_full_${new Date().toISOString().slice(0, 10)}.json`)
  }
</script>

<div class="export-buttons" style="display:flex">
  <button class="btn btn-success" on:click={exportCSV}>📊 Export CSV</button>
  <button class="btn btn-warning" on:click={exportJSON}>📋 Export JSON</button>
  <button class="btn btn-secondary" on:click={downloadResults}>💾 Download Full Report</button>
</div>