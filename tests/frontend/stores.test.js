import { describe, it, expect, beforeEach } from 'vitest'
import { get } from 'svelte/store'
import {
  logData,
  filterState,
  filteredTransactions,
  keepDetailData,
  resetLogData,
  resetFilterState,
} from '../../frontend/src/stores/logData.js'

const MOCK_TRANSACTIONS = [
  {
    timestamp: '2024-01-15T10:00:00', messageId: 'REQ-1', apiName: 'TestReq',
    machineId: 'KE1', lotNo: 'LOT001', allLotNos: ['LOT001'], environment: 'Prod',
    groupID: { type: 'Tray', id: 'T001' }, outputQuantity: '', responseTime: '1.000',
    resultCode: '200000', hasError: false, request: null, response: null,
    _localTime: '2024-01-15 04:00:00', _timezone: 'CST', _isAlreadyLocal: false,
    _localDateObj: new Date('2024-01-15T04:00:00'), _responseTimeNum: 1.0,
    _errorKey: null, _errorCode: null, _errorText: null,
  },
  {
    timestamp: '2024-01-15T11:00:00', messageId: 'REQ-2', apiName: 'OtherReq',
    machineId: 'KE2', lotNo: 'LOT002', allLotNos: ['LOT002'], environment: 'QA',
    groupID: { type: null, id: '' }, outputQuantity: '', responseTime: '2.000',
    resultCode: '001', hasError: true, request: null, response: null,
    _localTime: '2024-01-15 05:00:00', _timezone: 'CST', _isAlreadyLocal: false,
    _localDateObj: new Date('2024-01-15T05:00:00'), _responseTimeNum: 2.0,
    _errorKey: '001|Invalid Equipment ID', _errorCode: '001', _errorText: 'Invalid Equipment ID',
  },
]

describe('logData store', () => {
  beforeEach(() => { resetLogData() })

  it('initializes to null', () => {
    expect(get(logData)).toBeNull()
  })

  it('accepts parsed data object', () => {
    logData.set({ transactions: MOCK_TRANSACTIONS, excludedCount: 2, duplicateCount: 0, isIndexedDB: false, error: null })
    expect(get(logData).transactions).toHaveLength(2)
    expect(get(logData).excludedCount).toBe(2)
  })

  it('resets to null', () => {
    logData.set({ transactions: MOCK_TRANSACTIONS, excludedCount: 0, duplicateCount: 0, isIndexedDB: false, error: null })
    resetLogData()
    expect(get(logData)).toBeNull()
  })
})

describe('filterState store', () => {
  beforeEach(() => { resetFilterState() })

  it('initializes with empty filter values', () => {
    const s = get(filterState)
    expect(s.lotSearch).toBe('')
    expect(s.groupIdSearch).toBe('')
    expect(s.resultCodeSearch).toBe('')
    expect(s.startTime).toBe('')
    expect(s.endTime).toBe('')
    expect(s.selectedApis).toBeNull()
    expect(s.selectedMachines).toBeNull()
  })

  it('can be updated partially', () => {
    filterState.update(s => ({ ...s, lotSearch: 'LOT001' }))
    expect(get(filterState).lotSearch).toBe('LOT001')
  })
})

describe('filteredTransactions derived store', () => {
  beforeEach(() => {
    resetLogData()
    resetFilterState()
  })

  it('returns empty array when logData is null', () => {
    expect(get(filteredTransactions)).toHaveLength(0)
  })

  it('returns all transactions when no filters active', () => {
    logData.set({ transactions: MOCK_TRANSACTIONS, excludedCount: 0, duplicateCount: 0, isIndexedDB: false, error: null })
    expect(get(filteredTransactions)).toHaveLength(2)
  })

  it('filters by lotSearch', () => {
    logData.set({ transactions: MOCK_TRANSACTIONS, excludedCount: 0, duplicateCount: 0, isIndexedDB: false, error: null })
    filterState.update(s => ({ ...s, lotSearch: 'LOT001' }))
    expect(get(filteredTransactions)).toHaveLength(1)
    expect(get(filteredTransactions)[0].messageId).toBe('REQ-1')
  })

  it('filters by selectedApis', () => {
    logData.set({ transactions: MOCK_TRANSACTIONS, excludedCount: 0, duplicateCount: 0, isIndexedDB: false, error: null })
    filterState.update(s => ({ ...s, selectedApis: new Set(['TestReq']) }))
    expect(get(filteredTransactions)).toHaveLength(1)
    expect(get(filteredTransactions)[0].apiName).toBe('TestReq')
  })

  it('filters by startTime', () => {
    logData.set({ transactions: MOCK_TRANSACTIONS, excludedCount: 0, duplicateCount: 0, isIndexedDB: false, error: null })
    filterState.update(s => ({ ...s, startTime: '2024-01-15T05:30' }))
    // REQ-1 local time 04:00, REQ-2 local time 05:00 — both before 05:30
    expect(get(filteredTransactions)).toHaveLength(0)
  })
})

describe('keepDetailData store', () => {
  it('returns a boolean', () => {
    expect(typeof get(keepDetailData)).toBe('boolean')
  })
})