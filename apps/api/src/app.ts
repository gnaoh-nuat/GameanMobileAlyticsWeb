// Ứng dụng Fastify: 10 endpoint GET theo 06. Hàm buildApp không mở cổng, để test bằng app.inject().

import {
  levelQuerySchema,
  parseDateRange,
  uaQuerySchema,
  type AcquisitionResponse,
  type AdResponse,
  type BaseResponse,
  type DateRange,
  type EngagementResponse,
  type ErrorBody,
  type ErrorCode,
  type LevelDetailResponse,
  type LevelOverviewResponse,
  type LevelPlayResponse,
  type MetaResponse,
  type RetentionResponse,
  type SourceName,
  type Sources,
  type UaCohortResponse,
  type UaFiltersResponse,
} from '@trainaway/contract';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import type { AppConfig } from './config';
import * as M from './metrics/blocks';
import { geoTargetToIso, isoToCountryNames, isoToGeoTargets, provisionalFrom } from './rules';
import { createSources, SourceError, type DataSources } from './sources';

/** Lỗi trả về trình duyệt: chỉ mã lỗi, không có chi tiết kỹ thuật (06, TC-31). */
class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly body: ErrorBody,
  ) {
    super(body.error);
  }
}

export interface BuildOptions {
  config: AppConfig;
  sources?: DataSources;
  logger?: boolean;
}

export function buildApp({ config, sources, logger = false }: BuildOptions): FastifyInstance {
  const app = Fastify({ logger });
  const src = sources ?? createSources(config);

  /** Thời điểm "cập nhật": ở mock là 09:05 sáng hôm nay (job chạy 09:00 UTC+7, 06). */
  const updatedAt = () => `${config.today()}T09:05:00+07:00`;
  const base = (sourcesStatus: Sources): BaseResponse => ({
    updatedAt: updatedAt(),
    provisionalFrom: provisionalFrom(config.today()),
    sources: sourcesStatus,
  });

  function toCode(err: unknown, source: SourceName): { code: ErrorCode; source: SourceName } {
    if (err instanceof SourceError) return { code: err.code, source: err.source };
    app.log.error({ err, source }, 'lỗi nguồn dữ liệu');
    return { code: 'unknown', source };
  }

  /** Gọi nguồn chính của khối; lỗi thì trả HTTP 503 với mã lỗi. */
  async function primary<T>(source: SourceName, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      const e = toCode(err, source);
      throw new HttpError(503, { error: e.code, source: e.source, sources: { [e.source]: `error:${e.code}` } });
    }
  }

  /** Gọi nguồn phụ (đường đối chiếu LevelPlay); lỗi thì khối vẫn hiển thị phần còn lại (05). */
  async function secondary<T>(source: SourceName, fn: () => Promise<T>, status: Sources): Promise<T | null> {
    try {
      const v = await fn();
      status[source] = 'ok';
      return v;
    } catch (err) {
      const e = toCode(err, source);
      status[source] = `error:${e.code}`;
      return null;
    }
  }

  function range(req: FastifyRequest): DateRange {
    const r = parseDateRange(req.query as Record<string, unknown>);
    if (!r.ok) throw new HttpError(400, { error: 'bad_request', code: r.code });
    return r.value;
  }

  /** MOCK_FAIL theo tên endpoint (Q-40). */
  function failIfMocked(endpoint: string, source: SourceName) {
    const code = config.mockFail.get(endpoint);
    if (code) throw new HttpError(503, { error: code, source, sources: { [source]: `error:${code}` } });
  }

  app.setErrorHandler((err, _req, reply: FastifyReply) => {
    if (err instanceof HttpError) return reply.status(err.status).send(err.body);
    app.log.error({ err }, 'lỗi không xác định');
    return reply.status(500).send({ error: 'unknown' } satisfies ErrorBody);
  });
  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: 'not_found' }));

  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Cache-Control', 'no-store');
    return payload;
  });

  app.get('/api/health', async () => ({ ok: true }));

  app.get('/api/meta', async (): Promise<MetaResponse> => {
    failIfMocked('meta', 'bigquery');
    const appVersions = await primary('bigquery', () => src.firebase.appVersions());
    return { updatedAt: updatedAt(), today: config.today(), appVersions, dataSource: config.dataSource };
  });

  app.get('/api/acquisition', async (req): Promise<AcquisitionResponse> => {
    const r = range(req);
    failIfMocked('acquisition', 'bigquery');
    const status: Sources = {};
    const [bq, distinct] = await primary('bigquery', () => Promise.all([src.firebase.dailyBase(r), src.firebase.rangeDistinct(r)]));
    status.bigquery = 'ok';
    const lp = await secondary('levelplay', () => src.levelplay.daily(r), status);
    return { ...base(status), ...M.acquisition(r, bq, distinct, lp) };
  });

  app.get('/api/levelplay', async (req): Promise<LevelPlayResponse> => {
    const r = range(req);
    failIfMocked('levelplay', 'levelplay');
    const lp = await primary('levelplay', () => src.levelplay.daily(r));
    return { ...base({ levelplay: 'ok' }), ...M.levelplay(r, lp) };
  });

  app.get('/api/ua-filters', async (): Promise<UaFiltersResponse> => {
    failIfMocked('ua-filters', 'googleads');
    const f = await primary('googleads', () => src.googleads.filters());
    const countries = [...new Set(f.countryCriterionIds.map(geoTargetToIso).filter((x): x is string => !!x))].sort();
    return { campaigns: f.campaigns, countries };
  });

  app.get('/api/ua-cohort', async (req): Promise<UaCohortResponse> => {
    const r = range(req);
    const q = uaQuerySchema.safeParse(req.query);
    if (!q.success) throw new HttpError(400, { error: 'bad_request', code: 'invalid_param' });
    failIfMocked('ua-cohort', 'googleads');
    const dates = M.uaDates(r.to, q.data.days);

    const { campaigns, currency } = await primary('googleads', async () => ({
      campaigns: (await src.googleads.filters()).campaigns,
      currency: await src.googleads.currency(),
    }));
    // BR-07: tài khoản Google Ads phải dùng VND, không tự quy đổi.
    if (currency !== 'VND') {
      app.log.error({ currency }, 'customer_currency_code khác VND');
      throw new HttpError(503, { error: 'config', source: 'googleads', sources: { googleads: 'error:config' } });
    }
    const campaignIds = q.data.campaignIds.length ? q.data.campaignIds : null;
    const countries = q.data.countries.length ? q.data.countries : null;
    const ads = await primary('googleads', () =>
      src.googleads.daily(dates, {
        campaignIds,
        countryCriterionIds: countries ? countries.flatMap(isoToGeoTargets) : null,
      }),
    );
    // BR-09: ghép campaign Google Ads với traffic_source.name của Firebase.
    const campaignNames = campaignIds ? campaigns.filter((c) => campaignIds.includes(c.id)).map((c) => c.name) : null;
    const cohorts = await primary('bigquery', () =>
      src.firebase.cohortDaily(dates, {
        campaignNames,
        countryNames: countries ? countries.flatMap(isoToCountryNames) : null,
      }),
    );
    return {
      ...base({ googleads: 'ok', bigquery: 'ok' }),
      currency: 'VND',
      rows: M.uaCohort(dates, ads, cohorts, config.today(), config.usdVndRate),
    };
  });

  app.get('/api/engagement', async (req): Promise<EngagementResponse> => {
    const r = range(req);
    failIfMocked('engagement', 'bigquery');
    const bq = await primary('bigquery', () => src.firebase.dailyBase(r));
    return { ...base({ bigquery: 'ok' }), ...M.engagement(r, bq) };
  });

  app.get('/api/retention', async (req): Promise<RetentionResponse> => {
    const r = range(req);
    failIfMocked('retention', 'bigquery');
    const cohorts = await primary('bigquery', () => src.firebase.cohortDaily(r, { campaignNames: null, countryNames: null }));
    return { ...base({ bigquery: 'ok' }), ...M.retention(r, cohorts, config.today()) };
  });

  app.get('/api/ad', async (req): Promise<AdResponse> => {
    const r = range(req);
    failIfMocked('ad', 'bigquery');
    const status: Sources = {};
    const [bq, distinct] = await primary('bigquery', () => Promise.all([src.firebase.dailyBase(r), src.firebase.rangeDistinct(r)]));
    status.bigquery = 'ok';
    const lp = await secondary('levelplay', () => src.levelplay.daily(r), status);
    return { ...base(status), ...M.ad(r, bq, distinct, lp) };
  });

  async function levelData(req: FastifyRequest) {
    const r = range(req);
    const q = levelQuerySchema.safeParse(req.query);
    if (!q.success) throw new HttpError(400, { error: 'bad_request', code: 'invalid_param' });
    failIfMocked('level', 'bigquery');
    const stats = await primary('bigquery', () => src.firebase.levelStats(r, q.data.appVersion));
    return { q: q.data, out: M.levels(stats) };
  }

  app.get('/api/level/overview', async (req): Promise<LevelOverviewResponse> => {
    const { out } = await levelData(req);
    return { ...base({ bigquery: 'ok' }), ...out };
  });

  app.get('/api/level/detail', async (req): Promise<LevelDetailResponse> => {
    const { q, out } = await levelData(req);
    let rows = out.levels;
    if (q.pageSize) {
      const page = q.page ?? 1;
      rows = rows.slice((page - 1) * q.pageSize, page * q.pageSize);
    }
    return { ...base({ bigquery: 'ok' }), hasLevelData: out.hasLevelData, totalRows: out.levels.length, levels: rows };
  });

  return app;
}
