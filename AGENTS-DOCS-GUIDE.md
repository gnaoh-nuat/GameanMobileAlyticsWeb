# Hướng dẫn AI Agents soạn tài liệu dự án Dashboard

Tài liệu này hướng dẫn AI Agent soạn bộ tài liệu cho một dự án **web dashboard phân tích game** (ví dụ: Active Users, New Users, Uninstall, Revenue, Impressions, eCPM từ BigQuery và LevelPlay).

Đọc toàn bộ phần 1–3 trước khi bắt đầu. Sau đó làm lần lượt theo từng giai đoạn ở phần 4.

---

## 1. Nguyên tắc bắt buộc

1. **Không bịa dữ liệu.** Tên bảng, tên cột, endpoint API, công thức: chỉ ghi khi có nguồn (file người dùng đưa, tài liệu chính thức, kết quả truy vấn thật). Chưa biết thì ghi `TODO: cần xác nhận` và liệt kê vào mục "Câu hỏi mở".
2. **Hỏi trước khi làm khi thiếu đầu vào quan trọng.** Mỗi tài liệu có mục "Đầu vào cần có". Thiếu mục bắt buộc thì dừng và hỏi người dùng, không tự đoán.
3. **Một thông tin chỉ định nghĩa ở một nơi.** Công thức chỉ ghi trong `metrics.md`, các tài liệu khác chỉ trỏ tới. Tránh hai nơi ghi hai kiểu khác nhau.
4. **Không ghi bí mật vào tài liệu.** Tuyệt đối không đưa API key, secret, token, service account JSON, mật khẩu vào file. Chỉ ghi **tên biến môi trường** (ví dụ `LEVELPLAY_API_KEY`) và nơi lưu.
5. **Ngắn, cụ thể, kiểm tra được.** Mỗi yêu cầu phải có tiêu chí để biết đã đạt hay chưa. Tránh câu mơ hồ như "giao diện đẹp", "tải nhanh".
6. **Dự án nhỏ thì gộp file.** Xem phần 3 để biết khi nào được gộp.
7. **Ghi rõ trạng thái.** Mỗi file bắt đầu bằng khối thông tin (front matter) theo mẫu ở phần 2.

---

## 2. Quy ước chung

### Cấu trúc thư mục

```
docs/
├── 01-scope-prd.md          # Scope + PRD + User Stories
├── 02-metrics.md            # Metrics Definition (KPI Dictionary)
├── 03-data-sources.md       # Data Source + API Documentation + Credentials (chỉ tên biến)
├── 04-data-dictionary.md    # Data Schema + Business Rules
├── 05-design.md             # Wireframe + Mockup + Design System
├── 06-architecture.md       # Tech Stack + Data Flow + Security
├── 07-test-plan.md          # Test Plan + Test Cases + QA Checklist
├── 08-deployment.md         # Deployment Guide
├── 09-user-guide.md         # User Guide
├── 10-handover.md           # Handover Document
└── open-questions.md        # Câu hỏi mở, cập nhật liên tục
samples/                     # Sample Data (CSV/JSON)
README.md                    # Mô tả dự án và cách chạy
```

### Khối thông tin đầu mỗi file

```markdown
---
title: <tên tài liệu>
status: draft | review | approved
owner: <người chịu trách nhiệm>
updated: YYYY-MM-DD
depends_on: [<file khác>]
---
```

### Quy ước viết
- Ngôn ngữ: tiếng Việt, giữ nguyên thuật ngữ tiếng Anh (Active Users, eCPM, ...).
- Định dạng số trong tài liệu: ví dụ `1,114`; tiền `$0.0000`; ngày `DD/MM/YYYY`. Nếu người dùng chọn khác thì theo người dùng và ghi vào `05-design.md`.
- Mỗi tài liệu kết thúc bằng mục **Câu hỏi mở** (có thể trống) và **Tiêu chí hoàn thành**.
- Khi phát hiện mâu thuẫn giữa hai tài liệu, không tự sửa im lặng. Ghi vào `open-questions.md` và báo người dùng.

---

## 3. Khi nào được gộp, khi nào phải tách

| Tình huống | Cách làm |
|---|---|
| Dự án 1 người, 1 game, dữ liệu mẫu | Gộp `01` + `02`, gộp `03` + `04`, bỏ `08`, `10` |
| Nhiều game, nhiều nguồn dữ liệu | Giữ tách như cấu trúc ở phần 2 |
| Có nhiều người cùng làm, hoặc bàn giao cho người khác | Bắt buộc có `10-handover.md` |

Dù gộp hay tách, **không được bỏ** nội dung của `02-metrics.md` và `04-data-dictionary.md`. Hai phần này quyết định số liệu đúng hay sai.

---

## 4. Quy trình theo giai đoạn

Chỉ sang giai đoạn sau khi giai đoạn trước đạt "Tiêu chí hoàn thành" hoặc người dùng đồng ý đi tiếp.

### Giai đoạn 1: Xác định

#### 1.1 Scope + PRD (`01-scope-prd.md`)

**Đầu vào bắt buộc:** mục tiêu của dashboard; ai sẽ dùng; ảnh mockup hoặc mô tả tham khảo.
**Đầu vào nên có:** tiêu chí thành công; thời hạn; ràng buộc (ngân sách, công nghệ).

**Cách làm:**
1. Hỏi người dùng 4 câu: Dashboard giải quyết vấn đề gì? Ai xem, bao lâu xem một lần? Bản đầu cần gì tối thiểu? Cái gì chắc chắn chưa làm?
2. Nếu có ảnh mockup, liệt kê từng khối giao diện nhìn thấy (thẻ KPI, biểu đồ đường, bảng, bộ lọc) thành danh sách chức năng.
3. Viết User Stories dạng: *Là <vai trò>, tôi muốn <việc>, để <lợi ích>*.
4. Tách rõ **Trong phạm vi** và **Ngoài phạm vi**.

**Mẫu:**

```markdown
## Mục tiêu
## Người dùng
## Trong phạm vi (bản đầu)
## Ngoài phạm vi (để sau)
## Chức năng
| ID | Chức năng | Ưu tiên (Must/Should/Could) | Tiêu chí chấp nhận |
## User Stories
## Ràng buộc và giả định
## Câu hỏi mở
```

**Hoàn thành khi:** mỗi chức năng Must có tiêu chí chấp nhận kiểm tra được; phạm vi "ngoài" không rỗng.

#### 1.2 Metrics Definition (`02-metrics.md`)

**Đầu vào bắt buộc:** danh sách chỉ số muốn hiển thị.
**Đầu vào nên có:** định nghĩa sẵn từ team (ví dụ "Active User = người có ít nhất 1 session trong ngày").

**Cách làm:**
1. Với mỗi chỉ số, trả lời đủ các cột trong bảng mẫu. Cột không biết thì ghi `TODO`.
2. Nếu cùng một chỉ số có ở nhiều nguồn (ví dụ Active Users từ BigQuery và LevelPlay), tạo hai dòng riêng và thêm cột **Nguồn chuẩn** để chọn số nào là số chính. Không gộp hai nguồn thành một.
3. Với chỉ số tính ra (Revenue / Active User, Impressions / Session), ghi công thức và **xử lý khi mẫu số = 0** (hiển thị "—", không hiển thị 0 hay lỗi).

**Mẫu:**

```markdown
| Chỉ số | Định nghĩa | Công thức | Đơn vị | Nguồn | Độ chi tiết thời gian | Khi không có dữ liệu | Định dạng hiển thị |
|---|---|---|---|---|---|---|---|
| Active Users | ... | COUNT(DISTINCT user_pseudo_id) ... | người | BigQuery | ngày | — | 1,114 |
```

**Hoàn thành khi:** mọi chỉ số xuất hiện trong mockup đều có một dòng; không có ô trống không giải thích.

---

### Giai đoạn 2: Tìm hiểu dữ liệu

#### 2.1 Data Sources + API (`03-data-sources.md`)

**Đầu vào bắt buộc:** tên nguồn dữ liệu và quyền truy cập (hoặc xác nhận chưa có).

**Cách làm:**
1. Với mỗi nguồn, ghi: tên, loại (SQL / REST API / file), cách xác thực, giới hạn gọi, độ trễ dữ liệu (dữ liệu hôm qua có đủ chưa?), múi giờ.
2. Với REST API: đọc tài liệu chính thức và ghi endpoint, tham số, ví dụ phản hồi. Luôn ghi **link tài liệu gốc** và ngày đọc, vì API có thể đổi.
3. Phần Credentials chỉ ghi: tên biến môi trường, ai cấp, quyền tối thiểu cần, cách xoay khóa. **Không ghi giá trị.**
4. Nếu có thể chạy thử truy vấn hoặc gọi thử API an toàn (chỉ đọc), hãy chạy để xác nhận. Nếu không thể, ghi `chưa kiểm chứng`.

**Mẫu:**

```markdown
## Nguồn: <tên>
- Loại:
- Tài liệu gốc: <link> (đọc ngày ...)
- Xác thực: (chỉ tên biến môi trường)
- Giới hạn / quota:
- Độ trễ dữ liệu:
- Múi giờ:
- Endpoint / bảng chính:
- Trạng thái kiểm chứng: đã chạy thử | chưa kiểm chứng
```

**Hoàn thành khi:** mỗi nguồn có trạng thái kiểm chứng rõ ràng; không có bí mật nào trong file.

#### 2.2 Data Dictionary + Business Rules (`04-data-dictionary.md`)

**Đầu vào bắt buộc:** schema thật hoặc dữ liệu mẫu từ `samples/`.

**Cách làm:**
1. Ghi bảng cột: tên cột, kiểu, ý nghĩa, ví dụ, có thể null không.
2. Ghi **Business Rules** thành các quy tắc đánh số (BR-01, BR-02...). Ví dụ: ngày tính theo UTC hay giờ địa phương, ngày chưa có dữ liệu hiển thị "—", cách xử lý chênh lệch giữa hai nguồn.
3. Với mỗi chỉ số trong `02-metrics.md`, thêm một dòng **ánh xạ**: chỉ số ← bảng/cột nào ← biến đổi gì.
4. Tạo `samples/` với 5–10 dòng dữ liệu mẫu thật (đã ẩn thông tin cá nhân). Nếu không có dữ liệu thật, tạo dữ liệu giả và **ghi rõ là giả** ở tên file (`sample_fake_*.csv`).

**Mẫu:**

```markdown
## Bảng <tên>
| Cột | Kiểu | Ý nghĩa | Ví dụ | Nullable |
## Ánh xạ chỉ số
| Chỉ số | Nguồn cột | Biến đổi |
## Business Rules
- BR-01: ...
```

**Hoàn thành khi:** mỗi chỉ số trong `02` có ánh xạ; mỗi Business Rule kiểm tra được bằng dữ liệu mẫu.

---

### Giai đoạn 3: Thiết kế (`05-design.md`)

**Đầu vào bắt buộc:** `01` và `02` đã xong; ảnh mockup nếu có.

**Cách làm:**
1. **Wireframe:** vẽ bố cục bằng ASCII hoặc mô tả theo khối (header, hàng thẻ KPI, hàng biểu đồ, bảng). Ghi thứ tự và kích thước tương đối.
2. **Mockup:** nếu người dùng đã có ảnh, mô tả từng khối: nội dung, chỉ số hiển thị, loại biểu đồ, trạng thái (đang tải, rỗng, lỗi).
3. **Design System:** bảng màu (mã hex), font, cỡ chữ, khoảng cách, màu theo từng chỉ số (ví dụ xanh dương = BigQuery, xanh lá = New, đỏ = Uninstall). Trích màu từ ảnh mockup nếu có.
4. **Trạng thái giao diện:** với mỗi khối, ghi cách hiển thị khi **đang tải**, **không có dữ liệu** (ví dụ "—"), **lỗi API**.
5. **Responsive:** ghi rõ có hỗ trợ mobile không; nếu có, các khối xếp lại thế nào.
6. **Kiểm tra màu:** nếu chọn màu mới, kiểm tra độ tương phản chữ/nền ở mức đủ đọc.

**Mẫu:**

```markdown
## Bố cục tổng thể (wireframe)
## Chi tiết từng khối
| Khối | Nội dung | Chỉ số | Loại biểu đồ | Đang tải | Rỗng | Lỗi |
## Design System
| Thành phần | Giá trị |
## Responsive
```

**Hoàn thành khi:** mọi khối đều có đủ 3 trạng thái (tải / rỗng / lỗi); bảng màu có mã cụ thể.

---

### Giai đoạn 4: Kỹ thuật (`06-architecture.md`)

**Đầu vào bắt buộc:** `03`, `04`, `05` đã xong.

**Cách làm:**
1. **Tech Stack:** chọn công nghệ và ghi **lý do** từng lựa chọn. Ưu tiên giải pháp đơn giản nhất đủ dùng.
2. **Data Flow:** vẽ sơ đồ bằng Mermaid: nguồn dữ liệu → backend → (cache/file) → frontend.
3. **Security:** khóa API chỉ ở backend; frontend không bao giờ nhận secret; ghi cách đăng nhập/phân quyền nếu có; ghi nơi lưu biến môi trường.
4. **Hiệu năng:** nêu cách xử lý quota API (cache, cập nhật định kỳ thay vì gọi mỗi lần mở trang).
5. Ghi **các phương án đã cân nhắc và lý do loại**, ngắn gọn.

**Mẫu:**

```markdown
## Tech Stack
| Lớp | Lựa chọn | Lý do |
## Sơ đồ luồng dữ liệu
​```mermaid
flowchart LR
  A[BigQuery] --> C[Backend]
  B[LevelPlay API] --> C
  C --> D[(Cache / JSON)]
  D --> E[Frontend]
​```
## Bảo mật
## Hiệu năng và quota
## Phương án đã loại
```

**Hoàn thành khi:** có sơ đồ chạy được; không có đường nào để secret đến frontend.

---

### Giai đoạn 5: Kiểm thử (`07-test-plan.md`)

**Đầu vào bắt buộc:** `01`, `02`, `04` đã xong. Soạn tài liệu này **trước hoặc song song** với việc code, không để sau cùng.

**Cách làm:**
1. **Test Plan:** phạm vi kiểm thử, môi trường, dữ liệu dùng.
2. **Test Cases:** mỗi ca ghi: ID, điều kiện, các bước, kết quả mong đợi. Phải có ca cho: dữ liệu bình thường, ngày không có dữ liệu, mẫu số bằng 0, API lỗi hoặc hết quota, hai nguồn lệch số, khoảng ngày rỗng.
3. **QA Checklist đối chiếu số liệu:** chọn ít nhất 3 ngày, so sánh số trên web với số truy vấn trực tiếp từ nguồn. Sai lệch cho phép: ghi cụ thể (ví dụ 0%, hoặc ≤ 1%).

**Mẫu:**

```markdown
## Phạm vi
## Test Cases
| ID | Điều kiện | Các bước | Kết quả mong đợi | Liên kết yêu cầu |
## QA Checklist
- [ ] Số khớp nguồn gốc (3 ngày mẫu)
- [ ] Ngày trống hiển thị "—"
- [ ] Lỗi API có thông báo rõ
- [ ] Không lộ secret trong mã nguồn / network
```

**Hoàn thành khi:** mỗi chức năng Must trong `01` có ít nhất một test case.

---

### Giai đoạn 6: Phát hành và bàn giao

#### 6.1 Deployment Guide (`08-deployment.md`)
Ghi theo từng bước đánh số, **chạy được từ máy sạch**: yêu cầu hệ thống, cài đặt, biến môi trường cần đặt (tên, không giá trị), lệnh chạy, cách kiểm tra đã chạy đúng, cách quay lại bản cũ.

#### 6.2 README (`README.md`)
Tối đa một trang: dự án làm gì, cách chạy trong 3–5 lệnh, cấu trúc thư mục, link tới `docs/`.

#### 6.3 User Guide (`09-user-guide.md`)
Viết cho **người không biết kỹ thuật**: cách đọc từng thẻ và biểu đồ, ý nghĩa mỗi chỉ số (trỏ về `02`), cách lọc, xuất file, ý nghĩa dấu "—", và vài lỗi thường gặp.

#### 6.4 Handover (`10-handover.md`)
Ghi: tài khoản/quyền cần chuyển (không ghi giá trị), việc định kỳ cần làm (xoay khóa, kiểm tra quota), vấn đề đã biết, việc chưa làm, người liên hệ.

**Hoàn thành khi:** một người chưa từng xem dự án làm theo `08` và `README` chạy được web.

---

## 5. Câu hỏi mở (`open-questions.md`)

Mọi chỗ chưa chắc chắn ghi vào đây theo mẫu:

```markdown
| ID | Câu hỏi | Ở tài liệu | Ai trả lời | Trạng thái | Câu trả lời |
|---|---|---|---|---|---|
| Q-01 | Nguồn chuẩn cho Active Users là BigQuery hay LevelPlay? | 02-metrics | Chủ sản phẩm | Mở | |
```

Trước khi kết thúc mỗi giai đoạn, báo người dùng các câu hỏi còn mở ảnh hưởng đến giai đoạn đó.

---

## 6. Kiểm tra cuối trước khi báo "xong"

AI Agent tự kiểm tra từng mục dưới đây và báo kết quả thật, kể cả chỗ chưa đạt:

- [ ] Mỗi chỉ số trong mockup có mặt trong `02` và có ánh xạ trong `04`.
- [ ] Mỗi chức năng Must trong `01` có test case trong `07`.
- [ ] Không có bí mật (key, token, mật khẩu, JSON service account) trong bất kỳ file nào.
- [ ] Không có chỗ nào ghi một thông tin ở hai nơi theo hai cách khác nhau.
- [ ] Mọi `TODO` đều có dòng tương ứng trong `open-questions.md`.
- [ ] Dữ liệu giả được ghi rõ là giả.
- [ ] Công thức và quy tắc trong tài liệu khớp với `samples/`.

## 7. Cách báo cáo với người dùng

Sau mỗi giai đoạn, trả lời ngắn gọn gồm:
1. **Đã làm:** file nào đã tạo hoặc sửa.
2. **Giả định đã dùng:** liệt kê rõ.
3. **Chưa chắc chắn:** các câu hỏi mở, kèm đề xuất mặc định.
4. **Bước tiếp theo:** đề xuất một việc, hỏi người dùng có đi tiếp không.

Không tóm tắt lại toàn bộ nội dung tài liệu. Chỉ nêu điểm người dùng cần quyết định.
