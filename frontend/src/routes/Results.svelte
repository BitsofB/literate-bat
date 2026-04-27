<script>
  import { onMount } from 'svelte'
  import { replace } from 'svelte-spa-router'
  import { logData, keepDetailData } from '../stores/logData.js'
  import FilterBar from '../components/FilterBar.svelte'
  import TransactionTable from '../components/TransactionTable.svelte'
  import DetailModal from '../components/DetailModal.svelte'
  import StatsBar from '../components/StatsBar.svelte'
  import Charts from '../components/Charts.svelte'
  import ApiStats from '../components/ApiStats.svelte'
  import ExportButtons from '../components/ExportButtons.svelte'

  let selectedTransaction = null

  onMount(() => {
    if (!$logData) replace('/')
  })
</script>

{#if $logData}
<div class="container">
  <div class="header">
    <h1>MES Log Analyzer — Results</h1>
  </div>

  <FilterBar />
  <TransactionTable on:rowClick={e => (selectedTransaction = e.detail)} />
  <StatsBar />
  <Charts />
  <ApiStats />
  <ExportButtons />

  <DetailModal
    transaction={selectedTransaction}
    isIndexedDB={$logData.isIndexedDB}
    keepDetail={$keepDetailData}
    on:close={() => (selectedTransaction = null)}
  />
</div>
{/if}