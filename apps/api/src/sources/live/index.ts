// Adapter nguồn thật: CHƯA CÀI ở giai đoạn dữ liệu giả.
// Khi có quyền truy cập (Q-29): viết FirebaseSource bằng @google-cloud/bigquery (SQL theo 04, BR-01, BR-05),
// LevelPlaySource bằng fetch + bearer token (03), GoogleAdsSource bằng SQL trên bảng p_ads_* (BR-07, BR-08).
// Hàm phải trả đúng các kiểu trong ../types.ts để lớp chỉ số và giao diện không phải đổi.

import type { SourceName } from '@trainaway/contract';
import { SourceError, type DataSources } from '../types';

function notImplemented(source: SourceName) {
  return new Proxy(
    {},
    {
      get: () => async () => {
        throw new SourceError('config', source, `Adapter live cho ${source} chưa được cài`);
      },
    },
  ) as never;
}

export function createLiveSources(): DataSources {
  return {
    firebase: notImplemented('bigquery'),
    levelplay: notImplemented('levelplay'),
    googleads: notImplemented('googleads'),
  };
}
