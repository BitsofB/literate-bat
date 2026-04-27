export function extractTimestamp(line) {
            const match = line.match(/\[(.*?)\]/);
            return match ? match[1] : null;
        }

export function extractUUID(line) {
            const match = line.match(/- (.*?)_\d+,/);
            return match ? match[1] : null;
        }

export function extractJSON(line) {
            try {
                if (line.includes(',Call,')) {
                    let match = line.match(/,Call,.*?,.*?,(\{.+\})\s*$/);
                    if (match) return JSON.parse(match[1]);
                    match = line.match(/,Call,(\{.+\})\s*$/);
                    if (match) return JSON.parse(match[1]);
                }
                if (line.includes(',Returned,')) {
                    let match = line.match(/,Returned,.*?,.*?,(\{.+\})\s*$/);
                    if (match) return JSON.parse(match[1]);
                    match = line.match(/,Returned,.*?,(\{.+\})\s*$/);
                    if (match) return JSON.parse(match[1]);
                }
                const jsonStart = line.indexOf('{"');
                if (jsonStart !== -1) return JSON.parse(line.substring(jsonStart));
            } catch (e) {}
            return null;
        }

export function extractEnvironment(line) {
            // Call行からURIを抽出して環境を判定
            if (line.includes(',Call,')) {
                if (line.includes('://mes-ks.us.panasonic.com') || line.includes('://mes-ks-internal.us.panasonic.com')) {
                    return 'Prod';
                }
                if (line.includes('://qa-mes.us.panasonic.com')) {
                    return 'QA';
                }
                if (line.includes('://10.162.0.135:57035') || line.includes('10.162.0.135:57035/api')) {
                    return 'Stub';
                }
            }
            return null;
        }

export function extractMachineId(requestData) {
            for (const value of Object.values(requestData)) {
                if (value && typeof value === 'object') {
                    if (value.MachineInfo?.MachineID) return value.MachineInfo.MachineID;
                    if (value.MachineID) return value.MachineID;
                    if (value.StationID) return value.StationID;
                    if (value.FromStationID) return value.FromStationID;
                }
            }
            return '';
        }

export function extractLotNo(requestData) {
            // 再帰的にロット関連フィールドを探す
            function searchLot(obj) {
                if (!obj || typeof obj !== 'object') return null;
                
                // 配列の場合は最初の要素をチェック
                if (Array.isArray(obj)) {
                    if (obj.length > 0) {
                        return searchLot(obj[0]);
                    }
                    return null;
                }
                
                // 直接チェック（優先順位順）
                if (obj.LotNo) return obj.LotNo;
                if (obj.LotNumber) return obj.LotNumber;
                if (obj.LotID) return obj.LotID;
                if (obj.ProductionLot) return obj.ProductionLot;
                if (obj.InputLot) return obj.InputLot;
                if (obj.OddProductionLot) return obj.OddProductionLot;
                if (obj.EvenProductionLot) return obj.EvenProductionLot;
                
                // 子オブジェクトを再帰的にチェック
                for (const value of Object.values(obj)) {
                    const result = searchLot(value);
                    if (result) return result;
                }
                
                return null;
            }
            
            return searchLot(requestData) || '';
        }

export function extractAllLotNos(requestData) {
            // すべてのロット番号を収集する
            const lotNos = new Set();
            
            function searchAllLots(obj) {
                if (!obj || typeof obj !== 'object') return;
                
                // 配列の場合は全要素をチェック
                if (Array.isArray(obj)) {
                    obj.forEach(item => searchAllLots(item));
                    return;
                }
                
                // ロット関連フィールドをチェック
                if (obj.LotNo && typeof obj.LotNo === 'string') lotNos.add(obj.LotNo);
                if (obj.LotNumber && typeof obj.LotNumber === 'string') lotNos.add(obj.LotNumber);
                if (obj.LotID && typeof obj.LotID === 'string') lotNos.add(obj.LotID);
                if (obj.ProductionLot && typeof obj.ProductionLot === 'string') lotNos.add(obj.ProductionLot);
                if (obj.InputLot && typeof obj.InputLot === 'string') lotNos.add(obj.InputLot);
                if (obj.OddProductionLot && typeof obj.OddProductionLot === 'string') lotNos.add(obj.OddProductionLot);
                if (obj.EvenProductionLot && typeof obj.EvenProductionLot === 'string') lotNos.add(obj.EvenProductionLot);
                if (obj.FoilLot && typeof obj.FoilLot === 'string') lotNos.add(obj.FoilLot);
                if (obj.ConsolidatedLotNumber && typeof obj.ConsolidatedLotNumber === 'string') lotNos.add(obj.ConsolidatedLotNumber);
                
                // 子オブジェクトを再帰的にチェック
                for (const value of Object.values(obj)) {
                    if (value && typeof value === 'object') {
                        searchAllLots(value);
                    }
                }
            }
            
            searchAllLots(requestData);
            return Array.from(lotNos);
        }

export function extractGroupID(requestData) {
            // Extract Group ID related fields
            // Priority: BottomTrayID > TrayID > CassetteID > JigID > RackID > ContainerID
            
            function searchGroupID(obj) {
                if (!obj || typeof obj !== 'object') return null;
                
                // Check first element if array
                if (Array.isArray(obj)) {
                    for (const item of obj) {
                        const result = searchGroupID(item);
                        if (result) return result;
                    }
                    return null;
                }
                
                // Check Group ID related fields in priority order
                if (obj.BottomTrayID && typeof obj.BottomTrayID === 'string') {
                    return { type: 'BottomTray', id: obj.BottomTrayID };
                }
                if (obj.TrayID && typeof obj.TrayID === 'string') {
                    return { type: 'Tray', id: obj.TrayID };
                }
                if (obj.CassetteID && typeof obj.CassetteID === 'string') {
                    return { type: 'Cassette', id: obj.CassetteID };
                }
                if (obj.JigID && typeof obj.JigID === 'string') {
                    return { type: 'Jig', id: obj.JigID };
                }
                if (obj.RackID && typeof obj.RackID === 'string') {
                    return { type: 'Rack', id: obj.RackID };
                }
                if (obj.ContainerID && typeof obj.ContainerID === 'string') {
                    return { type: 'Container', id: obj.ContainerID };
                }
                
                // Recursively check child objects
                for (const value of Object.values(obj)) {
                    if (value && typeof value === 'object') {
                        const result = searchGroupID(value);
                        if (result) return result;
                    }
                }
                
                return null;
            }
            
            const result = searchGroupID(requestData);
            return result || { type: null, id: '' };
        }

export function extractOutputQuantity(data) {
            if (!data || typeof data !== 'object') return '';
            if (data.OutputSheetQuantity !== undefined) return data.OutputSheetQuantity;
            if (data.GoodPitchCount !== undefined) return data.GoodPitchCount;
            for (const key of Object.keys(data)) {
                if (typeof data[key] === 'object' && data[key] !== null) {
                    const result = extractOutputQuantity(data[key]);
                    if (result !== '') return result;
                }
            }
            return '';
        }

export function calculateResponseTime(startTime, endTime) {
            try {
                const start = new Date(startTime.replace('T', ' '));
                const end = new Date(endTime.replace('T', ' '));
                return ((end - start) / 1000).toFixed(3);
            } catch (e) {
                return null;
            }
        }

export function isError(response) {
            if (!response) return false;
            
            // Check for success: false (for REQ-SD-MC-043)
            if (response.success === false) return true;
            
            // ResHeaderのResultCodeをチェック
            const resultCode = response.ResHeader?.ResultCode;
            if (resultCode && !resultCode.endsWith('000')) return true;
            
            // タイムアウトエラーのチェック
            if (response.error_type === 'TIMEOUT') return true;
            
            // その他の一般的なエラーフラグ
            if (response.error === true) return true;
            if (response.status_code && response.status_code >= 400) return true;
            if (response.error_details) return true;
            if (response.plc_response_code && response.plc_response_code !== "0000") return true;
            if (response.code) return true;
            if (response.details) return true;
            
            // ResultDetailCode、CheckResultCode、ResultCode配列をチェック
            return checkResultCodes(response);
        }

export function checkResultCodes(obj) {
            if (!obj || typeof obj !== 'object') return false;
            
            for (let key in obj) {
                // ResultDetailCode、CheckResultCode、または配列のResultCodeをチェック
                if (key === 'ResultDetailCode' || key === 'CheckResultCode' || 
                    (key === 'ResultCode' && Array.isArray(obj[key]))) {
                    const codes = obj[key];
                    if (Array.isArray(codes) && codes.length > 0) {
                        // すべてのコードが"000"でない場合はエラー
                        if (!codes.every(code => code === "000")) {
                            return true;
                        }
                    }
                }
                
                // 再帰的にネストされたオブジェクトをチェック
                if (typeof obj[key] === 'object') {
                    if (checkResultCodes(obj[key])) {
                        return true;
                    }
                }
            }
            
            return false;
        }

export function searchCheckResultCode(obj, searchValue) {
            if (!obj || typeof obj !== 'object') return false;
            
            // If CheckResultCode is found
            if (obj.CheckResultCode) {
                const codes = Array.isArray(obj.CheckResultCode) ? obj.CheckResultCode : [obj.CheckResultCode];
                // Check if search value is included (partial match)
                for (const code of codes) {
                    if (code != null) {
                        const codeStr = String(code).toLowerCase();
                        if (codeStr.includes(searchValue)) {
                            return true;
                        }
                    }
                }
            }
            
            // Also search ResultDetailCode
            if (obj.ResultDetailCode) {
                const codes = Array.isArray(obj.ResultDetailCode) ? obj.ResultDetailCode : [obj.ResultDetailCode];
                for (const code of codes) {
                    if (code != null) {
                        const codeStr = String(code).toLowerCase();
                        if (codeStr.includes(searchValue)) {
                            return true;
                        }
                    }
                }
            }
            
            // Recursively search child objects
            for (const value of Object.values(obj)) {
                if (typeof value === 'object' && value !== null) {
                    if (searchCheckResultCode(value, searchValue)) {
                        return true;
                    }
                }
            }
            
            return false;
        }

export function convertUTCtoLocal(utcTimeStr, messageId = null) {
            if (!utcTimeStr) return { local: '', timezone: '' };
            
            // For REQ-SD-MC-043, timestamp is already in local time (CST/CDT)
            if (messageId && messageId.startsWith('REQ-SD-MC-')) {
                return { 
                    local: utcTimeStr.replace('T', ' '), 
                    timezone: 'CST/CDT',
                    isAlreadyLocal: true 
                };
            }
            
            try {
                const isoStr = utcTimeStr.replace(' ', 'T');
                const utcDate = new Date(isoStr + 'Z');
                if (isNaN(utcDate.getTime())) return { local: 'Invalid Date', timezone: '' };
                
                // Use toLocaleString for complete datetime string (avoid 24-hour bug)
                const localStr = utcDate.toLocaleString('en-US', {
                    timeZone: 'America/Chicago',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false
                });
                
                // Get timezone name
                const timezoneName = utcDate.toLocaleString('en-US', {
                    timeZone: 'America/Chicago',
                    timeZoneName: 'short'
                }).split(' ').pop();
                
                // Parse MM/DD/YYYY, HH:mm:ss format
                const match = localStr.match(/(\d{2})\/(\d{2})\/(\d{4}),?\s+(\d{2}):(\d{2}):(\d{2})/);
                if (match) {
                    const [, month, day, year, hour, minute, second] = match;
                    const localTimeStr = `${year}-${month}-${day} ${hour}:${minute}:${second}`;
                    return { local: localTimeStr, timezone: timezoneName };
                }
                
                // Fallback if parsing fails
                return { local: localStr, timezone: timezoneName };
            } catch (e) {
                return { local: 'Error', timezone: '' };
            }
        }

export function getErrorInfo(transaction) {
            if (!transaction.hasError) return null;
            
            if (!transaction.response) {
                return { code: 'NO_RESPONSE', text: 'No response' };
            }
            
            const errorCodeMap = {
                '000': 'Success', '001': 'Invalid Equipment ID', '002': 'Invalid Model Number', '003': 'Invalid User ID',
                '004': 'Invalid Production Lot', '005': 'Invalid Production Lot (Odd)', '006': 'Invalid Production Lot (Even)',
                '007': 'Invalid Input Lot', '008': 'Invalid Current Step Count', '009': 'Invalid Total Step Count',
                '010': 'Invalid Transfer Tank Number', '011': 'Invalid Transfer Remaining Amount', '012': 'Invalid Foil Material Code',
                '013': 'Invalid Storage Tank Number A', '014': 'Invalid Storage Tank Number B', '015': 'Invalid Slit Column Count',
                '016': 'Invalid Input Rack ID', '017': 'Invalid Output Rack ID', '018': 'Invalid Input Bobbin ID',
                '019': 'Invalid Output Bobbin ID', '020': 'Invalid Item Code', '021': 'Invalid Trial Classification',
                '022': 'Invalid Budget Unit', '023': 'Invalid Good Product Count', '024': 'Invalid Defect Count', '025': 'Invalid Handling Quantity',
                '026': 'Invalid Ring Switch Bit', '027': 'Invalid Column Number', '028': 'Invalid Rack ID',
                '029': 'Invalid Bobbin ID', '030': 'Invalid Bobbin (Winding) Rack Column Number', '031': 'Invalid Pancake Column Count',
                '101': 'Request Process Not Set', '102': 'Configuration Check Exception', '103': 'Token API Status Error',
                '104': 'Invalid Token Object', '105': 'Access Token Not Set', '106': 'Access Token Configuration Exception',
                '107': 'Group Creation API General Error', '108': 'Group Creation API Duplicate Error',
                '109': 'Workflow Start Message Creation Error', '110': 'Workflow Signal Message Creation Error',
                '111': 'Invalid Wait ID', '112': 'Wait Object Not Retrieved', '113': 'Workflow Status Timeout',
                '114': 'Kafka Data Transmission Error', '115': 'Exception During Workflow Wait', '201': 'Workflow Complete (No WF Error)',
                '301': 'Inventory Query Failed', '302': 'No Inventory', '303': 'Inventory Attribute Retrieval Failed',
                '304': 'Inventory Current Segment Retrieval Failed', '305': 'Inventory Segment Attribute Retrieval Failed',
                '306': 'Consumption Retrieval Failed', '307': 'Inventory Consumption Query Failed', '308': 'Adjustment Quantity Retrieval Failed',
                '309': 'Inventory Adjustment Quantity Query Failed', '310': 'Inventory Attribute Query Failed', '311': 'Spec Resource Retrieval Failed',
                '312': 'Spec Query Failed', '313': 'Group Property Attribute Retrieval Failed', '314': 'Device By Query Failed',
                '315': 'Spec Timezone Retrieval Failed', '316': 'Spec User Delimiter Retrieval Failed',
                '317': 'Inventory Group Failed', '318': 'Inventory Group Parameter Failed',
                '319': 'Inventory State Attribute Retrieval Failed', '320': 'Group Property Attribute Retrieval Failed',
                '321': 'Group Price Retrieval Failed', '322': 'Inventory Group Retrieval Failed',
                '323': 'Inventory State DB Retrieval Failed', '324': 'Inventory State Attribute Retrieval Failed',
                '325': 'Inventory Price Retrieval Failed', '326': 'Parent Group Retrieval Failed', '327': 'Inventory State Retrieval Failed',
                '328': 'Local Configuration General Error', '329': 'Miner Tenant Retrieval Failed',
                '330': 'Miner Retrieval Failed', '331': 'Miner Link Retrieval Failed', '332': 'Miner State Retrieval Failed',
                '333': 'Operation Adaptability Retrieval Failed', '334': 'Step Query Failed', '335': 'Traceability Parameter Retrieval Failed',
                '351': 'Process Complete API Call Failed', '352': 'Process Check Startup API Call Failed',
                '353': 'Process Complete API Call Failed',
                '400': '400 Error (Details Unknown)', '401': '401 Authentication Error', '403': '403 Access Forbidden',
                '404': '404 Not Found', '500': '500 Server Error', '502': '502 Bad Gateway',
                '503': '503 Service Unavailable',
                'MC000': 'API Result Header Normal', 'MC001': 'Request Object Parse Exception',
                'MC002': 'Request Object and Message ID Mismatch', 'MC003': 'Unexpected Message Received',
                'TIMEOUT': 'MES Response Timeout'
            };
            
            function extractErrorInfo(obj, info = { 
                checkCodes: [], checkTexts: [], 
                detailCodes: [], detailTexts: [],
                resultCodes: []
            }) {
                if (!obj || typeof obj !== 'object') return info;
                
                for (let key in obj) {
                    if (key === 'CheckResultCode') {
                        const codes = Array.isArray(obj[key]) ? obj[key] : [obj[key]];
                        const errorCodes = codes.filter(c => c !== "000");
                        if (errorCodes.length > 0) {
                            info.checkCodes.push(...errorCodes);
                            if (obj['CheckResultCodeText']?.En) {
                                info.checkTexts.push(...obj['CheckResultCodeText'].En);
                            } else if (obj['CheckResultCodeText']?.Ja) {
                                info.checkTexts.push(...obj['CheckResultCodeText'].Ja);
                            }
                        }
                    }
                    
                    if (key === 'ResultDetailCode') {
                        const codes = Array.isArray(obj[key]) ? obj[key] : [obj[key]];
                        const errorCodes = codes.filter(c => c !== "000");
                        if (errorCodes.length > 0) {
                            info.detailCodes.push(...errorCodes);
                            if (obj['ResultDetailCodeText']?.En) {
                                info.detailTexts.push(...obj['ResultDetailCodeText'].En);
                            } else if (obj['ResultDetailCodeText']?.Ja) {
                                info.detailTexts.push(...obj['ResultDetailCodeText'].Ja);
                            }
                        }
                    }
                    
                    if (key === 'ResultCode' && Array.isArray(obj[key])) {
                        const errorCodes = obj[key].filter(c => c !== "000");
                        if (errorCodes.length > 0) {
                            info.resultCodes.push(...errorCodes);
                        }
                    }
                    
                    if (typeof obj[key] === 'object') {
                        extractErrorInfo(obj[key], info);
                    }
                }
                return info;
            }
            
            const errorInfo = extractErrorInfo(transaction.response);
            
            if (errorInfo.checkCodes.length > 0) {
                const texts = errorInfo.checkCodes.map((code, index) => {
                    return errorInfo.checkTexts[index] || 'Check Error';
                });
                return { code: errorInfo.checkCodes.join(', '), text: texts.join(', ') };
            }
            
            if (errorInfo.detailCodes.length > 0) {
                const texts = errorInfo.detailCodes.map((code, index) => {
                    return errorCodeMap[code] || errorInfo.detailTexts[index] || 'Error';
                });
                return { code: errorInfo.detailCodes.join(', '), text: texts.join(', ') };
            }
            
            if (errorInfo.resultCodes.length > 0) {
                const texts = errorInfo.resultCodes.map(code => {
                    return errorCodeMap[code] || 'Error';
                });
                return { code: errorInfo.resultCodes.join(', '), text: texts.join(', ') };
            }
            
            if (transaction.response?.error_type === 'TIMEOUT') {
                return { code: 'TIMEOUT', text: 'MES Response Timeout' };
            }
            
            // Error handling for success: false (for REQ-SD-MC-043)
            if (transaction.response?.success === false && transaction.response?.error) {
                let errorText = transaction.response.error;
                let errorCode = 'REQUEST_FAILED';
                
                // Extract HTTP status code
                const httpMatch = errorText.match(/HTTP response code: (\d+)/);
                if (httpMatch) {
                    errorCode = httpMatch[1];
                    errorText = `HTTP Error ${errorCode}: ${errorText}`;
                }
                // Detect timeout errors
                else if (errorText.includes('Read timed out') || errorText.includes('timeout')) {
                    errorCode = 'TIMEOUT';
                    errorText = 'Request Timeout: ' + errorText;
                }
                
                return {
                    code: errorCode,
                    text: errorText
                };
            }
            
            if (transaction.response?.details && Array.isArray(transaction.response.details)) {
                for (const detail of transaction.response.details) {
                    if (detail.code === 'SamePlaceInventoryMovement') {
                        return {
                            code: 'SamePlaceInventoryMovement',
                            text: 'Same Place Inventory Movement Error (Solution: Return inventory to Material Source)'
                        };
                    }
                    if (detail.target?.value?.status === 'Fail') {
                        const targetValue = detail.target.value;
                        const findErrorInfo = (steps) => {
                            if (!Array.isArray(steps)) return null;
                            for (const step of steps) {
                                if (step.status === 'Fail') {
                                    if (step.meta?.ResponseBody?.details && Array.isArray(step.meta.ResponseBody.details)) {
                                        for (const rbDetail of step.meta.ResponseBody.details) {
                                            if (rbDetail.code === 'SamePlaceInventoryMovement') {
                                                return {
                                                    code: 'SamePlaceInventoryMovement',
                                                    message: 'Same Place Inventory Movement Error (Solution: Return inventory to Material Source)'
                                                };
                                            }
                                            if (rbDetail.code) {
                                                return {
                                                    code: rbDetail.code,
                                                    message: rbDetail.message || 'Error'
                                                };
                                            }
                                        }
                                    }
                                    if (step.meta?.ErrorMessage) {
                                        return {
                                            code: 'STEP_ERROR',
                                            message: step.meta.ErrorMessage
                                        };
                                    }
                                    if (step.meta?.NestedResults) {
                                        const result = findErrorInfo(step.meta.NestedResults);
                                        if (result) return result;
                                    }
                                    if (step.meta?.BranchResults) {
                                        for (const branch of step.meta.BranchResults) {
                                            if (branch.meta?.NestedResults) {
                                                const result = findErrorInfo(branch.meta.NestedResults);
                                                if (result) return result;
                                            }
                                        }
                                    }
                                }
                            }
                            return null;
                        };
                        const errorInfo = findErrorInfo(targetValue.steps);
                        if (errorInfo) {
                            return {
                                code: errorInfo.code,
                                text: `${targetValue.name}: ${errorInfo.message}`
                            };
                        }
                        return {
                            code: detail.code || 'WORKFLOW_FAIL',
                            text: `Workflow failed: ${targetValue.name || 'Unknown'}`
                        };
                    }
                    if (detail.code) {
                        return {
                            code: detail.code,
                            text: detail.message || 'Error'
                        };
                    }
                }
            }
            
            if (transaction.response.status_code >= 400) {
                return {
                    code: transaction.response.status_code.toString(),
                    text: transaction.response.error_details?.message || transaction.response.message || 'HTTP Error'
                };
            }
            
            if (transaction.resultCode && !transaction.resultCode.endsWith('000')) {
                return {
                    code: transaction.resultCode,
                    text: errorCodeMap[transaction.resultCode] || 'ResultCode Error'
                };
            }
            
            return { code: 'UNKNOWN', text: 'Unknown error' };
        }

export function enrichTransactions(transactions) {
            for (let i = 0; i < transactions.length; i++) {
                const t = transactions[i];
                if (t._localTime !== undefined) continue;
                const ti = convertUTCtoLocal(t.timestamp, t.messageId);
                t._localTime = ti.local;
                t._timezone = ti.timezone;
                t._isAlreadyLocal = ti.isAlreadyLocal || false;
                t._localDateObj = new Date(ti.local.replace(' ', 'T'));
                t._responseTimeNum = t.responseTime ? parseFloat(t.responseTime) : null;
                if (t.hasError) {
                    const ei = getErrorInfo(t);
                    t._errorKey = ei ? `${ei.code}|${ei.text}` : null;
                    t._errorCode = ei ? ei.code : null;
                    t._errorText = ei ? ei.text : null;
                }
            }
        }

export function parseCSVLine(line) {
            const result = [];
            let current = '';
            let inQuotes = false;
            
            for (let i = 0; i < line.length; i++) {
                const char = line[i];
                
                if (char === '"') {
                    if (inQuotes && line[i + 1] === '"') {
                        current += '"';
                        i++;
                    } else {
                        inQuotes = !inQuotes;
                    }
                } else if (char === ',' && !inQuotes) {
                    result.push(current);
                    current = '';
                } else {
                    current += char;
                }
            }
            result.push(current);
            return result;
        }

export function generateSimpleUUID() {
            return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                const r = Math.random() * 16 | 0;
                const v = c === 'x' ? r : (r & 0x3 | 0x8);
                return v.toString(16);
            });
        }

export function processLine(line, pendingCalls, transactions, state) {
            if (line.includes(',Call,')) {
                const timestamp = extractTimestamp(line);
                const uuid = extractUUID(line);
                const requestData = extractJSON(line);
                const environment = extractEnvironment(line);
                
                if (!requestData || !uuid) return;
                
                const messageId = requestData.ReqHeader?.MessageID;
                if (!messageId || messageId === 'NONE') {
                    state.excluded++;
                    return;
                }
                
                const apiName = Object.keys(requestData).find(k => k.endsWith('Req')) || 'Unknown';
                const machineId = extractMachineId(requestData);
                const lotNo = extractLotNo(requestData);
                const allLotNos = extractAllLotNos(requestData);
                const groupID = extractGroupID(requestData);
                const outputQuantity = extractOutputQuantity(requestData);
                
                // Use composite key (UUID + MessageID) for more reliable correlation
                const compositeKey = `${uuid}_${messageId}`;
                pendingCalls.set(compositeKey, {
                    timestamp, messageId, apiName, machineId, lotNo, allLotNos, environment, groupID, outputQuantity,
                    request: state.keepDetail ? requestData : null,
                    uuid: uuid  // Keep UUID for debugging
                });
                
                // Always update MessageID mapping to point to the latest Call
                pendingCalls.set(`msgid_${messageId}`, compositeKey);
            }
            else if (line.includes(',Returned,')) {
                // Extract both UUID and MessageID from Returned line
                const uuid = extractUUID(line);
                const msgMatch = line.match(/,Returned,.*?,(REQ-[^,]+),/);
                if (!msgMatch) return;
                
                const reqMessageId = msgMatch[1];
                
                // First try composite key search (most reliable)
                const compositeKey = `${uuid}_${reqMessageId}`;
                let callInfo = null;
                
                if (pendingCalls.has(compositeKey)) {
                    callInfo = pendingCalls.get(compositeKey);
                    pendingCalls.delete(compositeKey);
                    // Also delete MessageID mapping
                    if (pendingCalls.get(`msgid_${reqMessageId}`) === compositeKey) {
                        pendingCalls.delete(`msgid_${reqMessageId}`);
                    }
                } else {
                    // Fallback: search by MessageID only (UUID mismatch case)
                    const fallbackKey = pendingCalls.get(`msgid_${reqMessageId}`);
                    if (fallbackKey && pendingCalls.has(fallbackKey)) {
                        callInfo = pendingCalls.get(fallbackKey);
                        pendingCalls.delete(fallbackKey);
                        pendingCalls.delete(`msgid_${reqMessageId}`);
                    } else {
                        return;  // No matching Call found
                    }
                }
                
                const responseData = extractJSON(line);
                const responseTimestamp = extractTimestamp(line);
                
                const responseTime = calculateResponseTime(callInfo.timestamp, responseTimestamp);
                const resultCode = responseData?.ResHeader?.ResultCode || null;
                const hasError = isError(responseData);
                
                // Collect LotIDs from Response (enable search for both Request and Response LotIDs)
                const responseLotNos = extractAllLotNos(responseData);
                const combinedLotNos = [...new Set([...(callInfo.allLotNos || []), ...responseLotNos])];
                
                transactions.push({
                    timestamp: callInfo.timestamp,
                    messageId: callInfo.messageId,
                    apiName: callInfo.apiName,
                    machineId: callInfo.machineId,
                    lotNo: callInfo.lotNo,
                    allLotNos: combinedLotNos,
                    environment: callInfo.environment || null,
                    groupID: callInfo.groupID || { type: null, id: '' },
                    outputQuantity: callInfo.outputQuantity || extractOutputQuantity(responseData),
                    responseTime,
                    resultCode,
                    hasError,
                    request: callInfo.request,
                    response: state.keepDetail ? responseData : null
                });
            }
            // General [ERROR] line detection (excluding httpError)
            else if (line.includes('[ERROR]') && !line.includes('httpError') && !line.includes('exceptionError')) {
                // Extract MessageID from ERROR line for correlation
                const msgMatch = line.match(/(REQ-[A-Z]+-[A-Z]+-\d+)/);
                if (!msgMatch) return;
                
                const messageId = msgMatch[1];
                if (!pendingCalls.has(messageId)) return;
                
                const callInfo = pendingCalls.get(messageId);
                const responseData = extractJSON(line);
                const responseTimestamp = extractTimestamp(line);
                const responseTime = calculateResponseTime(callInfo.timestamp, responseTimestamp);
                
                // Collect LotIDs from Response
                const responseLotNos = responseData ? extractAllLotNos(responseData) : [];
                const combinedLotNos = [...new Set([...(callInfo.allLotNos || []), ...responseLotNos])];
                
                transactions.push({
                    timestamp: callInfo.timestamp,
                    messageId: callInfo.messageId,
                    apiName: callInfo.apiName,
                    machineId: callInfo.machineId,
                    lotNo: callInfo.lotNo,
                    allLotNos: combinedLotNos,
                    environment: callInfo.environment || null,
                    groupID: callInfo.groupID || { type: null, id: '' },
                    outputQuantity: callInfo.outputQuantity || extractOutputQuantity(responseData),
                    responseTime,
                    resultCode: null,
                    hasError: true,
                    request: callInfo.request,
                    response: state.keepDetail ? responseData : null
                });
                
                pendingCalls.delete(messageId);
            }
            // httpError line detection
            else if (line.includes('[ERROR]') && line.includes('httpError')) {
                // Extract UUID only from ERROR line
                const uuid = extractUUID(line);
                if (!uuid) return;
                
                // Search pendingCalls for keys starting with UUID
                let callInfo = null;
                let compositeKey = null;
                for (const [key, value] of pendingCalls.entries()) {
                    if (key.startsWith(uuid + '_') && !key.startsWith('msgid_')) {
                        compositeKey = key;
                        callInfo = value;
                        break;
                    }
                }
                
                if (!callInfo) return;
                
                // Delete callInfo
                pendingCalls.delete(compositeKey);
                const messageId = callInfo.messageId;
                if (pendingCalls.get(`msgid_${messageId}`) === compositeKey) {
                    pendingCalls.delete(`msgid_${messageId}`);
                }
                
                // Extract HTTP status code
                const errorMatch = line.match(/(\d+),httpError,/);
                const statusCode = errorMatch ? parseInt(errorMatch[1]) : 500;
                const responseTimestamp = extractTimestamp(line);
                const responseTime = calculateResponseTime(callInfo.timestamp, responseTimestamp);
                
                let responseData = extractJSON(line);
                if (responseData) {
                    responseData.error = true;
                    responseData.status_code = statusCode;
                } else {
                    responseData = {
                        error: true,
                        status_code: statusCode,
                        error_details: {
                            message: "HTTP Error occurred"
                        }
                    };
                }
                
                // Collect LotIDs from Response
                const responseLotNos = responseData ? extractAllLotNos(responseData) : [];
                const combinedLotNos = [...new Set([...(callInfo.allLotNos || []), ...responseLotNos])];
                
                transactions.push({
                    timestamp: callInfo.timestamp,
                    messageId: callInfo.messageId,
                    apiName: callInfo.apiName,
                    machineId: callInfo.machineId,
                    lotNo: callInfo.lotNo,
                    allLotNos: combinedLotNos,
                    environment: callInfo.environment || null,
                    groupID: callInfo.groupID || { type: null, id: '' },
                    outputQuantity: callInfo.outputQuantity || extractOutputQuantity(responseData),
                    responseTime,
                    resultCode: null,
                    hasError: true,
                    request: callInfo.request,
                    response: state.keepDetail ? responseData : null
                });
            }
            // Timeout error detection (exceptionError)
            else if (line.includes('[ERROR]') && line.includes('exceptionError')) {
                // Extract UUID only from ERROR line
                const uuid = extractUUID(line);
                if (!uuid) return;
                
                // Search pendingCalls for keys starting with UUID
                let callInfo = null;
                let compositeKey = null;
                for (const [key, value] of pendingCalls.entries()) {
                    if (key.startsWith(uuid + '_') && !key.startsWith('msgid_')) {
                        compositeKey = key;
                        callInfo = value;
                        break;
                    }
                }
                
                if (!callInfo) return;
                
                // Delete callInfo
                pendingCalls.delete(compositeKey);
                const messageId = callInfo.messageId;
                if (pendingCalls.get(`msgid_${messageId}`) === compositeKey) {
                    pendingCalls.delete(`msgid_${messageId}`);
                }
                
                const responseTimestamp = extractTimestamp(line);
                const responseTime = calculateResponseTime(callInfo.timestamp, responseTimestamp);
                
                // Determine error type
                let errorType = 'EXCEPTION';
                let errorMessage = 'Exception Error';
                
                if (line.includes('no response from server') || 
                    line.includes('timeout') || 
                    line.includes('タイムアウト')) {
                    errorType = 'TIMEOUT';
                    errorMessage = 'MES Response Timeout';
                } else if (line.includes('connection')) {
                    errorType = 'CONNECTION';
                    errorMessage = 'Connection Error';
                } else if (line.includes('parse') || line.includes('JSON')) {
                    errorType = 'PARSE';
                    errorMessage = 'Parse Error';
                }
                
                const exceptionResponse = {
                    error: true,
                    error_type: errorType,
                    error_details: {
                        code: errorType,
                        message: errorMessage
                    }
                };
                
                transactions.push({
                    timestamp: callInfo.timestamp,
                    messageId: callInfo.messageId,
                    apiName: callInfo.apiName,
                    machineId: callInfo.machineId,
                    lotNo: callInfo.lotNo,
                    allLotNos: callInfo.allLotNos || [],
                    environment: callInfo.environment || null,
                    groupID: callInfo.groupID || { type: null, id: '' },
                    outputQuantity: '',
                    responseTime,
                    resultCode: null,
                    hasError: true,
                    request: callInfo.request,
                    response: state.keepDetail ? exceptionResponse : null
                });
            }
        }

export function parseLogContentToArray(content, keepDetail = true) {
  const lines = content.split('\n')
  const transactions = []
  const pendingCalls = new Map()
  const state = { keepDetail, excluded: 0 }

  for (const line of lines) {
    processLine(line, pendingCalls, transactions, state)
  }

  return { transactions, excludedCount: state.excluded }
}
export function convertCSVContentToLog(csvText) {
  const lines = csvText.split('\n')
  const header = parseCSVLine(lines[0])
  const colIndices = {
    request_timestamp:  header.findIndex(h => h.toLowerCase() === 'request_timestamp'),
    response_timestamp: header.findIndex(h => h.toLowerCase() === 'response_timestamp'),
    request_name:       header.findIndex(h => h.toLowerCase() === 'request_name'),
    request_message_id: header.findIndex(h => h.toLowerCase() === 'request_message_id'),
    machine_id:         header.findIndex(h => h.toLowerCase() === 'machine_id'),
    request_body:       header.findIndex(h => h.toLowerCase() === 'request_body'),
    response_body:      header.findIndex(h => h.toLowerCase() === 'response_body'),
  }
  for (const [key, idx] of Object.entries(colIndices)) {
    if (idx === -1) throw new Error(`Required column not found: ${key}`)
  }
  const logLines = []
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    const row = parseCSVLine(lines[i])
    if (row.length < header.length) continue
    const uuid = generateSimpleUUID()
    const reqTs = row[colIndices.request_timestamp].replace(' ', 'T')
    const resTs = row[colIndices.response_timestamp].replace(' ', 'T')
    const msgId = row[colIndices.request_message_id]
    const reqBody = row[colIndices.request_body].replace(/""/g, '"')
    const resBody = row[colIndices.response_body].replace(/""/g, '"')
    logLines.push(`[${reqTs}] [INFO] to_mes - ${uuid}_0,Call,https://mes-csv-converted/api,${msgId},${reqBody}`)
    logLines.push(`[${resTs}] [INFO] to_mes - ${uuid}_0,Returned,https://mes-csv-converted/api,${msgId},${resBody}`)
  }
  return logLines.join('\n')
}
