import { afterEach, expect, it, vi } from 'vitest';
import { readTabs } from '@/lib/sheets.server';
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it('reads customer IDs when their known-position header is blank', async () => {
 vi.stubEnv('LOVABLE_API_KEY', 'test'); vi.stubEnv('GOOGLE_SHEETS_API_KEY', 'test');
 vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ valueRanges: [{ values: [['', 'full_name', 'phone'], ['CUST-001', 'Aarav Sharma', '90000-00001 (Dummy)']] }] }) }));
 const rows = await readTabs(['customers'], 'fictional-test-sheet');
 expect(rows.customers).toEqual([{ _row: '2', id: 'CUST-001', full_name: 'Aarav Sharma', phone: '90000-00001 (Dummy)' }]);
});
