# BUG REPORT — ConferenceAI Backend Integration Tests

Báo cáo kết quả chẩn đoán các lỗi phát hiện khi chạy bộ `ConferenceAI.API.IntegrationTests` (54 tests) ở cả hai chế độ DB (`USE_IN_MEMORY_DB=true` và `USE_IN_MEMORY_DB=false` với PostgreSQL 17). Không chỉnh sửa code production.

---

## 1. Giới hạn hạ tầng test với `USE_IN_MEMORY_DB=true` (ĐÃ KHẮC PHỤC)

- **Trạng thái:** **Đã xử lý.**
- **Giải thích:** Trước đây khi chạy với `USE_IN_MEMORY_DB=true`, `CustomWebApplicationFactory` chỉ gỡ `DbContextOptions<ConferenceDbContext>` mà chưa gỡ `IDbContextOptionsConfiguration<ConferenceDbContext>` và các service `Npgsql`, gây xung đột 2 database provider (`500 InternalServerError`).
- **Xử lý:** Đã gỡ toàn bộ `DbContextOptions`, `IDbContextOptionsConfiguration<ConferenceDbContext>`, service `Npgsql`, dùng internal service provider riêng cho EF InMemory và gọi `EnsureCreated()` + seed role `Author` trong `CreateHost`. Toàn bộ **12 test từng gắn `[PostgresOnly]` nay đều chạy và PASS trên cả InMemory (0 skip) lẫn PostgreSQL**.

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

6. **`DocumentsController` đổi mã lỗi truy cập trái phép từ `404 NotFound` sang `403 Forbidden`:**
   - **Mức độ:** Thông tin (Info)
   - **Hiện tượng:** Khi user A gọi `GET` hoặc `DELETE` `/api/documents/{documentId}` của user B, API trả về `403 Forbidden` (`DocumentsController.cs:82-92`, `118-127`) thay vì `404 NotFound` như trước, nên có thể làm lộ sự tồn tại của `documentId`.
   - **Ghi chú:** Đã cập nhật `Document_Idor_UserACannotDownloadOrDeleteUserBDocument` kiểm tra `403 Forbidden` và giữ đối chứng owner GET `200` trước/sau khi bị gọi DELETE.

7. **Cảnh báo lỗ hổng bảo mật NuGet `Microsoft.Extensions.Identity.Core 10.0.4`:**
   - **Mức độ:** Cao (High)
   - **Chi tiết (phát hiện khi build Docker BE):**
     - `NU1903` (High): `https://github.com/advisories/GHSA-fq9x-gv3c-8fxr`
     - `NU1902` (Moderate): `https://github.com/advisories/GHSA-47j5-f64q-w7xc`
   - **Dự án bị ảnh hưởng:** `ConferenceAI.Utilities`, `ConferenceAI.Core.Application`, `ConferenceAI.Core.Infrastructure`.
   - **Đề xuất:** Nâng `Microsoft.Extensions.Identity.Core` lên bản vá mới nhất (chưa sửa `.csproj` trong task này).

---

## 3. Lỗi payload test đã sửa (Pass trên PostgreSQL)

- `ConferencesIntegrationTests.Deadlines_CreateAndGet_ReturnsOk`: Đã sửa field `title` -> `name` theo đúng `CreateDeadlineDto`, hiện **PASS** trên PostgreSQL.
