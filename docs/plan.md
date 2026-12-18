# Kế hoạch – chia việc cho agent theo bước nhỏ

Mỗi bước: giao cho agent đúng phạm vi ghi dưới đây, kèm `AGENTS.md` và mục tương ứng trong `docs/spec.md`.
Bước chỉ xong khi đã **chạy thật** phần "Cách kiểm" (trên `init.sql` vừa nạp lại, TODAY = 2026-12-21) và commit.
Lệnh gọi API dùng `curl.exe` trên PowerShell; `BASE = http://localhost:8080/api`.

| # | Bước | Tệp được sửa | Commit |
| --- | --- | --- | --- |
| 0 | Commit starter-kit gốc | (không sửa) | `chore: import original LensHub starter kit (unmodified)` |
| 1 | Quy ước, đặc tả, kế hoạch | `AGENTS.md`, `docs/*` | `docs: add agent conventions, spec and plan` |
| 2 | 4.1 lọc ngày/loại + nhận máy (BE + FE) | `RentalService`, `RentalController`, `App.jsx`, `rentalsApi.js` | `fix(4.1): ...` / `feat(4.1): ...` |
| 3 | 4.2 gia hạn + lịch sử (BE + FE) | + `model/RentalExtension`, `repository/RentalExtensionRepository`, `dto/ExtendRentalRequest` | `feat(4.2): ...` |
| 4 | 4.3 trả máy + báo cáo (BE + FE) | + `controller/ReportController`, `service/ReportService` | `feat(4.3): ...` |
| 5 | Kiểm tổng, bằng chứng, nộp bài | `submission.md` | `docs: submission evidence` |

---

## Bước 2 – Mục 4.1

**Giao việc:**
1. `listRentals(status, category, date)`: kiểm `date` bằng `parseStrictDate` (400), sửa điều kiện thành `startDate ≤ D ≤ endDate`; thêm `category` (enum `DeviceCategory`, sai → 400); ba bộ lọc AND.
2. `POST /api/rentals/{id}/pickup` theo spec §4.1.b; thêm helper `findRental(id)` ném 404.
3. Frontend: ô chọn Loại thiết bị; cột Thao tác có nút **Nhận máy** cho đơn RESERVED; lỗi hiện ở banner.

**Cách kiểm:**

| Ca | Lệnh | Kỳ vọng |
| --- | --- | --- |
| Lọc ngày gồm ngày kết thúc | `GET /rentals?date=2026-12-22` | 200; có #3, #6 (và #1, #7) |
| Ngày sai | `GET /rentals?date=2026-13-01` | 400 `{error}` |
| Kết hợp lọc | `GET /rentals?status=PICKED_UP&category=LENS` | 200; chỉ #6, #7 |
| Kết hợp 3 lọc | `GET /rentals?status=PICKED_UP&category=CAMERA&date=2026-12-22` | 200; chỉ #3 |
| Loại sai | `GET /rentals?category=TRIPOD` | 400 |
| Nhận máy đúng kỳ | `POST /rentals/1/pickup` | 200; `status: PICKED_UP` |
| Chưa tới ngày | `POST /rentals/2/pickup` | 409 |
| Sai trạng thái | `POST /rentals/3/pickup` | 409 |
| Không tồn tại | `POST /rentals/999/pickup` | 404 |
| Chức năng cũ | `GET /rentals?status=RESERVED`; `POST /rentals` trùng lịch (thiết bị 2, 12-25→12-26) | 200; 409 |
| Giao diện | chọn Ống kính + Đang thuê; bấm Nhận máy | bảng lọc đúng; banner xanh |

## Bước 3 – Mục 4.2

**Giao việc:**
1. Entity `RentalExtension` → bảng `rental_extensions` (spec §5), repository `findByRentalIdOrderByIdAsc`.
2. `POST /api/rentals/{id}/extend` theo đúng thứ tự kiểm spec §5; phí theo bậc; `@Transactional`.
3. `GET /api/rentals/{id}/extensions` → `{ rental, history }`.
4. Frontend: nút Gia hạn (ô ngày mới), bảng lịch sử gia hạn của đơn đang chọn, tải từ API.

**Cách kiểm:**

| Ca | Lệnh | Kỳ vọng |
| --- | --- | --- |
| Thêm 1–3 ngày, đơn huỷ không chặn | `POST /rentals/6/extend {"newEndDate":"2026-12-24"}` | 200; `fee 240000` (2×120.000); #12 CANCELLED không chặn |
| Thêm 4–7 ngày | `POST /rentals/1/extend {"newEndDate":"2026-12-28"}` | 200; `fee 1380000` (3×300.000 + 2×240.000) |
| Trùng đơn bắt đầu đúng ngày mới | `POST /rentals/4/extend {"newEndDate":"2026-12-28"}` | 409 (đơn #5 bắt đầu 12-28) |
| Sát đơn khác nhưng không trùng | `POST /rentals/4/extend {"newEndDate":"2026-12-27"}` | 200; `fee 300000` |
| Lần 3 | `POST /rentals/9/extend {"newEndDate":"2026-12-30"}` | 409 |
| Ngày không có thật | `POST /rentals/2/extend {"newEndDate":"2026-02-30"}` | 400 |
| Không sau ngày cũ | `POST /rentals/2/extend {"newEndDate":"2026-12-26"}` | 400 |
| Thêm 8 ngày | `POST /rentals/2/extend {"newEndDate":"2027-01-03"}` | 400 |
| Thiếu body | `POST /rentals/2/extend` (không body) | 400 |
| Quá hạn | `POST /rentals/10/extend {"newEndDate":"2026-12-22"}` | 409 |
| Đơn đã huỷ / đã trả | `/rentals/12/extend`, `/rentals/13/extend` | 409 |
| Không tồn tại | `/rentals/999/extend` | 404 |
| Lịch sử còn sau khởi động lại | `GET /rentals/6/extensions` trước và sau restart backend | có dòng 12-22 → 12-24, 2 ngày, 240000 |
| Giao diện | Gia hạn #6 trên UI, F5 | lịch sử vẫn hiện |

## Bước 4 – Mục 4.3

**Giao việc:**
1. `POST /api/rentals/{id}/return` theo spec §6 (body đọc bằng `JsonNode` để kiểm chặt `damageFee`).
2. `GET /api/reports/returns?from&to` theo spec §7 (`ReportController` + `ReportService` hoặc trong `RentalService`).
3. Frontend: nút Trả máy (ô phí hư hỏng), hiển thị các khoản tiền sau trả; khung Báo cáo.

**Cách kiểm** (nạp lại `init.sql` trước):

| Ca | Lệnh | Kỳ vọng |
| --- | --- | --- |
| Báo cáo trước khi trả | `GET /reports/returns?from=2026-12-01&to=2026-12-31` | `returnedCount 5, lateCount 3, lateRate 60, revenue 4280000` |
| Trễ 2 ngày + phí hư hỏng | `POST /rentals/10/return {"damageFee":100000}` | `lateFee 300000, refundAmount 600000, extraCharge 0` |
| Trễ ≥ 3 ngày, chạm trần, thu thêm | `POST /rentals/11/return {"damageFee":200000}` | 5 ngày: 1.400.000 → trần `lateFee 1200000`; `refundAmount 0, extraCharge 200000` |
| Trả sớm (quy tắc tự quyết) | `POST /rentals/7/return {}` | `lateFee 0, refundAmount 400000, rentalFee 600000` |
| Phí hư hỏng âm / chữ / lẻ | `POST /rentals/3/return {"damageFee":-1}` / `"abc"` / `1.5` | 400 |
| Chưa nhận máy | `POST /rentals/2/return` | 409 |
| Không tồn tại | `POST /rentals/999/return` | 404 |
| Sau RETURNED | `POST /rentals/10/pickup`, `/rentals/10/extend`, `/rentals/10/return` | 409 cả ba |
| Trả đúng/sớm không body | `POST /rentals/6/return` (không body) | `damageFee 0, refundAmount 500000` |
| Trễ 3 ngày chưa chạm trần | chèn đơn thử PICKED_UP thiết bị 3 (250.000, cọc 800.000) kết thúc 2026-12-18 rồi trả | `lateFee 500000` (125.000+125.000+250.000), `refundAmount 300000` |
| Báo cáo ngày hôm nay | `GET /reports/returns?from=2026-12-21&to=2026-12-21` (sau khi trả #6, #7, #10, #11) | `4, 2, 50, 5710000` |
| Báo cáo sai tham số | thiếu `to`; `from=2026-13-01`; `from=2026-12-31&to=2026-12-01` | 400 cả ba |
| Giao diện | Trả máy trên UI; xem báo cáo | số liệu khớp API |

## Bước 5 – Kiểm tổng và nộp

1. Nạp lại `init.sql`, chạy backend bằng `gradlew` (chứng minh chạy với `init.sql` gốc; bảng `rental_extensions` tự tạo).
2. Thao tác trọn 4.1 → 4.3 trên giao diện, F5 kiểm dữ liệu còn, Console không lỗi đỏ.
3. `npm run build` không lỗi; `git status` sạch; `git diff --stat <commit gốc> HEAD`.
4. Ghi bằng chứng (lệnh + kết quả thật) và bảng 3 lỗi `sample-agent.diff` vào `submission.md`.
