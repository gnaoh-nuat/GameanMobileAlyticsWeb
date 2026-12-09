import type { AcquisitionResponse, LevelDetailResponse, LevelPlayResponse, UaCohortResponse } from '@trainaway/contract';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { loadConfig } from '../../src/config';
import { createSources } from '../../src/sources';
import { loadSamples } from '../../src/sources/mock/dataset';

const env = { DATA_SOURCE: 'mock', MOCK_TODAY: '2026-11-08', MOCK_DATASET: 'samples' };
const samplesApp = (extra: Record<string, string> = {}) => {
  const config = loadConfig({ ...env, ...extra });
  return buildApp({ config, sources: createSources(config, loadSamples()) });
};
const Q = 'from=2026-11-01&to=2026-11-07';

describe('tham số không hợp lệ (TC-22)', () => {
  const app = samplesApp();
  it.each([
    ['from=2026-11-07&to=2026-11-01', 'range_inverted'],
    ['from=abc&to=2026-11-01', 'invalid_date'],
    ['from=2025-01-01&to=2026-02-04', 'range_too_long'],
  ])('%s => 400 %s', async (qs, code) => {
    const res = await app.inject(`/api/acquisition?${qs}`);
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'bad_request', code });
  });

  it('TC-63: campaignIds có ký tự lạ => 400, không chạy truy vấn', async () => {
    const res = await app.inject(`/api/ua-cohort?${Q}&campaignIds=${encodeURIComponent("' OR 1=1 --")}`);
    expect(res.statusCode).toBe(400);
  });
});

describe('dữ liệu samples', () => {
  const app = samplesApp();

  it('acquisition: null cho ngày không có dữ liệu, có provisionalFrom (TC-26)', async () => {
    const res = await app.inject(`/api/acquisition?${Q}`);
    const body = res.json() as AcquisitionResponse;
    expect(res.statusCode).toBe(200);
    expect(body.provisionalFrom).toBe('2026-11-05');
    expect(body.sources).toEqual({ bigquery: 'ok', levelplay: 'ok' });
    const active = body.series.find((s) => s.id === 'active_bq')!;
    expect(active.points).toHaveLength(7);
    expect(active.points[0]!.value).toBe(1);
    expect(active.points[1]!.value).toBeNull();
  });

  it('levelplay: 7 dòng, ngày 03/11 có revenue 0', async () => {
    const body = (await app.inject(`/api/levelplay?${Q}`)).json() as LevelPlayResponse;
    expect(body.rows).toHaveLength(7);
    expect(body.rows[2]!.revenue).toBe(0);
    expect(body.rows[2]!.ecpm).toBeNull();
  });

  it('ua-cohort: N = 3 => 3 dòng, CPI ngày 01/11 của campaign VN = 2,500', async () => {
    const body = (await app.inject(`/api/ua-cohort?from=2026-11-01&to=2026-11-03&days=3&campaignIds=90000000001`)).json() as UaCohortResponse;
    expect(body.rows.map((r) => r.date)).toEqual(['2026-11-01', '2026-11-02', '2026-11-03']);
    expect(body.rows[0]!.cpi).toBe(2500);
    expect(body.rows[2]!.cpi).toBeNull();
  });

  it('level/detail: phân trang', async () => {
    const body = (await app.inject(`/api/level/detail?${Q}&pageSize=1&page=1`)).json() as LevelDetailResponse;
    expect(body.totalRows).toBe(1);
    expect(body.levels[0]!.startUsers).toBe(2);
  });

  it('endpoint job không tồn tại (TC-62)', async () => {
    expect((await app.inject('/api/jobs/daily')).statusCode).toBe(404);
  });
});

describe('lỗi nguồn', () => {
  it('TC-29: LevelPlay hết quota => khối 2 lỗi, khối 1 vẫn có số BigQuery và không có đường LevelPlay', async () => {
    const app = samplesApp({ MOCK_FAIL: 'levelplay:quota' });
    const lp = await app.inject(`/api/levelplay?${Q}`);
    expect(lp.statusCode).toBe(503);
    expect(lp.json()).toMatchObject({ error: 'quota', source: 'levelplay' });
    const acq = (await app.inject(`/api/acquisition?${Q}`)).json() as AcquisitionResponse;
    expect(acq.sources.levelplay).toBe('error:quota');
    expect(acq.series.some((s) => s.id === 'active_lp')).toBe(false);
  });

  it('TC-30: lỗi mạng chỉ ở /api/retention', async () => {
    const app = samplesApp({ MOCK_FAIL: 'retention:network' });
    expect((await app.inject(`/api/retention?${Q}`)).json()).toMatchObject({ error: 'network' });
    expect((await app.inject(`/api/engagement?${Q}`)).statusCode).toBe(200);
  });

  it('TC-31: lỗi bất ngờ chỉ trả mã "unknown", không có chi tiết kỹ thuật', async () => {
    const config = loadConfig(env);
    const sources = createSources(config, loadSamples());
    sources.firebase.dailyBase = async () => {
      throw new Error('stack trace: project secret-project-123 at bigquery.ts:42');
    };
    const app = buildApp({ config, sources });
    const res = await app.inject(`/api/engagement?${Q}`);
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ error: 'unknown', source: 'bigquery', sources: { bigquery: 'error:unknown' } });
    expect(res.body).not.toContain('secret-project');
  });

  it('TC-32: Google Ads không dùng VND => lỗi cấu hình', async () => {
    const config = loadConfig(env);
    const sources = createSources(config, loadSamples());
    sources.googleads.currency = async () => 'USD';
    const app = buildApp({ config, sources });
    expect((await app.inject(`/api/ua-cohort?${Q}`)).json()).toMatchObject({ error: 'config', source: 'googleads' });
  });
});

describe('dữ liệu giả sinh bằng seed', () => {
  const config = loadConfig({ DATA_SOURCE: 'mock', MOCK_TODAY: '2026-11-08' });
  const app = buildApp({ config });

  it('meta trả "hôm nay" và 2 phiên bản app', async () => {
    const body = (await app.inject('/api/meta')).json();
    expect(body).toMatchObject({ today: '2026-11-08', appVersions: ['1.0.0', '1.1.0'], dataSource: 'mock' });
  });

  it('mọi endpoint trả 200 và không có NaN/Infinity (TC-18)', async () => {
    const urls = ['acquisition', 'levelplay', 'ua-cohort', 'engagement', 'retention', 'ad', 'level/overview', 'level/detail'];
    for (const u of urls) {
      const res = await app.inject(`/api/${u}?from=2026-09-10&to=2026-11-07`);
      expect(res.statusCode, u).toBe(200);
      expect(res.body, u).not.toMatch(/NaN|Infinity/);
    }
  });

  it('lọc quốc gia TH chỉ còn số của Thái Lan (TC-33)', async () => {
    const all = (await app.inject(`/api/ua-cohort?${Q}`)).json() as UaCohortResponse;
    const th = (await app.inject(`/api/ua-cohort?${Q}&countries=TH`)).json() as UaCohortResponse;
    const sum = (b: UaCohortResponse) => b.rows.reduce((a, r) => a + (r.spent ?? 0), 0);
    expect(sum(th)).toBeGreaterThan(0);
    expect(sum(th)).toBeLessThan(sum(all));
  });
});
