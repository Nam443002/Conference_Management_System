# BUG REPORT — ConferenceAI Backend Integration Tests

Báo cáo tổng hợp lỗi, rủi ro bảo mật và hành vi cần BE xác nhận phát hiện qua bộ test tự động (`ConferenceAI.Domain.Tests`, `Application.Tests`, `Infrastructure.Tests`, `API.IntegrationTests`) trên cả hai chế độ DB (`USE_IN_MEMORY_DB=true` và PostgreSQL 17). **Không chỉnh sửa code production.**

---

## 1. Mức độ Cao (High)

1. **`POST /api/papers` chấp nhận gắn `DocumentId` của người dùng khác (`#8` — Còn mở, cần BE xác nhận)**
   - **Test:** `PapersIntegrationTests.SubmitPaper_AttachingAnotherUsersDocumentId_CurrentlyAcceptedAndExposesDocument`
   - **Hiện tượng & hậu quả:** `PaperService.SubmitPaperAsync` (`PaperService.cs:156-209`) không kiểm tra quyền sở hữu `dto.DocumentId`. Author khác có thể gắn `documentId` của nạn nhân vào bài báo của mình (`200 OK`), dẫn tới **đọc được file PDF của người khác qua `DocumentAccessService`** (`Organizer` của hội thảo kẻ tấn công gọi `GET /api/documents/{documentId}` trả `200 OK`).
   - **Bước tái hiện:** Victim upload PDF (`docV`) → Attacker gọi `POST /api/papers` với `documentId = docV` → Organizer hội thảo kẻ tấn công gọi `GET /api/documents/{docV}` trả `200 OK`.

2. **Double-blind rò rỉ danh tính qua `Versions[].FileName` và `SubmissionNotes` (`#12` — Còn mở, cần BE xác nhận)**
   - **Test:** `ReviewsIntegrationTests.DoubleBlind_FileNameAndSubmissionNotesWithAuthorIdentity_CurrentlyLeakedToReviewer`
   - **Hiện tượng:** `PaperService.MapToPaperDto` (`PaperService.cs:553-566`) trả nguyên `FileName` và `SubmissionNotes` cho Reviewer không che/lọc. Nếu tác giả ghi tên/đơn vị trong tên file hoặc ghi chú, danh tính bị lộ trực tiếp trong JSON response.
   - **Ghi chú test:** Phải đảo assertion từ `Contains` sang `DoesNotContain` khi BE sửa.

3. **Cảnh báo lỗ hổng bảo mật NuGet `Microsoft.Extensions.Identity.Core 10.0.4` (`#7` — Còn mở)**
   - **Chi tiết (phát hiện khi build Docker BE):**
     - `NU1903` (High): `https://github.com/advisories/GHSA-fq9x-gv3c-8fxr`
     - `NU1902` (Moderate): `https://github.com/advisories/GHSA-47j5-f64q-w7xc`
   - **Dự án bị ảnh hưởng:** `ConferenceAI.Utilities`, `ConferenceAI.Core.Application`, `ConferenceAI.Core.Infrastructure`.
   - **Đề xuất:** Nâng `Microsoft.Extensions.Identity.Core` lên bản vá mới nhất (chưa sửa `.csproj`).

---

## 2. Mức độ Trung bình (Medium)

4. **`OllamaDocumentAnalyzer` nối trực tiếp hướng dẫn và nội dung tài liệu vào cùng chuỗi `prompt` (`BUG-PROMPT-INJECTION` / `#3` — Còn mở)**
   - **Test:** `OllamaDocumentAnalyzerEdgeTests.AnalyzeAsync_DocumentWithFakeDelimiter_IsConcatenatedWithoutEscaping`
   - **Hiện tượng:** `BuildChunkPrompt` (`OllamaDocumentAnalyzer.cs:442-464`, commit cuối `64e5bf6`) vẫn nối thẳng `NỘI DUNG:\n{{text}}` vào 1 trường `"prompt"`, chưa tách `system` role hay escape delimiter.
   - **Ghi chú test:** Sẽ phải đảo kỳ vọng khi BE sửa.

5. **`POST /api/documents` chấp nhận file bắt đầu bằng `%PDF-` nhưng nội dung rác (`#2` — Còn mở)**
   - **Test:** `DocumentsIntegrationTests.UploadDocument_PdfMagicBytesWithGarbageBody_ReturnsCreated`
   - **Hiện tượng:** `LocalFileStorageService.EnsurePdfSignatureAsync` (`LocalFileStorageService.cs:266-285`, commit cuối `64e5bf6`) chỉ kiểm tra 5 byte đầu `%PDF-`, trả `201 Created` với file không có cấu trúc PDF hợp lệ / `%%EOF`.

6. **`POST /api/papers` chấp nhận `DocumentId` không tồn tại (`#9` — Còn mở, cần BE xác nhận)**
   - **Test:** `PapersIntegrationTests.SubmitPaper_NonExistentDocumentId_CurrentlyAccepted`
   - **Hiện tượng:** Truyền `DocumentId = Guid.NewGuid()` (không có trong storage) vẫn trả `200 OK` và lưu vào `Papers` / `PaperVersions`.

7. **`POST /api/papers/{id}/decision` cho phép ghi đè `Accepted` thành `Rejected` (`#10` — Còn mở, cần BE xác nhận)**
   - **Test:** `PapersIntegrationTests.MakeDecision_OverwritingAcceptedWithRejected_CurrentlyAllowedAndAppendsDecision`
   - **Hiện tượng:** `PaperService.MakeDecisionAsync` (`PaperService.cs:387`) chỉ chặn trạng thái `Withdrawn`. Gọi `Reject` trên bài `Accepted` vẫn trả `200 OK`, đổi trạng thái thành `Rejected` và nối thêm bản ghi thứ 2 vào `Decisions`.

8. **`POST /api/reviews/assignments` không kiểm tra xung đột lợi ích với đồng tác giả hoặc cùng đơn vị (`#13` — Còn mở, cần BE xác nhận)**
   - **Test:** `ReviewsIntegrationTests.AssignReviewer_CoAuthorAndSameOrganization_CurrentlyAllowed`
   - **Hiện tượng:** `ReviewService.AssignReviewerAsync` (`ReviewService.cs:138-139`) chỉ chặn `SubmittedByUserId == ReviewerId`. Đồng tác giả trong `paper.Authors` và reviewer cùng `Organization` vẫn được phân công (`200 OK`).

9. **`POST /api/reviews/assignments` cho phép phân công trên bài `Withdrawn`/`Rejected`/`Accepted` (`#14` — Còn mở, cần BE xác nhận)**
   - **Test:** `ReviewsIntegrationTests.AssignReviewer_OnWithdrawnRejectedAndAcceptedPapers_CurrentlyAllowed`
   - **Hiện tượng:** Không kiểm tra `Paper.Status` trước khi tạo `ReviewAssignment`.

10. **`GET /api/reports/summary?conferenceId=` với Organizer hội thảo khác trả `200 OK` rỗng và lộ `TotalReviewers` toàn hệ thống (`#15` — Còn mở, cần BE xác nhận)**
    - **Test:** `ReportsIntegrationTests.GetSummary_OrganizerQueryingOtherConference_ReturnsOkWithEmptyStatsAndGlobalReviewerCount`
    - **Hiện tượng:** `ReportService.GetSummaryAsync` (`ReportService.cs:38-41, 132-136`) lọc `CreatedBy == currentUserId` thay vì trả `403 Forbidden`, và `TotalReviewers` luôn đếm toàn hệ thống.

---

## 3. Mức độ Thấp (Low)

11. **Lệch giới hạn upload giữa FE (20MB) và BE (25MB) (`#4` — Còn mở)**
    - **Chi tiết:** `FE/src/pages/views/AuthorCreateSubmissionView.tsx:227` ghi `20 MB`; `BE/Services/Core/ConferenceAI.Core.API/appsettings.json:14`, `appsettings.Development.example.json:16`, `FileStorageOptions.cs:9` đặt `26214400` (25 MB).

12. **`POST /api/papers` với `Title` > 500 ký tự trả `500 InternalServerError` trên PostgreSQL (`#11` — Còn mở, cần BE xác nhận)**
    - **Test:** `PapersIntegrationTests.SubmitPaper_TitleExceeds500Chars_ReturnsInternalServerErrorOnPostgres` (`[PostgresOnlyFact]` vì EF InMemory không enforce `HasMaxLength(500)`).

13. **`POST /api/reviews/assignments` không giới hạn số bài mỗi reviewer (`#16` — Còn mở, cần BE xác nhận)**
    - **Test:** `ReviewsIntegrationTests.AssignReviewer_NoMaxAssignmentsLimitPerReviewer_CurrentlyAllowsManyPapers` (6 bài liên tiếp cho 1 reviewer đều trả `200 OK`).

14. **`POST /api/reviews/assignments` và `submit` chấp nhận `DueDate` quá khứ (`#17` — Còn mở, cần BE xác nhận)**
    - **Test:** `ReviewsIntegrationTests.AssignReviewerAndSubmit_WhenDueDateAlreadyPassed_CurrentlyAllowed`.

---

## 4. Thông tin / Thiết kế cần BE xác nhận (Info)

15. **Đăng ký trùng email có 2 nhánh trạng thái (`#1` — Đã làm rõ thiết kế)**
    - **Chi tiết (`IdentityService.cs:76-90`):** `PendingVerification` → `200 OK` (không tạo user trùng, gửi lại OTP); `Active` → `400 BadRequest` (`EMAIL_EXISTS`).
    - **Test:** `AuthIntegrationTests.Register_DuplicateEmail_ReturnsOkWithoutCreatingDuplicateUser`, `Register_DuplicateEmailWhenUserIsActive_ReturnsBadRequestWithEmailExists`.

16. **`DocumentsController` đổi mã lỗi truy cập trái phép từ `404` sang `403` (`#6` — Đã ghi nhận)**
    - **Chi tiết:** `GET`/`DELETE /api/documents/{documentId}` của người khác trả `403 Forbidden` (`DocumentsController.cs:82-92, 118-127`), có thể làm lộ sự tồn tại của `documentId`.

17. **`POST /api/reviews/assignments/{id}/submit` ghi đè bản ghi `Review` cũ sau khi `Completed` (`#18` — Đã ghi nhận)**
    - **Chi tiết:** `ReviewService.SubmitReviewAsync` (`ReviewService.cs:274-300`) cập nhật trực tiếp `Review` cũ (`Id` giữ nguyên).

18. **Không đồng nhất `PhoneNumber` và format lỗi giữa `Register` và `UpdateProfile` (`#19` — Đã ghi nhận)**
    - **Chi tiết:** `Register` cho phép bỏ trống `PhoneNumber`; `UpdateProfile` bắt buộc có `PhoneNumber` và trả `ValidationProblemDetails` (`errors: { "PhoneNumber": [...] }`) thay vì `ApiResponse<T>` (`errors: ["PHONE_REQUIRED"]`).

---

## 5. Đã khắc phục / Đã xử lý trong hạ tầng test

- **Xung đột dual-provider trên `USE_IN_MEMORY_DB=true`:** Đã khắc phục trong `CustomWebApplicationFactory.cs` (gỡ đầy đủ `IDbContextOptionsConfiguration` & `Npgsql`, dùng internal service provider riêng cho InMemory).
- **Test PDF mã hóa (`#5`):** Đã nâng cấp từ marker `/Encrypt` giả sang PDF 1.4 mã hóa thật chuẩn ISO 32000-1 (`V=1, R=2, 40-bit RC4`) trong `PdfPigTextExtractorEdgeTests.ExtractAsync_RealRc4EncryptedPdf_ThrowsPdfEncryptedUserFriendlyException` (assert `PDF_ENCRYPTED`, `422`).
- **Payload test `Deadlines_CreateAndGet_ReturnsOk`:** Đã sửa `title` → `name` theo `CreateDeadlineDto`.
