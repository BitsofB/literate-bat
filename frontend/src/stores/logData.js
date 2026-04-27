import { writable, derived } from 'svelte/store'
import { searchCheckResultCode } from '../lib/parser.js'

export const logData = writable(null)
// Shape when set: { transactions: Transaction[], excludedCount: number, duplicateCount: number, isIndexedDB: boolean, error: string|null }

const _storage = {
  getItem: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  setItem: (k, v) => { try { localStorage.setItem(k, v) } catch {} },
}

function createPersistedBool(key, defaultVal) {
  const raw = _storage.getItem(key)
  const initial = raw === null ? defaultVal : raw !== 'false'
  const { subscribe, set } = writable(initial)
  return {
    subscribe,
    set(v) { _storage.setItem(key, String(v)); set(v) },
  }
}

export const keepDetailData = createPersistedBool('keepDetailData', true)

export const filterState = writable({
  selectedApis: null,      // null = all; Set<string> = only these
  selectedMachines: null,  // null = all; Set<string> = only these
  lotSearch: '',
  groupIdSearch: '',
  resultCodeSearch: '',
  startTime: '',
  endTime: '',
})

export const filteredTransactions = derived(
  [logData, filterState],
  ([$logData, $f]) => {
    if (!$logData) return []
    let txs = $logData.transactions

    if ($f.selectedApis !== null) {
      txs = txs.filter(t => $f.selectedApis.has(t.apiName))
    }
    if ($f.selectedMachines !== null) {
      txs = txs.filter(t => $f.selectedMachines.has(t.machineId))
    }
    if ($f.lotSearch) {
      const q = $f.lotSearch.toLowerCase()
      txs = txs.filter(t =>
        (t.lotNo && t.lotNo.toLowerCase().includes(q)) ||
        (t.allLotNos && t.allLotNos.some(l => l.toLowerCase().includes(q)))
      )
    }
    if ($f.groupIdSearch) {
      const q = $f.groupIdSearch.toLowerCase()
      txs = txs.filter(t => t.groupID && t.groupID.id && t.groupID.id.toLowerCase().includes(q))
    }
    if ($f.resultCodeSearch) {
      const q = $f.resultCodeSearch.toLowerCase()
      txs = txs.filter(t => searchCheckResultCode(t.response, q))
    }
    if ($f.startTime) {
      const start = $f.startTime.replace('T', ' ')
      txs = txs.filter(t => t._localTime >= start)
    }
    if ($f.endTime) {
      const end = $f.endTime.replace('T', ' ')
      txs = txs.filter(t => t._localTime <= end)
    }

    return txs
  }
)

export function resetLogData() {
  logData.set(null)
}

export function resetFilterState() {
  filterState.set({
    selectedApis: null,
    selectedMachines: null,
    lotSearch: '',
    groupIdSearch: '',
    resultCodeSearch: '',
    startTime: '',
    endTime: '',
  })
}