// E2E theo docs/07-test-plan.md, chạy trên api mock (dữ liệu giả cố định, hôm nay = 08/11/2026).
import { expect, test, type Locator, type Page } from '@playwright/test';

const block = (page: Page, id: string) => page.locator(`#${id}`);
const levelTable = (page: Page) => page.getByRole('table', { name: 'Detail Metrics by Level' });

async function choose(page: Page, trigger: Locator, option: string) {
  await trigger.click();
  await page.getByRole('listbox').getByRole('option', { name: option, exact: true }).click();
}

async function openReady(page: Page, url = '/') {
  await page.goto(url);
  await expect(levelTable(page).locator('tbody tr').first()).toBeVisible();
  await expect(block(page, 'ua-cohort').locator('.skeleton')).toHaveCount(0);
}

const num = (s: string) => Number(s.replace(/[^\d.-]/g, ''));

test('TC-19, TC-26: khoảng ngày mặc định và mốc tạm tính', async ({ page, request }) => {
  await openReady(page);
  await expect(page).toHaveURL(/from=2026-11-01&to=2026-11-07/);
  await expect(page.getByRole('combobox').first()).toHaveText('7 ngày qua');
  await expect(page.getByText('Cập nhật: 08/11/2026 09:05')).toBeVisible();
  const res = await request.get('/api/acquisition?from=2026-11-01&to=2026-11-07');
  expect((await res.json()).provisionalFrom).toBe('2026-11-05');
});

test('TC-18: không ô nào hiển thị NaN, Infinity, null, undefined hay ô trống', async ({ page }) => {
  await openReady(page);
  const text = await page.locator('main').innerText();
  expect(text).not.toMatch(/\bNaN\b|Infinity|\bnull\b|undefined/);
  const empty = await page.locator('table.data td').evaluateAll((tds) => tds.filter((td) => !td.textContent?.trim()).length);
  expect(empty).toBe(0);
});

test('TC-37: khối Acquisition căn thẳng hàng 3 biểu đồ và chú giải', async ({ page }) => {
  await openReady(page);
  const acq = block(page, 'acquisition');
  await expect(acq.locator('.chart-legend').nth(0)).toContainText('Active Users (BigQuery)');
  await expect(acq.locator('.chart-legend').nth(0)).toContainText('Active Users (LevelPlay Unity)');
  await expect(acq.locator('.chart-legend').nth(1)).toContainText('New Users (BigQuery)');
  await expect(acq.locator('.chart-legend').nth(2)).toContainText('Uninstall Users (BigQuery)');
  await expect(acq.getByText('Daily actives')).toBeVisible();
  await expect(acq.getByText('Total uninstalls')).toBeVisible();
  await expect(acq.getByRole('button', { name: 'Xem bảng' })).toHaveCount(0);
  const geom = await acq.evaluate((el) => {
    const wraps = [...el.querySelectorAll('.chart-wrap')].map((w) => w.getBoundingClientRect());
    return {
      chartTops: wraps.map((r) => r.top),
      chartBottoms: wraps.map((r) => r.bottom),
      chartHeights: wraps.map((r) => r.height),
    };
  });
  expect(geom.chartTops).toHaveLength(3);
  expect(Math.max(...geom.chartTops) - Math.min(...geom.chartTops)).toBeLessThanOrEqual(1);
  expect(Math.max(...geom.chartBottoms) - Math.min(...geom.chartBottoms)).toBeLessThanOrEqual(1);
  expect(Math.max(...geom.chartHeights) - Math.min(...geom.chartHeights)).toBeLessThanOrEqual(1);
});

test('TC-20: đổi sang 14 ngày qua thì URL và các khối cập nhật', async ({ page }) => {
  await openReady(page);
  await choose(page, page.getByRole('combobox').first(), '14 ngày qua');
  await expect(page).toHaveURL(/from=2026-10-25&to=2026-11-07/);
  await expect(block(page, 'levelplay').getByText('14 / 14 dòng')).toBeVisible();
  await expect(block(page, 'ua-cohort').locator('tbody tr')).toHaveCount(7);
});

test('TC-20b: DatePicker tùy biến chọn khoảng ngày và điều hướng bàn phím', async ({ page }) => {
  await openReady(page);
  const fromBtn = page.getByRole('button', { name: 'Từ ngày' });
  const toBtn = page.getByRole('button', { name: 'Đến ngày' });
  await expect(fromBtn).toBeDisabled();
  await expect(toBtn).toBeDisabled();
  await expect(fromBtn).toHaveText('01/11/2026');

  await choose(page, page.getByRole('combobox').first(), 'Tùy chọn');
  await expect(fromBtn).toBeEnabled();
  await expect(toBtn).toBeEnabled();

  await fromBtn.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Tháng 11, 2026')).toBeVisible();
  // Ngày sau max (07/11) phải bị khóa.
  await expect(dialog.getByRole('button', { name: '08/11/2026' })).toBeDisabled();
  // Di chuyển bằng phím mũi tên sang phải từ 01/11 -> 02/11 rồi nhấn Enter để chọn.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(fromBtn).toHaveText('02/11/2026');

  // Mở lại lịch bằng bàn phím và đóng bằng Escape.
  await fromBtn.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(page).toHaveURL(/from=2026-11-02&to=2026-11-07/);
  await expect(block(page, 'levelplay').getByText('6 / 6 dòng')).toBeVisible();
});

test('TC-21: khoảng ngày chưa có dữ liệu', async ({ page }) => {
  await page.goto('/?from=2026-11-10&to=2026-11-12');
  const acq = block(page, 'acquisition');
  await expect(acq.locator('.kpi-value').first()).toHaveText('—');
  await expect(acq.getByText('Không có dữ liệu trong khoảng ngày này').first()).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('TC-25, TC-38, TC-39: bảng LevelPlay', async ({ page }) => {
  await openReady(page);
  const lp = block(page, 'levelplay');
  await expect(lp.getByText('Ngày theo UTC')).toBeVisible();
  await expect(lp.getByText('7 / 7 dòng')).toBeVisible();
  const headers = await lp.locator('table.data thead th').allInnerTexts();
  expect(headers.map((h) => h.replace(/\s+/g, ' ').trim())).toEqual([
    'Ngày',
    'Revenue',
    'Impressions',
    'eCPM',
    'Clicks',
    'CTR',
    'Sessions',
    'Engaged Sessions',
    'Imp / Session',
    'Imp / Engaged Session',
    'Revenue / Active User',
    'Sessions / Active User',
    'Imp / Active User',
    'Active Users',
  ].map((h, i) => (i === 0 ? `${h} ▲` : h)));
  const revenue = lp.locator('tbody tr:not(.total) td:nth-child(2)');
  const cells = await revenue.evaluateAll((tds) => tds.map((td) => ({ text: td.textContent ?? '', cls: td.className })));
  const vals = cells.map((c) => num(c.text));
  expect(cells[vals.indexOf(Math.max(...vals))]!.cls).toContain('heat-4');
  expect(cells[vals.indexOf(Math.min(...vals))]!.cls).toContain('heat-1');
});

test('TC-40: tìm và sắp xếp bảng LevelPlay', async ({ page }) => {
  await openReady(page);
  const lp = block(page, 'levelplay');
  await lp.getByRole('searchbox').fill('02/11');
  await expect(lp.getByText('1 / 7 dòng')).toBeVisible();
  await expect(lp.locator('tbody tr:not(.total) td').first()).toHaveText('02/11/2026');
  await lp.getByRole('searchbox').fill('');
  await choose(page, lp.getByLabel('Sắp xếp theo'), 'Revenue');
  await lp.getByRole('button', { name: 'Giảm dần' }).click();
  const values = (await lp.locator('tbody tr:not(.total) td:nth-child(2)').allInnerTexts()).map(num);
  expect(values).toEqual([...values].sort((a, b) => b - a));
});

test('TC-23, TC-41: bộ lọc UA và số ngày N', async ({ page }) => {
  await openReady(page);
  const ua = block(page, 'ua-cohort');
  const rows = ua.locator('tbody tr');
  await expect(rows).toHaveCount(7);
  await expect(rows.first().locator('td').first()).toHaveText('01/11/2026');
  await expect(rows.last().locator('td').first()).toHaveText('07/11/2026');

  await choose(page, ua.getByLabel('Chiến dịch'), 'FAKE_TrainAway_VN_UAC (90000000001)');
  await ua.getByLabel('Số ngày').fill('3');
  const req = page.waitForRequest((r) => r.url().includes('/api/ua-cohort') && r.url().includes('campaignIds=90000000001'));
  await ua.getByRole('button', { name: 'Lấy dữ liệu' }).click();
  expect(new URL((await req).url()).searchParams.get('days')).toBe('3');
  await expect(rows).toHaveCount(3);
  await expect(rows.first().locator('td').first()).toHaveText('05/11/2026');
});

test('TC-43: bộ lọc UA không có kết quả', async ({ page }) => {
  // Dữ liệu giả có chi phí ở mọi tổ hợp campaign × quốc gia, nên giả lập phản hồi toàn số 0 cho bộ lọc.
  await page.route('**/api/ua-cohort?*campaignIds=*', async (r) => {
    const res = await r.fetch();
    const body = await res.json();
    body.rows = body.rows.map((x: object) => ({ ...x, spent: 0, installs: 0 }));
    await r.fulfill({ response: res, json: body });
  });
  await openReady(page);
  const ua = block(page, 'ua-cohort');
  await choose(page, ua.getByLabel('Chiến dịch'), 'FAKE_TrainAway_TH_UAC (90000000002)');
  await choose(page, ua.getByLabel('Quốc gia'), 'VN');
  await ua.getByRole('button', { name: 'Lấy dữ liệu' }).click();
  await expect(ua.getByText('Không có dữ liệu cho bộ lọc này')).toBeVisible();
  await ua.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(ua.locator('tbody tr')).toHaveCount(7);
});

test('TC-52: xuất CSV bảng UA', async ({ page }) => {
  await openReady(page);
  const ua = block(page, 'ua-cohort');
  const [download] = await Promise.all([page.waitForEvent('download'), ua.getByRole('button', { name: 'Xuất CSV' }).click()]);
  expect(download.suggestedFilename()).toBe('ua-cohort_01-11-2026_07-11-2026.csv');
  const buf = await (await download.createReadStream()).toArray();
  const text = Buffer.concat(buf).toString('utf8');
  expect(text.charCodeAt(0)).toBe(0xfeff);
  const lines = text.trim().split('\r\n');
  expect(lines).toHaveLength(8);
  expect(lines[0]).toContain('Spent (VND)');
  expect(lines[0]).toContain('ROAS_D0 (%),Retention_D0 (%)');
  // Số thô: mỗi ô (trừ cột ngày) rỗng hoặc là số, không có "đ", "%", "—" hay dấu phân cách hàng nghìn.
  for (const cell of lines[1]!.split(',').slice(1)) expect(cell).toMatch(/^(-?\d+(\.\d+)?)?$/);
});

test('TC-29: LevelPlay hết quota', async ({ page }) => {
  await page.route('**/api/levelplay?*', (r) => r.fulfill({ status: 503, json: { error: 'quota', source: 'levelplay' } }));
  await page.route('**/api/acquisition?*', async (r) => {
    const res = await r.fetch();
    const body = await res.json();
    body.series = body.series.filter((s: { id: string }) => s.id !== 'active_lp');
    body.sources.levelplay = 'error:quota';
    await r.fulfill({ response: res, json: body });
  });
  await page.goto('/');
  const lp = block(page, 'levelplay');
  await expect(lp.getByRole('alert')).toContainText('Không tải được dữ liệu từ LevelPlay. Hết hạn mức gọi API');
  await expect(block(page, 'acquisition').getByText('LevelPlay: không tải được')).toBeVisible();
  await expect(block(page, 'acquisition').getByRole('alert')).toHaveCount(0);
  await page.unroute('**/api/levelplay?*');
  await lp.getByRole('button', { name: 'Thử lại' }).click();
  await expect(lp.getByText('7 / 7 dòng')).toBeVisible();
});

test('TC-30: Retention mất kết nối rồi thử lại', async ({ page }) => {
  await page.route('**/api/retention?*', (r) => r.abort('internetdisconnected'));
  await page.goto('/');
  const ret = block(page, 'retention');
  await expect(ret.getByRole('alert')).toContainText('Mất kết nối');
  await expect(page.getByRole('alert')).toHaveCount(1);
  await page.unroute('**/api/retention?*');
  await ret.getByRole('button', { name: 'Thử lại' }).click();
  await expect(ret.locator('.kpi-value').first()).toHaveText(/^\d+\.\d{2}%$/);
});

test('TC-44, TC-45, TC-46, TC-47: định dạng KPI', async ({ page }) => {
  await openReady(page);
  for (const v of await block(page, 'engagement').locator('.kpi-value').allInnerTexts())
    expect(v).toMatch(/^\d{2}:\d{2}:\d{2}$|^\d+\.\d{2}$/);
  await expect(block(page, 'retention').locator('.kpi-value').first()).toHaveText(/^\d+\.\d{2}%$/);
  await expect(block(page, 'retention').locator('.kpi-value').nth(2)).toHaveText('—');
  await expect(block(page, 'ad').locator('.kpi-value')).toHaveCount(4);
  await expect(block(page, 'level').locator('.kpi-value').nth(2)).toHaveText(/^[\d,]+ \(\d+\.\d{2}%\)$/);
});

test('TC-48, TC-49: phiên bản app và thiếu dữ liệu level', async ({ page }) => {
  await openReady(page);
  const level = block(page, 'level');
  await level.getByLabel('Phiên bản').click();
  const versions = (await page.getByRole('listbox').getByRole('option').allInnerTexts()).map((v) => v.trim());
  expect(versions.length).toBeGreaterThan(2);
  const req = page.waitForRequest((r) => r.url().includes('/api/level/overview') && r.url().includes(`appVersion=${versions[2]}`));
  await page.getByRole('listbox').getByRole('option', { name: versions[2]!, exact: true }).click();
  await req;
  await expect(levelTable(page).locator('tbody tr').first()).toBeVisible();

  await page.route('**/api/level/overview?*', async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, json: { ...(await res.json()), hasLevelData: false, levels: [] } });
  });
  await page.goto('/');
  await expect(level.getByText('Chưa có dữ liệu level từ game')).toBeVisible();
  await expect(level.getByRole('alert')).toHaveCount(0);
});

test('TC-50, TC-51: bảng Detail phân trang, ẩn cột, sắp xếp, heat map', async ({ page }) => {
  await openReady(page, '/?from=2026-09-10&to=2026-11-07');
  const level = block(page, 'level');
  const table = levelTable(page);
  await choose(page, level.getByLabel('Hiển thị'), '10');
  await expect(table.locator('tbody tr')).toHaveCount(10);
  const pageText = await level.getByText(/^Page \d+ \/ \d+$/).innerText();
  const total = Number(pageText.split('/')[1]);
  expect(total).toBeGreaterThan(2);
  for (let i = 1; i < total; i++) await level.getByRole('button', { name: 'Next' }).click();
  await expect(level.getByText(`Page ${total} / ${total}`)).toBeVisible();
  await expect(level.getByRole('button', { name: 'Next' })).toBeDisabled();

  await level.getByRole('button', { name: 'Tuỳ chọn cột' }).click();
  await level.getByLabel('P-rate').uncheck();
  await page.keyboard.press('Escape');
  await expect(table.getByRole('columnheader', { name: 'P-rate' })).toHaveCount(0);

  await table.getByRole('button', { name: /^Level/ }).click();
  await choose(page, level.getByLabel('Hiển thị'), '100');
  const levels = (await table.locator('tbody tr td:first-child').allInnerTexts()).map(Number);
  expect(levels).toEqual([...levels].sort((a, b) => b - a));

  // Heat map chỉ ở 6 cột theo F-12: Users Start Level có, Retain Level không.
  const heads = (await table.locator('thead th').allInnerTexts()).map((h) => h.trim());
  const col = (name: string) => heads.findIndex((h) => h.startsWith(name)) + 1;
  await expect(table.locator(`tbody td:nth-child(${col('Users Start Level')})[class*=heat-]`).first()).toBeVisible();
  await expect(table.locator(`tbody td:nth-child(${col('Retain Level')})[class*=heat-]`)).toHaveCount(0);
});

test('TC-53: tooltip (i) mở khi focus, đóng bằng Esc', async ({ page }) => {
  await openReady(page);
  const btn = block(page, 'retention').locator('.kpi-label').first().getByRole('button', { name: 'Giải thích chỉ số' });
  await btn.focus();
  await expect(page.getByRole('tooltip')).toHaveText(
    'Tỷ lệ user mới của một ngày cài quay lại chơi đúng vào ngày thứ n sau đó',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('TC-55: giao diện tối theo hệ điều hành, nhớ lựa chọn', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await bg()).toBe('rgb(11, 11, 11)');
  await page.getByRole('button', { name: 'Chuyển sang giao diện sáng' }).click();
  expect(await bg()).toBe('rgb(249, 249, 249)');
  await page.reload();
  expect(await bg()).toBe('rgb(249, 249, 249)');
});

test('TC-56: menu điều hướng', async ({ page }) => {
  await openReady(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Retention' }).click();
  await expect(page).toHaveURL(/#retention$/);
  await block(page, 'ad').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Ad', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('TC-58: responsive đa màn hình từ mobile (390px) tới màn rộng (1920px)', async ({ page }) => {
  await openReady(page);

  for (const vp of [
    { width: 1920, height: 1080 },
    { width: 1280, height: 800 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(vp);
    // Chờ ResizeObserver / layout ổn định sau khi đổi viewport.
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBeLessThanOrEqual(0);
  }

  // 1920px: vùng nội dung giãn hết phần còn lại cạnh sidebar 220px, không dư khoảng trống bên phải.
  await page.setViewportSize({ width: 1920, height: 1080 });
  const wide = await page.evaluate(() => {
    const nav = document.querySelector('.sidenav')!.getBoundingClientRect();
    const content = document.querySelector('.content')!.getBoundingClientRect();
    const cards = [...document.querySelectorAll('#acquisition .cols-3 > .card')].map((c) => c.getBoundingClientRect());
    return { navWidth: nav.width, contentLeft: content.left, contentRight: content.right, cardTops: cards.map((c) => c.top) };
  });
  expect(wide.navWidth).toBe(220);
  expect(wide.contentRight).toBeGreaterThanOrEqual(1900);
  expect(Math.max(...wide.cardTops) - Math.min(...wide.cardTops)).toBeLessThanOrEqual(2);

  // 1024px: sidebar thu gọn còn 56px, vẫn nằm cạnh nội dung.
  await page.setViewportSize({ width: 1024, height: 768 });
  const compact = await page.evaluate(() => {
    const nav = document.querySelector('.sidenav')!.getBoundingClientRect();
    const content = document.querySelector('.content')!.getBoundingClientRect();
    return { navWidth: nav.width, contentLeft: content.left };
  });
  expect(compact.navWidth).toBe(56);
  expect(compact.contentLeft).toBeGreaterThanOrEqual(55);

  // 768px (tablet): menu nằm ngang trên cùng, lưới 4 cột và 3 cột co về 2 cột.
  await page.setViewportSize({ width: 768, height: 1024 });
  const tablet = await page.evaluate(() => {
    const nav = document.querySelector('.sidenav')!.getBoundingClientRect();
    const content = document.querySelector('.content')!.getBoundingClientRect();
    const adCards = [...document.querySelectorAll('#ad .cols-4 > .card')].map((c) => c.getBoundingClientRect());
    return {
      navBottom: nav.bottom,
      contentTop: content.top,
      row1Top: adCards[0]!.top,
      row1SecondTop: adCards[1]!.top,
      row2Top: adCards[2]!.top,
    };
  });
  expect(tablet.navBottom).toBeLessThanOrEqual(tablet.contentTop + 1);
  expect(Math.abs(tablet.row1Top - tablet.row1SecondTop)).toBeLessThanOrEqual(2);
  expect(tablet.row2Top).toBeGreaterThan(tablet.row1Top + 10);

  // 390px (mobile): lưới co về 1 cột, bảng cuộn ngang nội bộ, menu ngang vẫn điều hướng được.
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#acquisition .cols-3 > .card')].map((c) => c.getBoundingClientRect());
    const lpScroll = document.querySelector('#levelplay .table-scroll')!;
    return {
      c0Bottom: cards[0]!.bottom,
      c1Top: cards[1]!.top,
      c1Bottom: cards[1]!.bottom,
      c2Top: cards[2]!.top,
      lpOverflow: lpScroll.scrollWidth > lpScroll.clientWidth,
      lpWidth: lpScroll.getBoundingClientRect().width,
    };
  });
  expect(mobile.c1Top).toBeGreaterThan(mobile.c0Bottom);
  expect(mobile.c2Top).toBeGreaterThan(mobile.c1Bottom);
  expect(mobile.lpOverflow).toBe(true);
  expect(mobile.lpWidth).toBeLessThanOrEqual(390);

  await page.getByRole('navigation').getByRole('link', { name: 'Retention' }).click();
  await expect(page).toHaveURL(/#retention$/);
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Retention', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  );
});
