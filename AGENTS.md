# AGENTS.md – Quy ước dự án LensHub Rental (cho coding agent)

Đọc tệp này trước mọi việc. Đặc tả nghiệp vụ: `docs/spec.md`. Kế hoạch theo bước: `docs/plan.md`.

## 1. Cấu trúc và lệnh chạy

| Phần | Thư mục | Lệnh | Cổng |
| --- | --- | --- | --- |
| Backend (Java 17, Spring Boot 3.3, JPA) | `lenshub-rental/backend` | Windows: `.\gradlew.bat bootRun` · macOS: `./gradlew bootRun` — chạy **từ trong** `backend/` để đọc `../.env` | 8080 |
| Frontend (React 18 + Vite 5) | `lenshub-rental/frontend` | `npm install` rồi `npm run dev`; kiểm build: `npm run build` | 5173 |
| CSDL (MySQL 8) | `lenshub-rental/database/init.sql` | Trong `lenshub-rental/`: Windows `Get-Content database/init.sql \| mysql -u root -p` · macOS `mysql -u root -p < database/init.sql` | 3306 |

- Nạp lại dữ liệu mẫu: **dừng backend → chạy init.sql → bật lại backend** (ba lệnh riêng, không gộp một dòng).
- Kiểm backend sống: `curl.exe http://localhost:8080/api/health` phải có `"today":"2026-12-21"`.
- Gọi API trên PowerShell dùng `curl.exe` (không phải alias `curl`), VD:
  `curl.exe -X POST http://localhost:8080/api/rentals/1/extend -H "Content-Type: application/json" -d '{\"newEndDate\":\"2026-12-27\"}'`
- Biên dịch nhanh để kiểm lỗi: `.\gradlew.bat compileJava -q` trong `backend/`.
- Backend cần JDK 17 (toolchain trong `build.gradle`). Nếu máy có nhiều JDK, đặt `JAVA_HOME` trỏ tới JDK 17.
- Lỗi môi trường (Access denied, cổng 8080/5173 bận, gradlew Permission denied trên macOS): xử lý theo Phụ lục 2 của đề; không sửa mã để "chữa" lỗi môi trường.

## 2. Quy tắc bắt buộc

1. **Ngày hiện tại** chỉ lấy từ `RentalService.getToday()` (đọc `LENSHUB_TODAY`). Cấm `LocalDate.now()`, `new Date()` ở backend lẫn frontend để quyết định nghiệp vụ.
2. **Không viết cứng** id, ngày, số tiền của dữ liệu mẫu trong mã. Giảng viên chấm bằng bộ dữ liệu khác; mọi số phải tính từ thiết bị/đơn trong DB.
3. **Không sửa** `database/init.sql`, `sample-agent.diff`, giá trị `LENSHUB_TODAY`. Bảng mới (`rental_extensions`) do JPA tạo (`spring.jpa.hibernate.ddl-auto=update`) để backend chạy được với `init.sql` gốc.
4. **Tiền** là `int`/`long` VND, không dùng `float`/`double` để lưu. Phép nhân phần trăm làm tròn half-up về đồng bằng `Math.round` trên **tổng của từng bậc** (xem spec §2).
5. **Lỗi** luôn ném `ApiException(status, message)` → JSON `{ "error": "..." }`. 400 = dữ liệu sai, 404 = không tìm thấy, 409 = vi phạm trạng thái/quy tắc. Không để lọt 500 (ngày sai phải qua `parseStrictDate`).
6. **Thứ tự kiểm** cho các thao tác trên một đơn: 404 (đơn không tồn tại) → 400 (đầu vào sai) → 409 (trạng thái / quy tắc).
7. **Tên** tệp, lớp, biến, hàm, bảng, cột mới bằng tiếng Anh có nghĩa. Nhãn giao diện bằng tiếng Việt.
8. Logic nghiệp vụ đặt ở `service/`; controller chỉ nhận tham số và trả `Map`/DTO. Thao tác ghi nhiều bảng dùng `@Transactional`.
9. **Không làm hỏng** chức năng có sẵn: `GET /api/devices`, `GET /api/rentals` (sắp xếp id tăng dần, lọc status), `POST /api/rentals` (chặn trùng lịch, rentalFee, deposit).
10. Phạm vi sửa: chỉ `lenshub-rental/backend/src`, `lenshub-rental/frontend/src`, `docs/`, `AGENTS.md`, `submission.md`. Không đổi `build.gradle`, `package.json`, cấu hình Vite nếu không có lý do ghi trong plan.

## 3. Tiết kiệm ngữ cảnh

- **Không đọc / không liệt kê**: `frontend/node_modules/`, `frontend/package-lock.json`, `frontend/dist/`, `backend/build/`, `backend/.gradle/`, `gradle-wrapper.jar`.
- Không đọc `.env` (chứa mật khẩu). Chỉ đọc `.env.example`.
- Log build dài: chỉ lọc dòng lỗi (`grep -iE "error|FAILED"`).

## 4. Định nghĩa "xong" cho mỗi bước

Một bước trong `docs/plan.md` chỉ được đánh dấu xong khi:
1. `gradlew.bat compileJava` không lỗi và backend khởi động được trên `init.sql` vừa nạp lại.
2. Đã chạy **thật** các lệnh `curl` trong mục "Cách kiểm" của bước và kết quả khớp kỳ vọng (mã HTTP + số tiền).
3. `npm run build` trong `frontend/` không lỗi; thao tác trên giao diện không sinh lỗi đỏ trong Console.
4. Commit riêng cho bước đó, message dạng `feat(4.x): ...` / `fix(4.1): ...`. Không commit `.env`, `build/`, `.gradle/`, `node_modules/`, `dist/`.
