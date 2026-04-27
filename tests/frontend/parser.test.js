import { describe, it, expect } from 'vitest'
import {
  extractTimestamp,
  extractUUID,
  extractJSON,
  extractEnvironment,
  calculateResponseTime,
  convertUTCtoLocal,
  isError,
  searchCheckResultCode,
  parseLogContentToArray,
  convertCSVContentToLog,
  parseCSVLine,
} from '../../frontend/src/lib/parser.js'

const CALL_LINE = '[2024-01-15T10:00:00] [INFO] to_mes - abc123_0,Call,https://mes-ks.us.panasonic.com/api,REQ-KE-001-001,{"ReqHeader":{"MessageID":"REQ-KE-001-001"},"TestReq":{"MachineInfo":{"MachineID":"KE1"}}}'
const RET_LINE  = '[2024-01-15T10:00:01] [INFO] to_mes - abc123_0,Returned,https://mes-ks.us.panasonic.com/api,REQ-KE-001-001,{"ResHeader":{"ResultCode":"200000"}}'
const LOG_CONTENT = CALL_LINE + '\n' + RET_LINE

describe('extractTimestamp', () => {
  it('extracts timestamp from brackets', () => {
    expect(extractTimestamp(CALL_LINE)).toBe('2024-01-15T10:00:00')
  })
  it('returns null for lines without brackets', () => {
    expect(extractTimestamp('no timestamp')).toBeNull()
  })
})

describe('extractUUID', () => {
  it('extracts UUID from log line', () => {
    expect(extractUUID(CALL_LINE)).toBe('abc123')
  })
  it('returns null when no UUID pattern', () => {
    expect(extractUUID('no uuid here')).toBeNull()
  })
})

describe('extractJSON', () => {
  it('extracts JSON object from Call line', () => {
    const result = extractJSON(CALL_LINE)
    expect(result).not.toBeNull()
    expect(result.ReqHeader.MessageID).toBe('REQ-KE-001-001')
  })
  it('returns null for lines without JSON', () => {
    expect(extractJSON('plain text line')).toBeNull()
  })
})

describe('extractEnvironment', () => {
  it('detects Prod from mes-ks.us.panasonic.com', () => {
    expect(extractEnvironment(CALL_LINE)).toBe('Prod')
  })
  it('detects QA from qa-mes.us.panasonic.com', () => {
    const line = '[t] to_mes - x_0,Call,https://qa-mes.us.panasonic.com/api,REQ-1,{}'
    expect(extractEnvironment(line)).toBe('QA')
  })
  it('returns null for Returned lines', () => {
    expect(extractEnvironment(RET_LINE)).toBeNull()
  })
})

describe('calculateResponseTime', () => {
  it('calculates seconds with 3 decimal places', () => {
    expect(calculateResponseTime('2024-01-15T10:00:00', '2024-01-15T10:00:01')).toBe('1.000')
  })
  it('returns null for null input', () => {
    expect(calculateResponseTime(null, null)).toBeNull()
  })
})

describe('convertUTCtoLocal', () => {
  it('returns empty for null input', () => {
    expect(convertUTCtoLocal(null).local).toBe('')
  })
  it('treats REQ-SD-MC- messages as already local', () => {
    const r = convertUTCtoLocal('2024-01-15T10:00:00', 'REQ-SD-MC-001')
    expect(r.isAlreadyLocal).toBe(true)
    expect(r.local).toBe('2024-01-15 10:00:00')
  })
  it('converts UTC to America/Chicago time', () => {
    // 2024-01-15T20:00:00 UTC = 2024-01-15T14:00:00 CST (UTC-6)
    const r = convertUTCtoLocal('2024-01-15T20:00:00')
    expect(r.local).toBe('2024-01-15 14:00:00')
    expect(r.timezone).toBe('CST')
  })
})

describe('isError', () => {
  it('returns false for null', () => {
    expect(isError(null)).toBe(false)
  })
  it('returns true when success is false', () => {
    expect(isError({ success: false })).toBe(true)
  })
  it('returns true when ResultCode does not end with 000', () => {
    expect(isError({ ResHeader: { ResultCode: '001' } })).toBe(true)
  })
  it('returns false when ResultCode ends with 000', () => {
    expect(isError({ ResHeader: { ResultCode: '200000' } })).toBe(false)
  })
  it('returns true for HTTP error', () => {
    expect(isError({ error: true, status_code: 500 })).toBe(true)
  })
})

describe('searchCheckResultCode', () => {
  it('returns true when code matches', () => {
    expect(searchCheckResultCode({ CheckResultCode: ['001'] }, '001')).toBe(true)
  })
  it('returns false when no match', () => {
    expect(searchCheckResultCode({ CheckResultCode: ['000'] }, '001')).toBe(false)
  })
  it('searches recursively', () => {
    expect(searchCheckResultCode({ nested: { CheckResultCode: ['002'] } }, '002')).toBe(true)
  })
})

describe('parseLogContentToArray', () => {
  it('parses a Call+Returned pair into one transaction', () => {
    const { transactions, excludedCount } = parseLogContentToArray(LOG_CONTENT)
    expect(transactions).toHaveLength(1)
    expect(transactions[0].messageId).toBe('REQ-KE-001-001')
    expect(transactions[0].machineId).toBe('KE1')
    expect(transactions[0].responseTime).toBe('1.000')
    expect(transactions[0].hasError).toBe(false)
    expect(transactions[0].environment).toBe('Prod')
    expect(excludedCount).toBe(0)
  })
  it('excludes records with NONE MessageID', () => {
    const line = '[2024-01-15T10:00:00] to_mes - x_0,Call,https://mes.example.com/api,NONE,{"ReqHeader":{"MessageID":"NONE"}}'
    const { transactions, excludedCount } = parseLogContentToArray(line)
    expect(transactions).toHaveLength(0)
    expect(excludedCount).toBe(1)
  })
  it('marks error when ResultCode is not 000', () => {
    const errLine = '[2024-01-15T10:00:01] to_mes - abc123_0,Returned,https://mes.example.com/api,REQ-KE-001-001,{"ResHeader":{"ResultCode":"001"}}'
    const { transactions } = parseLogContentToArray(CALL_LINE + '\n' + errLine)
    expect(transactions[0].hasError).toBe(true)
  })
})

describe('parseCSVLine', () => {
  it('splits a plain CSV line', () => {
    expect(parseCSVLine('a,b,c')).toEqual(['a', 'b', 'c'])
  })
  it('handles quoted fields with embedded commas', () => {
    expect(parseCSVLine('"a,b",c')).toEqual(['a,b', 'c'])
  })
  it('handles doubled quotes inside quoted fields', () => {
    expect(parseCSVLine('"a""b",c')).toEqual(['a"b', 'c'])
  })
})

describe('convertCSVContentToLog', () => {
  it('converts a CSV row to Call+Returned log lines', () => {
    const header = 'request_timestamp,response_timestamp,request_name,request_message_id,machine_id,request_body,response_body'
    const row = '2024-01-15 10:00:00,2024-01-15 10:00:01,TestReq,REQ-1,KE1,{"ReqHeader":{}},{"ResHeader":{}}'
    const result = convertCSVContentToLog(header + '\n' + row)
    expect(result).toContain(',Call,')
    expect(result).toContain(',Returned,')
    expect(result).toContain('REQ-1')
  })
})