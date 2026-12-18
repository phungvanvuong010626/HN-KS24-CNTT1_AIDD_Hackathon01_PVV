# PHIẾU NỘP BÀI – HACKATHON 01

- **Mã đề:** 02
- **Họ và tên:** Phùng Văn Vượng
- **Lớp:** HN-KS24-CNTT1
- **Link repository GitHub:** https://github.com/phungvanvuong010626/HN-KS24-CNTT1_AIDD_Hackathon01_PVV
- **Hệ điều hành:** Windows 11
- **Phiên bản Java, Node.js:** Java 17.0.12 (JDK 17 cho toolchain Gradle), Node.js v22.18.0, MySQL 8.0

---

## 1. Tài liệu chuẩn bị trước khi giao việc cho agent (mục 4.5)

```text
- Quy ước dự án cho agent : AGENTS.md
    (lệnh chạy theo Phụ lục 1, 10 quy tắc bắt buộc kiểm chứng được, thư mục không được đọc,
     định nghĩa "xong" cho mỗi bước)
- Đặc tả                  : docs/spec.md
    (API, thứ tự kiểm 404 → 400 → 409, trường hợp biên của 4.1/4.2/4.3, bảng rental_extensions,
     §9 Ngoài phạm vi)
- Kế hoạch                : docs/plan.md
    (5 bước, mỗi bước có tệp được sửa, bảng "Cách kiểm" với lệnh + kết quả kỳ vọng, commit riêng)
- Quyết định trả máy sớm  : docs/spec.md, mục 6.1 "Quy tắc tự quyết: trả máy trước ngày kết thúc"
    (câu hỏi, quyết định: không hoàn tiền ngày chưa dùng, lateFee = 0, hoàn cọc trừ phí hư hỏng;
     lý do; ca kiểm đơn #7). Mã: RentalService.returnRental (javadoc trỏ về spec 6.1).
```

---

## 2. Bằng chứng chạy thật – mục 4.1 (Lọc theo ngày, theo loại, nhận máy)

Chạy trên `init.sql` vừa nạp lại, `TODAY = 2026-12-21`, backend chạy bằng `.\gradlew.bat bootRun`.
Mỗi ca in: lệnh → mã HTTP → body. Danh sách đơn được rút gọn thành `(id, status, category, kỳ thuê)`.

```shell
curl.exe -X GET http://localhost:8080/api/rentals?date=2026-12-22
curl.exe -X GET http://localhost:8080/api/rentals?date=2026-13-01
curl.exe -X GET http://localhost:8080/api/rentals?date=abc
curl.exe -X GET http://localhost:8080/api/rentals?status=PICKED_UP&category=LENS
curl.exe -X GET http://localhost:8080/api/rentals?status=PICKED_UP&category=CAMERA&date=2026-12-22
curl.exe -X GET http://localhost:8080/api/rentals?category=TRIPOD
curl.exe -X GET http://localhost:8080/api/rentals?status=RESERVED
curl.exe -X POST http://localhost:8080/api/rentals -H "Content-Type: application/json" -d '{"deviceId":2,"customerName":"Test Conflict","startDate":"2026-12-25","endDate":"2026-12-26"}'
curl.exe -X POST http://localhost:8080/api/rentals/1/pickup
curl.exe -X POST http://localhost:8080/api/rentals/2/pickup
curl.exe -X POST http://localhost:8080/api/rentals/3/pickup
curl.exe -X POST http://localhost:8080/api/rentals/999/pickup
curl.exe -X POST http://localhost:8080/api/rentals/abc/pickup
```

```text
### 4.1 Loc theo ngay / loai
> curl.exe -X GET http://localhost:8080/api/rentals?date=2026-12-22
HTTP 200
rentals: [(1, 'RESERVED', 'CAMERA', '2026-12-21..2026-12-23'), (3, 'PICKED_UP', 'CAMERA', '2026-12-19..2026-12-22'), (6, 'PICKED_UP', 'LENS', '2026-12-20..2026-12-22'), (7, 'PICKED_UP', 'LENS', '2026-12-18..2026-12-23')]

> curl.exe -X GET http://localhost:8080/api/rentals?date=2026-13-01
HTTP 400
{"error": "date is not a valid calendar date"}

> curl.exe -X GET http://localhost:8080/api/rentals?date=abc
HTTP 400
{"error": "date must be a valid YYYY-MM-DD date"}

> curl.exe -X GET http://localhost:8080/api/rentals?status=PICKED_UP&category=LENS
HTTP 200
rentals: [(6, 'PICKED_UP', 'LENS', '2026-12-20..2026-12-22'), (7, 'PICKED_UP', 'LENS', '2026-12-18..2026-12-23')]

> curl.exe -X GET http://localhost:8080/api/rentals?status=PICKED_UP&category=CAMERA&date=2026-12-22
HTTP 200
rentals: [(3, 'PICKED_UP', 'CAMERA', '2026-12-19..2026-12-22')]

> curl.exe -X GET http://localhost:8080/api/rentals?category=TRIPOD
HTTP 400
{"error": "Invalid category filter (CAMERA or LENS)"}

### Chuc nang cu
> curl.exe -X GET http://localhost:8080/api/rentals?status=RESERVED
HTTP 200
rentals: [(1, 'RESERVED', 'CAMERA', '2026-12-21..2026-12-23'), (2, 'RESERVED', 'CAMERA', '2026-12-24..2026-12-26'), (4, 'RESERVED', 'LENS', '2026-12-23..2026-12-25'), (5, 'RESERVED', 'LENS', '2026-12-28..2026-12-30'), (8, 'RESERVED', 'LENS', '2026-12-24..2026-12-25'), (9, 'RESERVED', 'CAMERA', '2026-12-26..2026-12-29'), (19, 'RESERVED', 'CAMERA', '2026-12-28..2026-12-31'), (20, 'RESERVED', 'LENS', '2026-12-26..2026-12-27')]

> curl.exe -X POST http://localhost:8080/api/rentals -H "Content-Type: application/json" -d '{"deviceId":2,"customerName":"Test Conflict","startDate":"2026-12-25","endDate":"2026-12-26"}'
HTTP 409
{"error": "Device is already rented in this period"}

### 4.1 Nhan may
> curl.exe -X POST http://localhost:8080/api/rentals/1/pickup
HTTP 200
{"rental": {"id": 1, "status": "PICKED_UP", "startDate": "2026-12-21", "endDate": "2026-12-23", "rentalFee": 900000, "deposit": 1000000, "extensionCount": 0, "extensionFee": 0, "lateFee": 0, "damageFee": 0, "refundAmount": 0, "extraCharge": 0, "returnedDate": null, "device": "1:CAMERA:300000"}}

> curl.exe -X POST http://localhost:8080/api/rentals/2/pickup
HTTP 409
{"error": "Pick-up is only allowed during the rental period"}

> curl.exe -X POST http://localhost:8080/api/rentals/3/pickup
HTTP 409
{"error": "Only RESERVED rentals can be picked up"}

> curl.exe -X POST http://localhost:8080/api/rentals/999/pickup
HTTP 404
{"error": "Rental not found"}

> curl.exe -X POST http://localhost:8080/api/rentals/abc/pickup
HTTP 400
{"error": "Invalid value for parameter id"}
```

Giao diện: chọn "Đang thuê" + "Ống kính" → bảng chỉ còn #6, #7; bấm **Nhận máy** đơn #2 → banner đỏ
"Pick-up is only allowed during the rental period"; bấm **Nhận máy** đơn #1 → banner xanh "Đã nhận máy đơn #1".

---

## 3. Bằng chứng chạy thật – mục 4.2 (Gia hạn và lịch sử)

Nạp lại `init.sql` trước khi chạy. Ghi chú các ca:
- #6 thêm 2 ngày (giá 120.000) → 240.000; đơn #12 cùng thiết bị đã CANCELLED không chặn.
- #1 thêm 5 ngày (giá 300.000) → 3×300.000 + 2×240.000 = 1.380.000.
- #4 lên 12-28 trùng đơn #5 bắt đầu **đúng** 12-28 → 409; lên 12-27 → 200.
- #9 (init.sql đã gia hạn 2 lần) → 409; #6 sau 2 lần gia hạn trong app → lần 3 bị 409.
- Lịch sử đọc lại sau khi **khởi động lại backend** vẫn còn (lưu trong bảng MySQL `rental_extensions`).

```shell
curl.exe -X POST http://localhost:8080/api/rentals/6/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-24"}'
curl.exe -X POST http://localhost:8080/api/rentals/1/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-28"}'
curl.exe -X POST http://localhost:8080/api/rentals/4/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-28"}'
curl.exe -X POST http://localhost:8080/api/rentals/4/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-27"}'
curl.exe -X POST http://localhost:8080/api/rentals/9/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-30"}'
curl.exe -X POST http://localhost:8080/api/rentals/6/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-25"}'
curl.exe -X POST http://localhost:8080/api/rentals/6/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-25"}'
curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-02-30"}'
curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{"newEndDate":"26-12-27"}'
curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-26"}'
curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{"newEndDate":"2027-01-03"}'
curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{}'
curl.exe -X POST http://localhost:8080/api/rentals/10/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-22"}'
curl.exe -X POST http://localhost:8080/api/rentals/12/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-25"}'
curl.exe -X POST http://localhost:8080/api/rentals/13/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-12"}'
curl.exe -X POST http://localhost:8080/api/rentals/999/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-25"}'
curl.exe -X GET http://localhost:8080/api/rentals/6/extensions
curl.exe -X GET http://localhost:8080/api/rentals/999/extensions
curl.exe -X POST http://localhost:8080/api/rentals/6/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-26"}'
mysql -u root -p -e "SELECT * FROM lenshub_db.rental_extensions"
curl.exe -X GET http://localhost:8080/api/rentals/6/extensions
```

```text
### 4.2 Gia han
> curl.exe -X POST http://localhost:8080/api/rentals/6/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-24"}'
HTTP 200
{"rental": {"id": 6, "status": "PICKED_UP", "startDate": "2026-12-20", "endDate": "2026-12-24", "rentalFee": 360000, "deposit": 500000, "extensionCount": 1, "extensionFee": 240000, "lateFee": 0, "damageFee": 0, "refundAmount": 0, "extraCharge": 0, "returnedDate": null, "device": "5:LENS:120000"}, "history": [{"id": 1, "rentalId": 6, "oldEndDate": "2026-12-22", "newEndDate": "2026-12-24", "addedDays": 2, "fee": 240000, "createdDate": "2026-12-21"}], "fee": 240000}

> curl.exe -X POST http://localhost:8080/api/rentals/1/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-28"}'
HTTP 200
{"rental": {"id": 1, "status": "RESERVED", "startDate": "2026-12-21", "endDate": "2026-12-28", "rentalFee": 900000, "deposit": 1000000, "extensionCount": 1, "extensionFee": 1380000, "lateFee": 0, "damageFee": 0, "refundAmount": 0, "extraCharge": 0, "returnedDate": null, "device": "1:CAMERA:300000"}, "history": [{"id": 2, "rentalId": 1, "oldEndDate": "2026-12-23", "newEndDate": "2026-12-28", "addedDays": 5, "fee": 1380000, "createdDate": "2026-12-21"}], "fee": 1380000}

> curl.exe -X POST http://localhost:8080/api/rentals/4/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-28"}'
HTTP 409
{"error": "Device is booked by another rental in the added days"}

> curl.exe -X POST http://localhost:8080/api/rentals/4/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-27"}'
HTTP 200
{"rental": {"id": 4, "status": "RESERVED", "startDate": "2026-12-23", "endDate": "2026-12-27", "rentalFee": 450000, "deposit": 600000, "extensionCount": 1, "extensionFee": 300000, "lateFee": 0, "damageFee": 0, "refundAmount": 0, "extraCharge": 0, "returnedDate": null, "device": "4:LENS:150000"}, "history": [{"id": 3, "rentalId": 4, "oldEndDate": "2026-12-25", "newEndDate": "2026-12-27", "addedDays": 2, "fee": 300000, "createdDate": "2026-12-21"}], "fee": 300000}

> curl.exe -X POST http://localhost:8080/api/rentals/9/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-30"}'
HTTP 409
{"error": "A rental can be extended at most 2 times"}

> curl.exe -X POST http://localhost:8080/api/rentals/6/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-25"}'
HTTP 200
{"rental": {"id": 6, "status": "PICKED_UP", "startDate": "2026-12-20", "endDate": "2026-12-25", "rentalFee": 360000, "deposit": 500000, "extensionCount": 2, "extensionFee": 360000, "lateFee": 0, "damageFee": 0, "refundAmount": 0, "extraCharge": 0, "returnedDate": null, "device": "5:LENS:120000"}, "history": [{"id": 1, "rentalId": 6, "oldEndDate": "2026-12-22", "newEndDate": "2026-12-24", "addedDays": 2, "fee": 240000, "createdDate": "2026-12-21"}, {"id": 4, "rentalId": 6, "oldEndDate": "2026-12-24", "newEndDate": "2026-12-25", "addedDays": 1, "fee": 120000, "createdDate": "2026-12-21"}], "fee": 120000}

> curl.exe -X POST http://localhost:8080/api/rentals/6/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-25"}'
HTTP 400
{"error": "newEndDate must be after the current endDate 2026-12-25"}

> curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-02-30"}'
HTTP 400
{"error": "newEndDate is not a valid calendar date"}

> curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{"newEndDate":"26-12-27"}'
HTTP 400
{"error": "newEndDate must be a valid YYYY-MM-DD date"}

> curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-26"}'
HTTP 400
{"error": "newEndDate must be after the current endDate 2026-12-26"}

> curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{"newEndDate":"2027-01-03"}'
HTTP 400
{"error": "One extension adds at most 7 days"}

> curl.exe -X POST http://localhost:8080/api/rentals/2/extend -H "Content-Type: application/json" -d '{}'
HTTP 400
{"error": "newEndDate must be a valid YYYY-MM-DD date"}

> curl.exe -X POST http://localhost:8080/api/rentals/10/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-22"}'
HTTP 409
{"error": "Rental is overdue and cannot be extended"}

> curl.exe -X POST http://localhost:8080/api/rentals/12/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-25"}'
HTTP 409
{"error": "Only RESERVED or PICKED_UP rentals can be extended"}

> curl.exe -X POST http://localhost:8080/api/rentals/13/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-12"}'
HTTP 409
{"error": "Only RESERVED or PICKED_UP rentals can be extended"}

> curl.exe -X POST http://localhost:8080/api/rentals/999/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-25"}'
HTTP 404
{"error": "Rental not found"}

> curl.exe -X GET http://localhost:8080/api/rentals/6/extensions
HTTP 200
{"rental": {"id": 6, "status": "PICKED_UP", "startDate": "2026-12-20", "endDate": "2026-12-25", "rentalFee": 360000, "deposit": 500000, "extensionCount": 2, "extensionFee": 360000, "lateFee": 0, "damageFee": 0, "refundAmount": 0, "extraCharge": 0, "returnedDate": null, "device": "5:LENS:120000"}, "history": [{"id": 1, "rentalId": 6, "oldEndDate": "2026-12-22", "newEndDate": "2026-12-24", "addedDays": 2, "fee": 240000, "createdDate": "2026-12-21"}, {"id": 4, "rentalId": 6, "oldEndDate": "2026-12-24", "newEndDate": "2026-12-25", "addedDays": 1, "fee": 120000, "createdDate": "2026-12-21"}]}

> curl.exe -X GET http://localhost:8080/api/rentals/999/extensions
HTTP 404
{"error": "Rental not found"}

> curl.exe -X POST http://localhost:8080/api/rentals/6/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-26"}'
HTTP 409
{"error": "A rental can be extended at most 2 times"}

### MySQL: bang rental_extensions
> mysql -u root -p -e "SELECT * FROM lenshub_db.rental_extensions"
+----+------------+--------------+---------+--------------+--------------+-----------+
| id | added_days | created_date | fee     | new_end_date | old_end_date | rental_id |
+----+------------+--------------+---------+--------------+--------------+-----------+
|  1 |          2 | 2026-12-21   |  240000 | 2026-12-24   | 2026-12-22   |         6 |
|  2 |          5 | 2026-12-21   | 1380000 | 2026-12-28   | 2026-12-23   |         1 |
|  3 |          2 | 2026-12-21   |  300000 | 2026-12-27   | 2026-12-25   |         4 |
|  4 |          1 | 2026-12-21   |  120000 | 2026-12-25   | 2026-12-24   |         6 |
+----+------------+--------------+---------+--------------+--------------+-----------+
### Sau khi khoi dong lai backend
> curl.exe -X GET http://localhost:8080/api/rentals/6/extensions
HTTP 200
{"history": [{"id": 1, "rentalId": 6, "oldEndDate": "2026-12-22", "newEndDate": "2026-12-24", "addedDays": 2, "fee": 240000, "createdDate": "2026-12-21"}, {"id": 4, "rentalId": 6, "oldEndDate": "2026-12-24", "newEndDate": "2026-12-25", "addedDays": 1, "fee": 120000, "createdDate": "2026-12-21"}], "rental": {"id": 6, "status": "PICKED_UP", "startDate": "2026-12-20", "endDate": "2026-12-25", "rentalFee": 360000, "deposit": 500000, "extensionCount": 2, "extensionFee": 360000, "lateFee": 0, "damageFee": 0, "refundAmount": 0, "extraCharge": 0, "returnedDate": null, "device": "5:LENS:120000"}}
```

Giao diện: mở đơn #6 → nhập ngày 2026-12-24 → **Gia hạn** → "Đã gia hạn đến 2026-12-24, phí lần này 240.000 VND",
bảng Lịch sử gia hạn có 1 dòng; bấm F5, mở lại **Lịch sử** đơn #6 → dòng lịch sử vẫn còn.

---

## 4. Bằng chứng chạy thật – mục 4.3 (Trả máy và báo cáo)

Nạp lại `init.sql` trước khi chạy. Ghi chú các ca:
- #10 trễ 2 ngày (giá 300.000, cọc 1.000.000) + hư hỏng 100.000 → lateFee 300.000, hoàn 600.000.
- #11 trễ 5 ngày (giá 350.000, cọc 1.200.000) → 175.000×2 + 350.000×3 = 1.400.000 → **trần cọc** 1.200.000;
  thêm hư hỏng 200.000 → refund 0, **extraCharge 200.000**.
- Ca bổ sung trễ 3 ngày chưa chạm trần: đơn thử chèn vào MySQL (thiết bị 3, giá 250.000, cọc 800.000, kết thúc 12-18)
  → 125.000 + 125.000 + 250.000 = 500.000, hoàn 300.000.
- **Trả sớm** (quyết định spec §6.1): #7 kết thúc 12-23, trả 12-21 → lateFee 0, hoàn đủ cọc 400.000, rentalFee giữ 600.000;
  sau đó tạo được đơn mới cho thiết bị 6 ngày 12-22 → 12-23 (thiết bị đã được giải phóng).
- Báo cáo 12-01 → 12-31 trước khi trả: 5 đơn, 3 trễ (#14, #15, #17), 60%, doanh thu 4.280.000
  (= 3.290.000 tiền thuê + 120.000 gia hạn + 790.000 phí trễ + 80.000 hư hỏng).
- Báo cáo 12-21 → 12-21 sau khi trả #6, #7, #10, #11: 4 đơn, 2 trễ, 50%, 5.710.000; cả tháng: 9 đơn, 5 trễ, 56% (5/9 = 55,6%), 9.990.000.

```shell
curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-01&to=2026-12-31
curl.exe -X POST http://localhost:8080/api/rentals/3/return -H "Content-Type: application/json" -d '{"damageFee":-1}'
curl.exe -X POST http://localhost:8080/api/rentals/3/return -H "Content-Type: application/json" -d '{"damageFee":"abc"}'
curl.exe -X POST http://localhost:8080/api/rentals/3/return -H "Content-Type: application/json" -d '{"damageFee":1.5}'
curl.exe -X POST http://localhost:8080/api/rentals/3/return -H "Content-Type: application/json" -d '{"damageFee":"100000"}'
curl.exe -X POST http://localhost:8080/api/rentals/2/return -H "Content-Type: application/json" -d '{}'
curl.exe -X POST http://localhost:8080/api/rentals/12/return -H "Content-Type: application/json" -d '{}'
curl.exe -X POST http://localhost:8080/api/rentals/999/return -H "Content-Type: application/json" -d '{}'
curl.exe -X POST http://localhost:8080/api/rentals/10/return -H "Content-Type: application/json" -d '{"damageFee":100000}'
curl.exe -X POST http://localhost:8080/api/rentals/11/return -H "Content-Type: application/json" -d '{"damageFee":200000}'
curl.exe -X POST http://localhost:8080/api/rentals/7/return -H "Content-Type: application/json" -d '{}'
curl.exe -X POST http://localhost:8080/api/rentals/6/return
curl.exe -X POST http://localhost:8080/api/rentals/10/pickup
curl.exe -X POST http://localhost:8080/api/rentals/10/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-22"}'
curl.exe -X POST http://localhost:8080/api/rentals/10/return -H "Content-Type: application/json" -d '{}'
curl.exe -X POST http://localhost:8080/api/rentals -H "Content-Type: application/json" -d '{"deviceId":6,"customerName":"Early Return Check","startDate":"2026-12-22","endDate":"2026-12-23"}'
curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-21&to=2026-12-21
curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-01&to=2026-12-31
curl.exe -X GET http://localhost:8080/api/reports/returns?from=2027-01-01&to=2027-01-31
curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-01
curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-13-01&to=2026-12-31
curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-31&to=2026-12-01
mysql -u root -p -e "INSERT INTO lenshub_db.rentals (device_id, customer_name, start_date, end_date, rental_fee, deposit, status) VALUES (3, 'Late Three Days', '2026-12-15', '2026-12-18', 1000000, 800000, 'PICKED_UP')"
curl.exe -X POST http://localhost:8080/api/rentals/22/return -H "Content-Type: application/json" -d '{}'
```

```text
### 4.3 Bao cao truoc khi tra
> curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-01&to=2026-12-31
HTTP 200
{"from": "2026-12-01", "to": "2026-12-31", "returnedCount": 5, "lateCount": 3, "lateRate": 60, "revenue": 4280000, "rentals": [13, 14, 15, 16, 17]}

### 4.3 Tra may
> curl.exe -X POST http://localhost:8080/api/rentals/3/return -H "Content-Type: application/json" -d '{"damageFee":-1}'
HTTP 400
{"error": "damageFee must be a whole number >= 0"}

> curl.exe -X POST http://localhost:8080/api/rentals/3/return -H "Content-Type: application/json" -d '{"damageFee":"abc"}'
HTTP 400
{"error": "damageFee must be a whole number >= 0"}

> curl.exe -X POST http://localhost:8080/api/rentals/3/return -H "Content-Type: application/json" -d '{"damageFee":1.5}'
HTTP 400
{"error": "damageFee must be a whole number >= 0"}

> curl.exe -X POST http://localhost:8080/api/rentals/3/return -H "Content-Type: application/json" -d '{"damageFee":"100000"}'
HTTP 400
{"error": "damageFee must be a whole number >= 0"}

> curl.exe -X POST http://localhost:8080/api/rentals/2/return -H "Content-Type: application/json" -d '{}'
HTTP 409
{"error": "Only PICKED_UP rentals can be returned"}

> curl.exe -X POST http://localhost:8080/api/rentals/12/return -H "Content-Type: application/json" -d '{}'
HTTP 409
{"error": "Only PICKED_UP rentals can be returned"}

> curl.exe -X POST http://localhost:8080/api/rentals/999/return -H "Content-Type: application/json" -d '{}'
HTTP 404
{"error": "Rental not found"}

> curl.exe -X POST http://localhost:8080/api/rentals/10/return -H "Content-Type: application/json" -d '{"damageFee":100000}'
HTTP 200
{"rental": {"id": 10, "status": "RETURNED", "startDate": "2026-12-16", "endDate": "2026-12-19", "rentalFee": 1200000, "deposit": 1000000, "extensionCount": 0, "extensionFee": 0, "lateFee": 300000, "damageFee": 100000, "refundAmount": 600000, "extraCharge": 0, "returnedDate": "2026-12-21", "device": "1:CAMERA:300000"}}

> curl.exe -X POST http://localhost:8080/api/rentals/11/return -H "Content-Type: application/json" -d '{"damageFee":200000}'
HTTP 200
{"rental": {"id": 11, "status": "RETURNED", "startDate": "2026-12-12", "endDate": "2026-12-16", "rentalFee": 1750000, "deposit": 1200000, "extensionCount": 0, "extensionFee": 0, "lateFee": 1200000, "damageFee": 200000, "refundAmount": 0, "extraCharge": 200000, "returnedDate": "2026-12-21", "device": "2:CAMERA:350000"}}

> curl.exe -X POST http://localhost:8080/api/rentals/7/return -H "Content-Type: application/json" -d '{}'
HTTP 200
{"rental": {"id": 7, "status": "RETURNED", "startDate": "2026-12-18", "endDate": "2026-12-23", "rentalFee": 600000, "deposit": 400000, "extensionCount": 0, "extensionFee": 0, "lateFee": 0, "damageFee": 0, "refundAmount": 400000, "extraCharge": 0, "returnedDate": "2026-12-21", "device": "6:LENS:100000"}}

> curl.exe -X POST http://localhost:8080/api/rentals/6/return
HTTP 200
{"rental": {"id": 6, "status": "RETURNED", "startDate": "2026-12-20", "endDate": "2026-12-22", "rentalFee": 360000, "deposit": 500000, "extensionCount": 0, "extensionFee": 0, "lateFee": 0, "damageFee": 0, "refundAmount": 500000, "extraCharge": 0, "returnedDate": "2026-12-21", "device": "5:LENS:120000"}}

### Sau RETURNED
> curl.exe -X POST http://localhost:8080/api/rentals/10/pickup
HTTP 409
{"error": "Only RESERVED rentals can be picked up"}

> curl.exe -X POST http://localhost:8080/api/rentals/10/extend -H "Content-Type: application/json" -d '{"newEndDate":"2026-12-22"}'
HTTP 409
{"error": "Only RESERVED or PICKED_UP rentals can be extended"}

> curl.exe -X POST http://localhost:8080/api/rentals/10/return -H "Content-Type: application/json" -d '{}'
HTTP 409
{"error": "Only PICKED_UP rentals can be returned"}

### Tra som: thiet bi 6 duoc giai phong cho ngay 22-23
> curl.exe -X POST http://localhost:8080/api/rentals -H "Content-Type: application/json" -d '{"deviceId":6,"customerName":"Early Return Check","startDate":"2026-12-22","endDate":"2026-12-23"}'
HTTP 201
{"rental": {"id": 21, "status": "RESERVED", "startDate": "2026-12-22", "endDate": "2026-12-23", "rentalFee": 200000, "deposit": 400000, "extensionCount": 0, "extensionFee": 0, "lateFee": 0, "damageFee": 0, "refundAmount": 0, "extraCharge": 0, "returnedDate": null, "device": "6:LENS:100000"}}

### 4.3 Bao cao
> curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-21&to=2026-12-21
HTTP 200
{"from": "2026-12-21", "to": "2026-12-21", "returnedCount": 4, "lateCount": 2, "lateRate": 50, "revenue": 5710000, "rentals": [6, 7, 10, 11]}

> curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-01&to=2026-12-31
HTTP 200
{"from": "2026-12-01", "to": "2026-12-31", "returnedCount": 9, "lateCount": 5, "lateRate": 56, "revenue": 9990000, "rentals": [6, 7, 10, 11, 13, 14, 15, 16, 17]}

> curl.exe -X GET http://localhost:8080/api/reports/returns?from=2027-01-01&to=2027-01-31
HTTP 200
{"from": "2027-01-01", "to": "2027-01-31", "returnedCount": 0, "lateCount": 0, "lateRate": 0, "revenue": 0, "rentals": []}

> curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-01
HTTP 400
{"error": "to must be a valid YYYY-MM-DD date"}

> curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-13-01&to=2026-12-31
HTTP 400
{"error": "from is not a valid calendar date"}

> curl.exe -X GET http://localhost:8080/api/reports/returns?from=2026-12-31&to=2026-12-01
HTTP 400
{"error": "from must not be after to"}

### Ca bo sung: tre 3 ngay, chua cham tran (don thu chen vao MySQL)
> mysql -u root -p -e "INSERT INTO lenshub_db.rentals (device_id, customer_name, start_date, end_date, rental_fee, deposit, status) VALUES (3, 'Late Three Days', '2026-12-15', '2026-12-18', 1000000, 800000, 'PICKED_UP')"
new id = 22
> curl.exe -X POST http://localhost:8080/api/rentals/22/return -H "Content-Type: application/json" -d '{}'
HTTP 200
{"rental": {"id": 22, "status": "RETURNED", "startDate": "2026-12-15", "endDate": "2026-12-18", "rentalFee": 1000000, "deposit": 800000, "extensionCount": 0, "extensionFee": 0, "lateFee": 500000, "damageFee": 0, "refundAmount": 300000, "extraCharge": 0, "returnedDate": "2026-12-21", "device": "3:CAMERA:250000"}}
```

Giao diện: mở đơn #10 → nhập phí hư hỏng `abc` → banner đỏ "damageFee must be a whole number >= 0"; nhập `100000` → "Đã trả máy.
Phí trễ 300.000 VND, phí hư hỏng 100.000 VND, hoàn cọc 600.000 VND, thu thêm 0 VND". Khung Báo cáo: chỉ nhập Từ ngày → banner đỏ
"to must be a valid YYYY-MM-DD date"; nhập 2026-12-01 → 2026-12-31 → 6 đơn, 4 trễ, 67%, 5.880.000 VND.
Console trình duyệt: không có lỗi JavaScript; chỉ có dòng "Failed to load resource 400/409" do trình duyệt tự ghi cho các request lỗi cố ý thử.

---

## 5. Phản biện mã agent – mục 4.4 (`sample-agent.diff`)

| STT | Đoạn mã lỗi | Hậu quả khi chạy thật (ví dụ bằng dữ liệu mẫu) | Cách sửa đúng |
| --- | ----------- | ---------------------------------------------- | ------------- |
| 1   | `extendRental`: `if (rental.getExtensionCount() > MAX_EXTENSION_COUNT)` | So sánh `>` nên đơn đã gia hạn **2** lần vẫn qua (2 > 2 là sai) → cho gia hạn lần 3, vi phạm "tối đa 2 lần". VD đơn **#9** (`extension_count = 2`): `POST /api/rentals/9/extend {"newEndDate":"2026-12-30"}` trả 200, endDate thành 12-30, extensionCount 3, cộng thêm 250.000 phí; đúng ra phải 409. | Dùng `>=`: `if (rental.getExtensionCount() >= MAX_EXTENSION_COUNT) throw 409`. (Mã của tôi: `RentalService.extendRental`.) |
| 2   | `extendRental`: `.anyMatch(other -> other.getStartDate().isBefore(newEndDate) && other.getEndDate().isAfter(oldEndDate))` | `isBefore` là so sánh **chặt**, nên đơn khác bắt đầu **đúng** ngày `newEndDate` không bị coi là trùng, trong khi kỳ thuê tính cả hai đầu (chung 1 ngày là trùng). VD đơn **#4** (thiết bị 4, kết thúc 12-25) gia hạn đến **12-28**: đơn **#5** cùng thiết bị RESERVED bắt đầu 12-28 → mã cho 200, thiết bị bị cho 2 khách thuê cùng ngày 12-28; đúng ra phải 409. | Kiểm trùng khoảng ngày được thêm `[oldEndDate+1, newEndDate]` gồm hai đầu bằng hàm có sẵn: `periodsOverlap(oldEndDate.plusDays(1), newEndDate, other.getStartDate(), other.getEndDate())`, tức `!other.getStartDate().isAfter(newEndDate) && !other.getEndDate().isBefore(oldEndDate.plusDays(1))`, loại trừ chính đơn đang gia hạn. |
| 3   | `int fee = addedDays <= FULL_PRICE_ADDED_DAYS ? dailyRate * addedDays : (int) Math.round(dailyRate * 0.8 * addedDays);` | Khi thêm từ 4 ngày, mã tính **80% cho tất cả** các ngày, kể cả 3 ngày đầu (phải 100%) → thu thiếu tiền. VD đơn **#1** (Canon EOS R6, 300.000/ngày) gia hạn 12-23 → 12-28 (5 ngày): mã tính 5×240.000 = **1.200.000**, đúng phải 3×300.000 + 2×240.000 = **1.380.000** (thiếu 180.000). | Tính theo bậc: `fee = min(addedDays,3) × dailyRate + round(max(addedDays−3,0) × dailyRate × 0.8)` (mã của tôi: `RentalService.calculateExtensionFee`). |

Ngoài 3 lỗi nghiệp vụ trên, diff cũng sửa đúng lọc ngày (`!isBefore`) và kiểm ngày bằng `parseStrictDate`, nên không tính là lỗi.

---

## 6. Git, phạm vi sửa và build (mục 4.5)

```text
> git log --oneline
7bf8455 docs: submission with run evidence and review of sample-agent.diff
2454505 fix(ui): sticky status banner and scroll to the selected rental panel
d6e9391 feat(4.3): return with deposit settlement and return report
e9841dd feat(4.2): paid rental extension with persisted history
ebb7258 fix(4.1): inclusive date filter with 400 on invalid date; add category filter and pick-up
41d938b docs: add agent conventions, spec and plan; make gradlew executable
6a6dd0c chore: import original LensHub starter kit (unmodified)

> git diff --stat 6a6dd0c HEAD
 AGENTS.md                                          |  46 +++
 docs/plan.md                                       |  98 ++++++
 docs/spec.md                                       | 135 ++++++++
 lenshub-rental/backend/gradlew                     |   0
 .../com/lenshub/controller/RentalController.java   |  29 +-
 .../com/lenshub/controller/ReportController.java   |  25 ++
 .../java/com/lenshub/dto/ExtendRentalRequest.java  |   8 +
 .../lenshub/exception/GlobalExceptionHandler.java  |   7 +
 .../java/com/lenshub/model/RentalExtension.java    |  52 +++
 .../repository/RentalExtensionRepository.java      |   9 +
 .../com/lenshub/repository/RentalRepository.java   |   3 +
 .../java/com/lenshub/service/RentalService.java    | 176 +++++++++-
 .../java/com/lenshub/service/ReportService.java    |  51 +++
 lenshub-rental/frontend/src/App.jsx                |  65 +++-
 lenshub-rental/frontend/src/api/rentalsApi.js      |  34 +-
 .../frontend/src/components/RentalDetailPanel.jsx  | 148 ++++++++
 .../frontend/src/components/ReturnReport.jsx       |  71 ++++
 lenshub-rental/frontend/src/format.js              |  13 +
 lenshub-rental/frontend/src/styles.css             |   8 +
 submission.md                                      | 377 +++++++++++++++++++--
 20 files changed, 1313 insertions(+), 42 deletions(-)

> git status
On branch main
nothing to commit, working tree clean

> cd lenshub-rental/frontend; npm run build

> lenshub-frontend@1.0.0 build
> vite build

vite v5.4.21 building for production...
transforming...
✓ 35 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.42 kB │ gzip:  0.28 kB
dist/assets/index-DhOiUCxb.css    1.48 kB │ gzip:  0.66 kB
dist/assets/index-DjokLSEc.js   153.86 kB │ gzip: 49.09 kB
✓ built in 1.22s

> git check-ignore -v lenshub-rental/.env lenshub-rental/backend/build lenshub-rental/backend/.gradle lenshub-rental/frontend/node_modules lenshub-rental/frontend/dist
lenshub-rental/.gitignore:1:.env        lenshub-rental/.env
lenshub-rental/.gitignore:4:backend/build/      lenshub-rental/backend/build
lenshub-rental/.gitignore:5:backend/.gradle/    lenshub-rental/backend/.gradle
lenshub-rental/.gitignore:6:frontend/node_modules/      lenshub-rental/frontend/node_modules
lenshub-rental/.gitignore:7:frontend/dist/      lenshub-rental/frontend/dist
```

Nhận xét phạm vi: mọi tệp bị sửa đều nằm trong phạm vi đã ghi ở `AGENTS.md` mục 2.10 (mã nguồn `backend/src`, `frontend/src`, tài liệu `docs/`, `AGENTS.md`, `submission.md`). Không sửa `init.sql`, `sample-agent.diff`, `.env`, `build.gradle`, `package.json`, cấu hình Vite. Riêng `backend/gradlew` chỉ đổi quyền thực thi (0 dòng thay đổi) để `./gradlew` chạy được ngay trên macOS. Commit cuối (cập nhật mục 6 này) chỉ sửa `submission.md`.
