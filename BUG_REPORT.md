# BUG REPORT — ConferenceAI Backend Integration Tests

Báo cáo kết quả chẩn đoán các lỗi phát hiện khi chạy bộ `ConferenceAI.API.IntegrationTests` (54 tests) ở cả hai chế độ DB (`USE_IN_MEMORY_DB=true` và `USE_IN_MEMORY_DB=false` với PostgreSQL 17). Không chỉnh sửa code production.

---

## 1. Giới hạn hạ tầng test với `USE_IN_MEMORY_DB=true` (13 test cases)

- **Phân loại:** **Test infrastructure limitation** (giới hạn của EF Core InMemory provider + `Program.cs` bỏ qua `Migrate`/seed trong môi trường `Test`, không phải bug nghiệp vụ trên PostgreSQL thật).
- **Giải thích:** Khi chạy với `USE_IN_MEMORY_DB=true`, các endpoint phụ thuộc vào schema/seed/truy vấn PostgreSQL (`Auth/login`, `Auth/forgot-password`, `Conferences`, `Users`, `AuditLogs`, `ReviewerRequests`) trả về `500 InternalServerError`, trong khi toàn bộ các test này đều **PASS** khi chạy với PostgreSQL thật (`USE_IN_MEMORY_DB=false`).
- **Xử lý:** Đã giữ nguyên toàn bộ test, gắn `[PostgresOnlyFact]` / `[PostgresOnlyTheory]` và `[Trait("Category", "PostgresOnly")]` để tự động skip khi `USE_IN_MEMORY_DB=true` và chạy đầy đủ trên job `test-postgres` (PostgreSQL 17).

---

## 2. Hành vi cần BE xác nhận (phát hiện trên PostgreSQL)

1. **`POST /api/auth/register` trả về `200 OK` khi đăng ký trùng email (`AuthIntegrationTests.Register_DuplicateEmail_ReturnsOkWithoutCreatingDuplicateUser`):**
   - **Mức độ:** Thông tin / Chờ BE xác nhận thiết kế
   - **Kết quả truy vấn DB:** Sau lần gọi thứ 2 với cùng email, số lượng user trong bảng `Users` vẫn là **1** (`Assert.Equal(1, userCount)` PASS — không tạo user trùng).
   - **Nhận định:** Có thể là thiết kế chống dò tài khoản (anti-enumeration), chờ BE xác nhận xem có giữ `200 OK` hay trả `400`/`409`.

2. **`POST /api/documents` chấp nhận file bắt đầu bằng `%PDF-` nhưng nội dung rác (`UploadDocument_PdfMagicBytesWithGarbageBody_ReturnsCreated`):**
   - **Mức độ:** Trung bình (Medium)
   - **Hiện tượng:** File `.pdf` chỉ có header `%PDF-1.4\n` kèm nội dung rác (không có cấu trúc PDF hợp lệ / `%%EOF`) vẫn được chấp nhận và trả về `201 Created`.

3. **`OllamaDocumentAnalyzer` nối trực tiếp hướng dẫn và nội dung tài liệu vào cùng một chuỗi `prompt` (`BUG-PROMPT-INJECTION`):**
   - **Mức độ:** Trung bình (Medium)
   - **Hiện tượng:** Request gửi tới Ollama chỉ có trường `"prompt"` (nối chuỗi hướng dẫn + nội dung PDF), chưa tách biệt `system` role riêng so với dữ liệu người dùng, làm tăng rủi ro prompt injection.
   - **Ghi chú test:** Test `AnalyzeAsync_DocumentWithFakeDelimiter_IsConcatenatedWithoutEscaping` sẽ phải đảo kỳ vọng khi BE sửa bug này.

4. **Lệch giới hạn upload giữa FE (20MB) và BE (25MB):**
   - **Mức độ:** Thấp (Low)
   - **Hiện tượng:** `appsettings.json` đặt `FileStorage:MaxPdfBytes = 26214400` (25MB), trong khi yêu cầu/UI phía FE là 20MB.

5. **Hạn chế test PDF mã hóa:**
   - `PdfPigTextExtractorEdgeTests.ExtractAsync_EncryptedPdfMarker_ThrowsUserFriendlyException` mới kiểm tra bằng marker `/Encrypt` giả trong header PDF, chưa dùng file PDF mã hóa thật.

---

## 3. Lỗi payload test đã sửa (Pass trên PostgreSQL)

- `ConferencesIntegrationTests.Deadlines_CreateAndGet_ReturnsOk`: Đã sửa field `title` -> `name` theo đúng `CreateDeadlineDto`, hiện **PASS** trên PostgreSQL.
