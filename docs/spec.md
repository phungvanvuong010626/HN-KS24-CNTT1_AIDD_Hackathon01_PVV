# Đặc tả – LensHub Rental (Hackathon 01, đề 02)

Phạm vi: mục 4.1, 4.2, 4.3 của đề. Quy ước kỹ thuật: `AGENTS.md`. Kế hoạch: `docs/plan.md`.

## 1. Quy ước nền (giữ nguyên từ đề)

- `TODAY` = `LENSHUB_TODAY` trong `.env` (mẫu: 2026-12-21). Mọi phép so sánh ngày dùng giá trị này.
- Kỳ thuê gồm cả `startDate` và `endDate`. Số ngày thuê = `endDate − startDate + 1`. `rentalFee` = số ngày × `dailyRate`.
- Đơn **giữ thiết bị** = `RESERVED` hoặc `PICKED_UP`. `CANCELLED`, `RETURNED` không giữ.
- Hai khoảng ngày (gồm hai đầu) trùng khi có chung ≥ 1 ngày: `startA ≤ endB && startB ≤ endA`.
- Tiền là số nguyên VND. Ngày hợp lệ: đúng mẫu `YYYY-MM-DD` **và** là ngày có thật (dùng `parseStrictDate`).
- Lỗi: `{ "error": "..." }`; 400 dữ liệu sai, 404 không tìm thấy, 409 vi phạm trạng thái/quy tắc.
- Thứ tự kiểm trên một đơn: **404 → 400 → 409** (đơn không tồn tại → đầu vào sai → trạng thái/quy tắc).

## 2. Quy tắc làm tròn

Phần trăm chỉ xuất hiện ở phí gia hạn (80%) và phí trễ (50%). Tính **tổng của từng bậc** rồi làm tròn half-up về đồng một lần:
`Math.round(soNgayTrongBac × dailyRate × tiLe)`. Với giá ngày là số chẵn trăm nghìn như dữ liệu mẫu thì không phát sinh lẻ.

## 3. API

| Mục | Method & đường dẫn | Body / query | Thành công |
| --- | --- | --- | --- |
| có sẵn | `GET /api/devices` | | `{ devices }` |
| 4.1 | `GET /api/rentals` | `status?`, `category?` (`CAMERA`/`LENS`), `date?` | `{ rentals }` sắp xếp id tăng dần |
| có sẵn | `POST /api/rentals` | `{ deviceId, customerName, startDate, endDate }` | 201 `{ rental }` |
| 4.1 | `POST /api/rentals/{id}/pickup` | — | 200 `{ rental }` |
| 4.2 | `POST /api/rentals/{id}/extend` | `{ newEndDate }` | 200 `{ rental, fee, history }` |
| 4.2 | `GET /api/rentals/{id}/extensions` | — | 200 `{ rental, history }` |
| 4.3 | `POST /api/rentals/{id}/return` | `{ damageFee? }` (body có thể rỗng) | 200 `{ rental }` |
| 4.3 | `GET /api/reports/returns` | `from`, `to` | 200 báo cáo (§7) |

Mỗi phần tử `history`: `{ id, rentalId, oldEndDate, newEndDate, addedDays, fee, createdDate }`, sắp xếp theo `id` tăng dần.

## 4. Mục 4.1 – Lọc và nhận máy

### 4.1.a Lọc danh sách
- `date=D`: trả mọi đơn có `startDate ≤ D ≤ endDate` (**gồm** đơn kết thúc đúng ngày D — lỗi cũ dùng `endDate > D`).
- `date` sai định dạng hoặc không có thật (`2026-13-01`, `2026-02-30`, `abc`) → **400** (lỗi cũ: 500).
- `category`: `CAMERA` hoặc `LENS` (phân biệt hoa thường, đúng như giá trị enum). Giá trị khác → **400**. Rỗng/không gửi = không lọc.
- Ba bộ lọc `status`, `category`, `date` kết hợp bằng AND, dùng riêng hoặc cùng lúc.

### 4.1.b Nhận máy `POST /api/rentals/{id}/pickup`
1. Không có đơn → 404.
2. `status ≠ RESERVED` → 409.
3. `TODAY < startDate` hoặc `TODAY > endDate` → 409.
4. Thành công: `status = PICKED_UP`, trả đơn đã cập nhật.

## 5. Mục 4.2 – Gia hạn `POST /api/rentals/{id}/extend`

Thứ tự kiểm:
1. Không có đơn → **404**.
2. `newEndDate` thiếu / sai định dạng / không có thật → **400**.
3. `newEndDate ≤ endDate` → **400**.
4. `addedDays = newEndDate − endDate` (không +1; 12-25 → 12-27 là 2 ngày). `addedDays > 7` → **400**.
5. `status` không phải `RESERVED`/`PICKED_UP` → **409**.
6. Quá hạn `endDate < TODAY` → **409**. (`endDate = TODAY` vẫn được gia hạn.)
7. `extensionCount ≥ 2` → **409** (lần thứ 3 bị chặn).
8. Trùng lịch: khoảng ngày **được thêm** `[endDate + 1, newEndDate]` trùng một đơn **khác** (khác id) cùng thiết bị đang `RESERVED`/`PICKED_UP` → **409**. Đơn khác bắt đầu **đúng** `newEndDate` cũng là trùng. Đơn `CANCELLED`/`RETURNED` không chặn.

Phí mỗi lần (tính riêng từng lần, không cộng dồn số ngày giữa các lần):
`fee = min(addedDays, 3) × dailyRate + round(max(addedDays − 3, 0) × dailyRate × 0.8)`
VD thêm 5 ngày, giá 300.000 → 3×300.000 + 2×240.000 = 1.380.000.

Khi thành công (một transaction):
- `endDate = newEndDate`, `extensionCount += 1`, `extensionFee += fee`. **`rentalFee` giữ nguyên** (khớp đơn mẫu #9: rentalFee 500.000 cho 2 ngày gốc, extensionFee 500.000).
- Thêm 1 dòng vào bảng `rental_extensions`.
- Phản hồi `{ rental, fee, history }`.

Bảng `rental_extensions` (JPA tự tạo khi backend khởi động, nên vẫn chạy với `init.sql` gốc):

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | BIGINT PK auto | |
| `rental_id` | BIGINT NOT NULL | id đơn thuê |
| `old_end_date` | DATE NOT NULL | ngày kết thúc trước khi gia hạn |
| `new_end_date` | DATE NOT NULL | ngày kết thúc sau khi gia hạn |
| `added_days` | INT NOT NULL | |
| `fee` | INT NOT NULL | phí của lần này |
| `created_date` | DATE NOT NULL | = TODAY lúc gia hạn |

Ghi chú: đơn trong `init.sql` có `extension_count > 0` (VD #9) nhưng không có dòng lịch sử — lịch sử chỉ ghi các lần gia hạn thực hiện qua ứng dụng. Giới hạn 2 lần vẫn dựa vào `extension_count`.

## 6. Mục 4.3 – Trả máy `POST /api/rentals/{id}/return`

Thứ tự kiểm:
1. Không có đơn → **404**.
2. `damageFee`: không gửi / `null` → 0. Phải là **số nguyên JSON** ≥ 0 và ≤ 2.147.483.647. Âm, số thập phân, chuỗi (`"abc"`, cả `"100"`), boolean → **400**. JSON hỏng → 400.
3. `status ≠ PICKED_UP` → **409** (RESERVED, RETURNED, CANCELLED).

Tính tiền:
- `lateDays = max(0, TODAY − endDate)`.
- `lateFee = round(min(lateDays, 2) × dailyRate × 0.5) + max(lateDays − 2, 0) × dailyRate`, sau đó `lateFee = min(lateFee, deposit)`.
- `totalCharge = lateFee + damageFee`.
- `refundAmount = max(deposit − totalCharge, 0)`; `extraCharge = max(totalCharge − deposit, 0)`.
- Lưu `lateFee, damageFee, refundAmount, extraCharge`, `status = RETURNED`, `returnedDate = TODAY`. `endDate`, `rentalFee`, `extensionFee` giữ nguyên.
- Sau khi RETURNED: nhận máy, gia hạn, trả lại → 409.

Kiểm với dữ liệu mẫu đã trả: #14 trễ 2 ngày × 75.000 = 150.000 ✓; #15 trễ 3 ngày = 60.000+60.000+120.000 = 240.000 ✓; #17 trễ 8 ngày = 700.000 → trần cọc 400.000 ✓.

### 6.1 Quy tắc tự quyết: trả máy trước ngày kết thúc

- **Câu hỏi:** Khách trả máy khi `TODAY < endDate` (sau khi đã nhận máy). Có hoàn tiền những ngày chưa dùng không? Tính tiền thế nào?
- **Quyết định:** **Không hoàn** tiền thuê (`rentalFee`) và phí gia hạn (`extensionFee`) cho các ngày chưa dùng. Được phép trả sớm; `lateDays = 0` nên `lateFee = 0`; quyết toán cọc như bình thường: `refundAmount = max(deposit − damageFee, 0)`, `extraCharge = max(damageFee − deposit, 0)`. `endDate` giữ nguyên (để báo cáo và lịch sử đúng với kỳ đã đặt); thiết bị được giải phóng ngay vì đơn RETURNED không giữ thiết bị.
- **Lý do:** (1) Thiết bị đã bị khoá lịch cho khách suốt kỳ đặt, cửa hàng đã có thể từ chối khách khác cho các ngày đó; (2) quy tắc đơn giản, khách biết trước, nhân viên không phải tính tỷ lệ; (3) không làm thay đổi `rentalFee` nên doanh thu trong báo cáo không bị âm/điều chỉnh ngược; (4) đối xứng với phí trễ: trễ thì bị phạt, sớm thì không bị phạt.
- **Ca kiểm (dữ liệu mẫu, TODAY = 2026-12-21):** đơn #7 (Sigma 35mm, giá 100.000, cọc 400.000, 2026-12-18 → 2026-12-23, PICKED_UP, rentalFee 600.000). `POST /api/rentals/7/return` body `{}` → 200, `status = RETURNED`, `returnedDate = 2026-12-21`, `lateFee = 0`, `damageFee = 0`, `refundAmount = 400000`, `extraCharge = 0`, `rentalFee` vẫn `600000`, `endDate` vẫn `2026-12-23`. Sau đó tạo đơn mới cho thiết bị 6 ngày 2026-12-22 → 2026-12-23 phải thành công (không còn bị chặn trùng lịch).

## 7. Báo cáo trả máy `GET /api/reports/returns?from=&to=`

- `from`, `to` bắt buộc, hợp lệ theo `parseStrictDate`; thiếu/sai → **400**; `from > to` → **400**. `from = to` hợp lệ.
- Tập đơn: `status = RETURNED` và `from ≤ returnedDate ≤ to`.
- Đơn **trả trễ**: `returnedDate > endDate`.
- `lateRate = round(lateCount × 100 / returnedCount)` (half-up, số nguyên %); `returnedCount = 0` → 0.
- `revenue = Σ (rentalFee + extensionFee + lateFee + damageFee)`.
- Phản hồi: `{ from, to, returnedCount, lateCount, lateRate, revenue, rentals }` (`rentals` = danh sách đơn trong báo cáo, id tăng dần).
- Ca kiểm dữ liệu mẫu: `from=2026-12-01&to=2026-12-31` → đơn #13, #14, #15, #16, #17: `returnedCount 5`, `lateCount 3` (#14, #15, #17), `lateRate 60`, `revenue = 3.290.000 + 120.000 + 790.000 + 80.000 = 4.280.000`.

## 8. Giao diện React

- Hàng lọc: thêm ô chọn **Loại thiết bị** (Tất cả / Máy ảnh / Ống kính) cạnh ô trạng thái và ô ngày. Lỗi API hiện ở banner đỏ.
- Bảng đơn: thêm cột Gia hạn (số lần), cột **Thao tác**: nút **Nhận máy** (đơn RESERVED), nút **Gia hạn**, **Trả máy**, **Lịch sử**/Chi tiết.
- Khung chi tiết đơn đang chọn: thông tin tiền (rentalFee, extensionFee, lateFee, damageFee, refundAmount, extraCharge, returnedDate), biểu mẫu gia hạn (ô ngày mới), biểu mẫu trả máy (ô phí hư hỏng), bảng lịch sử gia hạn đọc từ API (tải lại trang vẫn còn).
- Khung **Báo cáo trả máy**: hai ô ngày from/to, nút Xem, hiện số đơn trả, số trả trễ, tỷ lệ %, doanh thu.
- Mọi số liệu do backend tính; frontend không tự tính tiền.

## 9. Ngoài phạm vi (không làm)

- Hủy đơn (chuyển CANCELLED), sửa/xóa đơn, thêm/sửa thiết bị.
- Đăng nhập, phân quyền, nhiều chi nhánh.
- Hoàn tiền một phần khi trả sớm (đã quyết định không hoàn, §6.1).
- Rút ngắn đơn, gia hạn lùi ngày, gia hạn đơn quá hạn.
- Thanh toán thực tế, xuất hóa đơn, thông báo email.
- Sinh lịch sử gia hạn cho các lần gia hạn có sẵn trong `init.sql`.
- Kiểm thử tự động (JUnit/Vitest); kiểm chứng bằng chạy thật với `curl.exe` và trình duyệt.
- Thay đổi `init.sql`, `LENSHUB_TODAY`, phiên bản thư viện.
