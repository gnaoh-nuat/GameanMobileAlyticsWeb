// Ứng dụng Fastify: 8 endpoint GET (health, meta, acquisition, engagement, retention, ad, level/overview, level/detail).
// Hàm buildApp không mở cổng, để test bằng app.inject().

import {
  levelQuerySchema,
  parseDateRange,
  type AcquisitionResponse,
  type AdResponse,
  type BaseResponse,
  type DateRange,
  type EngagementResponse,
  type ErrorBody,
  type ErrorCode,
  type LevelDetailResponse,
  type LevelOverviewResponse,
  type MetaResponse,
  type RetentionResponse,
  type SourceName,
} from '@trainaway/contract';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import type { AppConfig } from './config';
import * as M from './metrics/blocks';
import { provisionalFrom } from './rules';
import { createSources, SourceError, type AnalyticsSource, type SourceMetadata } from './sources';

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
  sources?: AnalyticsSource;
  logger?: boolean;
}

export function buildApp({ config, sources, logger = false }: BuildOptions): FastifyInstance {
  const app = Fastify({ logger });
  const src = sources ?? createSources(config);

  const base = (meta: SourceMetadata): BaseResponse => ({
    updatedAt: meta.updatedAt,
    provisionalFrom: provisionalFrom(meta.today),
    sources: { mongodb: 'ok' },
  });

  function toCode(err: unknown, source: SourceName): { code: ErrorCode; source: SourceName } {
    if (err instanceof SourceError) return { code: err.code, source: err.source };
    app.log.error({ err, source }, 'lỗi nguồn dữ liệu');
    return { code: 'unknown', source };
  }

  /** Gọi nguồn MongoDB; lỗi thì trả HTTP 503 với mã lỗi. */
  async function query<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      const e = toCode(err, 'mongodb');
      throw new HttpError(503, { error: e.code, source: e.source, sources: { [e.source]: `error:${e.code}` } });
    }
  }

  function range(req: FastifyRequest): DateRange {
    const r = parseDateRange(req.query as Record<string, unknown>);
    if (!r.ok) throw new HttpError(400, { error: 'bad_request', code: r.code });
    return r.value;
  }

  /** MOCK_FAIL theo tên endpoint. */
  function failIfMocked(endpoint: string) {
    const code = config.mockFail.get(endpoint);
    if (code) throw new HttpError(503, { error: code, source: 'mongodb', sources: { mongodb: `error:${code}` } });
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

  app.addHook('onClose', async () => {
    await src.close?.();
  });

  app.get('/api/health', async () => ({ ok: true }));

  app.get('/api/meta', async (): Promise<MetaResponse> => {
    failIfMocked('meta');
    const meta = await query(() => src.metadata());
    return { updatedAt: meta.updatedAt, today: meta.today, appVersions: meta.appVersions, dataSource: config.dataSource };
  });

  app.get('/api/acquisition', async (req): Promise<AcquisitionResponse> => {
    const r = range(req);
    failIfMocked('acquisition');
    const [meta, daily, distinct] = await query(() =>
      Promise.all([src.metadata(), src.dailyBase(r), src.rangeDistinct(r)]),
    );
    return { ...base(meta), ...M.acquisition(r, daily, distinct) };
  });

  app.get('/api/engagement', async (req): Promise<EngagementResponse> => {
    const r = range(req);
    failIfMocked('engagement');
    const [meta, daily] = await query(() => Promise.all([src.metadata(), src.dailyBase(r)]));
    return { ...base(meta), ...M.engagement(r, daily) };
  });

  app.get('/api/retention', async (req): Promise<RetentionResponse> => {
    const r = range(req);
    failIfMocked('retention');
    const [meta, cohorts] = await query(() => Promise.all([src.metadata(), src.cohortDaily(r)]));
    return { ...base(meta), ...M.retention(r, cohorts, meta.today) };
  });

  app.get('/api/ad', async (req): Promise<AdResponse> => {
    const r = range(req);
    failIfMocked('ad');
    const [meta, daily, distinct] = await query(() =>
      Promise.all([src.metadata(), src.dailyBase(r), src.rangeDistinct(r)]),
    );
    return { ...base(meta), ...M.ad(r, daily, distinct) };
  });

  async function levelData(req: FastifyRequest) {
    const r = range(req);
    const q = levelQuerySchema.safeParse(req.query);
    if (!q.success) throw new HttpError(400, { error: 'bad_request', code: 'invalid_param' });
    failIfMocked('level');
    const [meta, stats] = await query(() => Promise.all([src.metadata(), src.levelStats(r, q.data.appVersion)]));
    return { q: q.data, meta, out: M.levels(stats) };
  }

  app.get('/api/level/overview', async (req): Promise<LevelOverviewResponse> => {
    const { meta, out } = await levelData(req);
    return { ...base(meta), ...out };
  });

  app.get('/api/level/detail', async (req): Promise<LevelDetailResponse> => {
    const { q, meta, out } = await levelData(req);
    let rows = out.levels;
    if (q.pageSize) {
      const page = q.page ?? 1;
      rows = rows.slice((page - 1) * q.pageSize, page * q.pageSize);
    }
    return { ...base(meta), hasLevelData: out.hasLevelData, totalRows: out.levels.length, levels: rows };
  });

  return app;
}
