<script>
  import { logData, filterState, filteredTransactions } from '../stores/logData.js'
  import { searchCheckResultCode } from '../lib/parser.js'

  function debounce(fn, ms) {
    let t
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms) }
  }

  $: allTxs = $logData?.transactions ?? []

  // Unique sets from ALL transactions (for dropdown population)
  $: allApiNames = [...new Set(allTxs.map(t => t.apiName))].sort()
  $: allMachineIds = [...new Set(allTxs.map(t => t.machineId).filter(Boolean))].sort()

  let selectedApis = new Set()
  let selectedMachines = new Set()
  let lotSearch = ''
  let groupIdSearch = ''
  let resultCodeSearch = ''
  let startTime = ''
  let endTime = ''

  // Initialise selections to "all" when data loads
  $: if (allApiNames.length) selectedApis = new Set(allApiNames)
  $: if (allMachineIds.length) selectedMachines = new Set(allMachineIds)

  let apiDropdownOpen = false
  let machineDropdownOpen = false

  function closeDropdowns(e) {
    if (!e.target.closest('.api-filter-container')) {
      apiDropdownOpen = false
      machineDropdownOpen = false
    }
  }

  function applyFilters() {
    const allApisSelected = selectedApis.size === allApiNames.length
    const allMachinesSelected = selectedMachines.size === allMachineIds.length

    filterState.set({
      selectedApis: allApisSelected ? null : new Set(selectedApis),
      selectedMachines: allMachinesSelected ? null : new Set(selectedMachines),
      lotSearch,
      groupIdSearch,
      resultCodeSearch,
      startTime,
      endTime,
    })
  }

  const debouncedApply = debounce(applyFilters, 300)

  $: selectedApis, selectedMachines, applyFilters()
  $: lotSearch, groupIdSearch, resultCodeSearch, debouncedApply()
  $: startTime, endTime, applyFilters()

  function clearAll() {
    selectedApis = new Set(allApiNames)
    selectedMachines = new Set(allMachineIds)
    lotSearch = ''
    groupIdSearch = ''
    resultCodeSearch = ''
    startTime = ''
    endTime = ''
    applyFilters()
  }
</script>

<svelte:window on:click={closeDropdowns} />

<div class="filters" style="display:flex">
  <div class="filters-grid">

    <!-- API Name filter -->
    <div class="filter-group api-filter-container">
      <label for="apiNameFilter">
        API Name
        {#if selectedApis.size < allApiNames.length}
          <span class="api-filter-count" style="display:inline">{selectedApis.size}</span>
        {/if}
      </label>
      <div id="apiNameFilter" class="api-filter-toggle" on:click|stopPropagation={() => (apiDropdownOpen = !apiDropdownOpen)} on:keydown={e => e.key === 'Enter' && (apiDropdownOpen = !apiDropdownOpen)} role="button" tabindex="0">
        <span>{selectedApis.size === allApiNames.length ? 'All Selected' : `${selectedApis.size} Selected`}</span>
      </div>
      {#if apiDropdownOpen}
      <div class="api-filter-dropdown show" role="listbox">
        <div class="api-checkbox-item" style="border-bottom:1px solid #e9ecef;margin-bottom:5px;padding-bottom:8px;">
          <input type="checkbox"
            id="selectAllApis"
            checked={selectedApis.size === allApiNames.length}
            on:change={e => { selectedApis = e.target.checked ? new Set(allApiNames) : new Set(); applyFilters() }}
          />
          <label for="selectAllApis">Select All / Deselect All</label>
        </div>
        {#each allApiNames as api}
        <div class="api-checkbox-item">
          <input type="checkbox"
            id="api_{api}"
            value={api}
            checked={selectedApis.has(api)}
            on:change={e => {
              if (e.target.checked) selectedApis.add(api); else selectedApis.delete(api)
              selectedApis = new Set(selectedApis)
              applyFilters()
            }}
          />
          <label for="api_{api}">{api}</label>
        </div>
        {/each}
      </div>
      {/if}
    </div>

    <!-- Machine ID filter -->
    <div class="filter-group api-filter-container">
      <label for="machineIdFilter">
        Machine ID
        {#if selectedMachines.size < allMachineIds.length}
          <span class="api-filter-count" style="display:inline">{selectedMachines.size}</span>
        {/if}
      </label>
      <div id="machineIdFilter" class="api-filter-toggle" on:click|stopPropagation={() => (machineDropdownOpen = !machineDropdownOpen)} on:keydown={e => e.key === 'Enter' && (machineDropdownOpen = !machineDropdownOpen)} role="button" tabindex="0">
        <span>{selectedMachines.size === allMachineIds.length ? 'All Selected' : `${selectedMachines.size} Selected`}</span>
      </div>
      {#if machineDropdownOpen}
      <div class="api-filter-dropdown show" role="listbox">
        <div class="api-checkbox-item" style="border-bottom:1px solid #e9ecef;margin-bottom:5px;padding-bottom:8px;">
          <input type="checkbox"
            id="selectAllMachines"
            checked={selectedMachines.size === allMachineIds.length}
            on:change={e => { selectedMachines = e.target.checked ? new Set(allMachineIds) : new Set(); applyFilters() }}
          />
          <label for="selectAllMachines">Select All</label>
        </div>
        {#each allMachineIds as machine}
        <div class="api-checkbox-item">
          <input type="checkbox"
            id="machine_{machine}"
            value={machine}
            checked={selectedMachines.has(machine)}
            on:change={e => {
              if (e.target.checked) selectedMachines.add(machine); else selectedMachines.delete(machine)
              selectedMachines = new Set(selectedMachines)
              applyFilters()
            }}
          />
          <label for="machine_{machine}">{machine}</label>
        </div>
        {/each}
      </div>
      {/if}
    </div>

    <div class="filter-group"><label for="lotSearch">Lot Number</label><input id="lotSearch" type="text" bind:value={lotSearch} placeholder="Search" /></div>
    <div class="filter-group"><label for="groupIdSearch">Group ID</label><input id="groupIdSearch" type="text" bind:value={groupIdSearch} placeholder="Search" /></div>
    <div class="filter-group"><label for="resultCodeSearch">Result Code</label><input id="resultCodeSearch" type="text" bind:value={resultCodeSearch} placeholder="e.g. 001, 202" /></div>
    <div class="filter-group"><label for="startTime">Start Time (CST/CDT)</label><input id="startTime" type="datetime-local" bind:value={startTime} step="1" /></div>
    <div class="filter-group"><label for="endTime">End Time (CST/CDT)</label><input id="endTime" type="datetime-local" bind:value={endTime} step="1" /></div>
  </div>

  <div class="filters-actions">
    <div class="filter-group">
      <span>Showing</span>
      <strong>{$filteredTransactions.length.toLocaleString()} / {allTxs.length.toLocaleString()}</strong>
    </div>
    <button class="btn btn-secondary" on:click={clearAll}>Clear Filters</button>
  </div>
</div>