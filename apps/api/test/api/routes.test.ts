import type {
  AcquisitionResponse,
  AdResponse,
  EngagementResponse,
  LevelDetailResponse,
  LevelOverviewResponse,
  MetaResponse,
  RetentionResponse,
} from '@trainaway/contract';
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

  it('appVersion có ký tự lạ => 400 invalid_param', async () => {
    const res = await app.inject(`/api/level/overview?${Q}&appVersion=${encodeURIComponent('1.0; DROP')}`);
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'bad_request', code: 'invalid_param' });
  });
});

describe('dữ liệu samples', () => {
  const app = samplesApp();

  it('acquisition: null cho ngày không có dữ liệu, có provisionalFrom (TC-26)', async () => {
    const res = await app.inject(`/api/acquisition?${Q}`);
    const body = res.json() as AcquisitionResponse;
    expect(res.statusCode).toBe(200);
    expect(body.provisionalFrom).toBe('2026-11-05');
    expect(body.sources).toEqual({ mongodb: 'ok' });
    const active = body.series.find((s) => s.id === 'active_users')!;
    expect(active.points).toHaveLength(7);
    expect(active.points[0]!.value).toBe(2);
    expect(active.points[1]!.value).toBeNull();
  });

  it('level/detail: phân trang', async () => {
    const body = (await app.inject(`/api/level/detail?${Q}&pageSize=1&page=1`)).json() as LevelDetailResponse;
    expect(body.totalRows).toBe(1);
    expect(body.levels[0]!.startUsers).toBe(2);
  });

  it('các endpoint đã bỏ trả về 404', async () => {
    for (const path of ['/api/levelplay', '/api/ua-cohort', '/api/ua-filters', '/api/jobs/daily']) {
      expect((await app.inject(path)).statusCode, path).toBe(404);
    }
  });
});

describe('lỗi nguồn', () => {
  it('TC-30: lỗi mạng chỉ ở /api/retention', async () => {
    const app = samplesApp({ MOCK_FAIL: 'retention:network' });
    expect((await app.inject(`/api/retention?${Q}`)).json()).toMatchObject({ error: 'network', source: 'mongodb' });
    expect((await app.inject(`/api/engagement?${Q}`)).statusCode).toBe(200);
  });

  it('MOCK_FAIL=mongodb:network => tất cả khối trả 503', async () => {
    const app = samplesApp({ MOCK_FAIL: 'mongodb:network' });
    for (const ep of ['acquisition', 'engagement', 'retention', 'ad', 'level/overview']) {
      const res = await app.inject(`/api/${ep}?${Q}`);
      expect(res.statusCode, ep).toBe(503);
      expect(res.json(), ep).toEqual({
        error: 'network',
        source: 'mongodb',
        sources: { mongodb: 'error:network' },
      });
    }
  });

  it('TC-31: lỗi bất ngờ chỉ trả mã "unknown", không có chi tiết kỹ thuật', async () => {
    const config = loadConfig(env);
    const sources = createSources(config, loadSamples());
    sources.dailyBase = async () => {
      throw new Error('stack trace: mongodb+srv://secret-user:secret-pass@cluster/db');
    };
    const app = buildApp({ config, sources });
    const res = await app.inject(`/api/engagement?${Q}`);
    expect(res.statusCode).toBe(503);
    expect(res.json()).toEqual({ error: 'unknown', source: 'mongodb', sources: { mongodb: 'error:unknown' } });
    expect(res.body).not.toContain('secret-pass');
  });
});

describe('dữ liệu giả sinh bằng seed', () => {
  const config = loadConfig({ DATA_SOURCE: 'mock', MOCK_TODAY: '2026-11-08' });
  const app = buildApp({ config });

  it('meta trả "hôm nay" và 2 phiên bản app', async () => {
    const body = (await app.inject('/api/meta')).json() as MetaResponse;
    expect(body).toMatchObject({ today: '2026-11-08', appVersions: ['1.0.0', '1.1.0'], dataSource: 'mock' });
  });

  it('mọi endpoint trả 200 và không có NaN/Infinity (TC-18)', async () => {
    const urls = ['acquisition', 'engagement', 'retention', 'ad', 'level/overview', 'level/detail'];
    for (const u of urls) {
      const res = await app.inject(`/api/${u}?from=2026-09-10&to=2026-11-07`);
      expect(res.statusCode, u).toBe(200);
      expect(res.body, u).not.toMatch(/NaN|Infinity/);
    }
  });

  it('cấu trúc response 5 khối đã tinh gọn, không còn trường cũ (LevelPlay/UA/uninstall/pRate/adRevenue)', async () => {
    const qs = 'from=2026-11-01&to=2026-11-07';
    const acq = (await app.inject(`/api/acquisition?${qs}`)).json() as AcquisitionResponse;
    expect(Object.keys(acq.kpi).sort()).toEqual(['active', 'newUsers']);
    expect(acq.series.map((s) => s.id)).toEqual(['active_users', 'new_users']);

    const eng = (await app.inject(`/api/engagement?${qs}`)).json() as EngagementResponse;
    expect(Object.keys(eng.kpi).sort()).toEqual(['engagementTime', 'sessionTime', 'sessionsPerUser']);
    expect(eng.series.map((s) => s.id)).toEqual(['engagement_time', 'session_time', 'sessions_per_user']);

    const ret = (await app.inject(`/api/retention?${qs}`)).json() as RetentionResponse;
    expect(Object.keys(ret.kpi).sort()).toEqual(['d1', 'd3', 'd7']);
    expect(ret.series.map((s) => s.id)).toEqual(['d1', 'd3', 'd7']);

    const ad = (await app.inject(`/api/ad?${qs}`)).json() as AdResponse;
    expect(Object.keys(ad.kpi).sort()).toEqual(['frequency', 'impPerDau', 'impressions', 'optIn']);
    expect(ad.series.map((s) => s.id)).toEqual(['impressions', 'imp_per_dau']);

    const lv = (await app.inject(`/api/level/overview?${qs}`)).json() as LevelOverviewResponse;
    expect(Object.keys(lv.levels[0]!).sort()).toEqual([
      'delta',
      'dropStartToWin',
      'level',
      'playPerUser',
      'retain',
      'startUsers',
      'winRate',
      'winUsers',
    ]);
  });
});

describe('loadConfig DATA_SOURCE', () => {
  it('chỉ bật live khi DATA_SOURCE=live (không tự bật khi có sẵn MONGODB_RAW_URI)', () => {
    expect(loadConfig({ MONGODB_RAW_URI: 'mongodb+srv://user:pass@cluster/db' }).dataSource).toBe('mock');
    expect(loadConfig({ DATA_SOURCE: 'live', MONGODB_RAW_URI: 'mongodb+srv://user:pass@cluster/db' }).dataSource).toBe(
      'live',
    );
  });
});
