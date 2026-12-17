import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readTabs, appendRow, updateCells } from '@/lib/sheets.server';
import { DEMO_SPREADSHEET_ID, readDemoQueue, writeDemoCustomer, writeDemoCall, writeDemoRenewal } from '@/lib/demo-workspace.server';
vi.mock('@/lib/sheets.server', () => ({ readTabs: vi.fn(), appendRow: vi.fn(), updateCells: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
describe('Public fictional Sheet demo', () => {
 it('reads only the approved workbook in one batch', async () => {
  vi.mocked(readTabs).mockResolvedValue({ customers: [], policies: [], callLogs: [], policyTerms: [] });
  expect(await readDemoQueue()).toEqual([]);
  expect(readTabs).toHaveBeenCalledExactlyOnceWith(['customers', 'policies', 'callLogs', 'policyTerms'], DEMO_SPREADSHEET_ID);
 });
 it('writes customer edits only to the approved demo workbook', async () => {
  vi.mocked(readTabs).mockResolvedValue({ policies: [], callLogs: [], policyTerms: [], customers: [{ id: 'CUST-001', _row: '2' }] });
  const input = { full_name: 'Demo Name', phone: '90000-00001 (Dummy)', email: '', address: '', notes: '' };
  await writeDemoCustomer(input, 'CUST-001');
  expect(updateCells).toHaveBeenCalledWith('customers', '2', input, DEMO_SPREADSHEET_ID);
 });
 it('does not revive follow-ups from calls before renewal', async () => {
  vi.mocked(readTabs).mockResolvedValue({ customers: [{ id: 'CUST-001', _row: '2' }], policies: [{ id: 'POL-001', customer_id: 'CUST-001', _row: '2' }], callLogs: [{ policy_id: 'POL-001', called_at: '2026-12-14T10:00:00Z', next_followup_date: '2026-12-15', _row: '2' }], policyTerms: [{ policy_id: 'POL-001', renewed_at: '2026-12-15T10:00:00Z', _row: '2' }] });
  expect((await readDemoQueue())[0]?.next_followup_date).toBeNull();
 });
 it('rejects calls with a mismatched customer before appending', async () => {
  vi.mocked(readTabs).mockResolvedValue({ customers: [], callLogs: [], policyTerms: [], policies: [{ id: 'POL-001', customer_id: 'CUST-001', _row: '2' }] });
  await expect(writeDemoCall({ policy_id: 'POL-001', customer_id: 'wrong', outcome: 'No Answer', response: null, next_followup_date: null, notes: '' })).rejects.toThrow('do not match');
  expect(appendRow).not.toHaveBeenCalled();
 });
 it('keeps renewal dates later than the previous term', async () => {
  vi.mocked(readTabs).mockResolvedValue({ customers: [], callLogs: [], policyTerms: [], policies: [{ id: 'POL-001', renewal_date: '2026-12-15', _row: '2' }] });
  await expect(writeDemoRenewal({ policy_id: 'POL-001', new_renewal_date: '2026-12-15', new_premium: 1000 })).rejects.toThrow('after');
  expect(appendRow).not.toHaveBeenCalled();
 });
});
