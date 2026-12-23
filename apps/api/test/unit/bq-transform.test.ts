import { describe, expect, it } from 'vitest';
import {
  buildEventId,
  CORE_SYNC_EVENTS,
  transformBigQueryRow,
  transformLegacyMongoDoc,
  unpackEventParams,
  type BigQueryRawRow,
} from '../../scripts/bq-transform';

describe('bq-transform', () => {
  it('unpackEventParams giải nén đủ string, int, double và float', () => {
    const out = unpackEventParams([
      { key: 'action_name', value: { string_value: 'end' } },
      { key: 'ga_session_id', value: { int_value: '1797654321' } },
      { key: 'duration', value: { double_value: 124.5 } },
      { key: 'value', value: { float_value: 0.0125 } },
      { key: 'empty', value: {} },
    ]);
    expect(out).toEqual({
      action_name: 'end',
      ga_session_id: 1797654321,
      duration: 124.5,
      value: 0.0125,
    });
  });

  it('transformBigQueryRow map chuẩn first_open, ga_session_id, app_version và event_id idempotent', () => {
    const row: BigQueryRawRow = {
      event_date: '20261223',
      event_timestamp: '1798012800123000',
      event_name: 'level_track',
      user_pseudo_id: 'pseudo_abc_01',
      event_bundle_sequence_id: 42,
      app_info: { id: 'com.CDIT.Train_Away', version: '1.3.1' },
      event_params: [
        { key: 'ga_session_id', value: { int_value: '1798012700' } },
        { key: 'action_name', value: { string_value: 'end' } },
        { key: 'action_type', value: { string_value: 'win' } },
        { key: 'level_id', value: { string_value: '0' } },
      ],
    };

    const a = transformBigQueryRow(row, 0);
    const b = transformBigQueryRow(row, 0);
    const c = transformBigQueryRow(row, 1);

    expect(a.event_id).toBe(b.event_id);
    expect(a.event_id).not.toBe(c.event_id);
    expect(a).toMatchObject({
      event_date: '20261223',
      event_name: 'level_track',
      user_pseudo_id: 'pseudo_abc_01',
      ga_session_id: '1798012700',
      app_version: '1.3.1',
      app_id: 'com.CDIT.Train_Away',
      source: 'firebase_bq',
      event_params: {
        action_name: 'end',
        action_type: 'win',
        level_id: '0',
      },
    });
    expect(a.created_at).toEqual(new Date(1798012800123));
    expect('ga_session_id' in a.event_params).toBe(false);
  });

  it('transformBigQueryRow fallback app_version sang event_params.version khi app_info.version trống', () => {
    const doc = transformBigQueryRow({
      event_date: '20261223',
      event_timestamp: 1798012800000000,
      event_name: 'first_open',
      user_pseudo_id: 'u_new',
      app_info: { id: 'com.CDIT.Train_Away', version: '' },
      event_params: [{ key: 'version', value: { string_value: '1.3.1' } }],
    });

    expect(doc.app_version).toBe('1.3.1');
    expect(doc.ga_session_id).toBeNull();
    expect(doc.event_name).toBe('first_open');
  });

  it('transformLegacyMongoDoc chuyển audience_infor(first_open) sang first_open và giữ nguyên event_id/created_at', () => {
    const createdAt = new Date('2026-10-20T19:00:41.526Z');
    const converted = transformLegacyMongoDoc({
      _id: '6ad7ba594c0e36cac237875f',
      event_id: '26f02ce8-6b8f-4c4e-9800-3bbc5e5bfd75',
      event_name: 'audience_infor',
      created_at: createdAt,
      mongo_date: '20261020',
      parameters: {
        action_name: 'first_open',
        audience_id: 'aa673bce4634520a73533aeed7e5231a',
        session_id: 'c982d288-e950-49c9-94aa-456d46bea462',
        version: '1.8.0',
      },
    });

    expect(converted).toEqual({
      event_id: '26f02ce8-6b8f-4c4e-9800-3bbc5e5bfd75',
      event_date: '20261020',
      created_at: createdAt,
      event_name: 'first_open',
      user_pseudo_id: 'aa673bce4634520a73533aeed7e5231a',
      ga_session_id: 'c982d288-e950-49c9-94aa-456d46bea462',
      app_version: '1.8.0',
      app_id: 'legacy',
      source: 'legacy_migrated',
      event_params: {
        action_name: 'first_open',
        audience_id: 'aa673bce4634520a73533aeed7e5231a',
        session_id: 'c982d288-e950-49c9-94aa-456d46bea462',
        version: '1.8.0',
      },
    });
  });

  it('CORE_SYNC_EVENTS bao gồm đủ 4 event cốt lõi của FE và buildEventId ổn định', () => {
    expect(CORE_SYNC_EVENTS).toContain('first_open');
    expect(CORE_SYNC_EVENTS).toContain('audience_track');
    expect(CORE_SYNC_EVENTS).toContain('ad_impression');
    expect(CORE_SYNC_EVENTS).toContain('level_track');
    const id = buildEventId({
      event_date: '20261223',
      event_timestamp: 123,
      user_pseudo_id: 'u1',
      event_name: 'first_open',
    });
    expect(id).toMatch(/^bq_[0-9a-f]{32}$/);
  });
});
