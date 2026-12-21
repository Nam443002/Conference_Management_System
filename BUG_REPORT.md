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

8. **`POST /api/papers` chấp nhận gắn `DocumentId` thuộc về người dùng khác (`PapersIntegrationTests.SubmitPaper_AttachingAnotherUsersDocumentId_CurrentlyAcceptedAndExposesDocument`):**
   - **Mức độ:** Cao (High) — **cần BE xác nhận**
   - **Hiện tượng & hậu quả:** `PaperService.SubmitPaperAsync` (`PaperService.cs:156-209`) không kiểm tra quyền sở hữu `dto.DocumentId`. Author khác có thể gắn `documentId` của nạn nhân vào bài báo của mình (`200 OK`), dẫn tới hậu quả **đọc được file PDF của người khác qua `DocumentAccessService`** (`Organizer` hội thảo kẻ tấn công gọi `GET /api/documents/{documentId}` trả `200 OK`).
   - **Bước tái hiện:** Victim upload PDF (`docV`) → Attacker gọi `POST /api/papers` với `documentId = docV` → Organizer của hội thảo kẻ tấn công gọi `GET /api/documents/{docV}` trả `200 OK`.

9. **`POST /api/papers` chấp nhận `DocumentId` không tồn tại (`PapersIntegrationTests.SubmitPaper_NonExistentDocumentId_CurrentlyAccepted`):**
   - **Mức độ:** Trung bình (Medium) — **cần BE xác nhận**
   - **Hiện tượng:** Truyền `DocumentId = Guid.NewGuid()` (không tồn tại trong storage) vẫn trả `200 OK` và lưu nguyên `DocumentId` giả vào bảng `Papers` và `PaperVersions`.

10. **`POST /api/papers/{id}/decision` cho phép ghi đè `Accepted` thành `Rejected` (`PapersIntegrationTests.MakeDecision_OverwritingAcceptedWithRejected_CurrentlyAllowedAndAppendsDecision`):**
    - **Mức độ:** Trung bình (Medium) — **cần BE xác nhận**
    - **Hiện tượng:** `PaperService.MakeDecisionAsync` (`PaperService.cs:387`) chỉ chặn trạng thái `Withdrawn`. Gọi decision `Reject` trên bài đã `Accepted` vẫn trả `200 OK`, đổi trạng thái thành `Rejected` và nối thêm bản ghi thứ 2 vào `Decisions` (`Decisions.Count == 2`).

11. **`POST /api/papers` với `Title` vượt quá 500 ký tự trả `500 InternalServerError` trên PostgreSQL (`PapersIntegrationTests.SubmitPaper_TitleExceeds500Chars_ReturnsInternalServerErrorOnPostgres`):**
    - **Mức độ:** Thấp (Low) — **cần BE xác nhận**
    - **Hiện tượng:** `CreatePaperDto` và `PaperService` chưa validate độ dài tối đa trước khi ghi DB; khi `Title` dài 501 ký tự, PostgreSQL ném lỗi cột `character varying(500)` và middleware trả `500 InternalServerError`.
    - **Ghi chú test:** Đánh dấu `[PostgresOnlyFact]` vì EF Core InMemory không enforce `HasMaxLength(500)`.

12. **Double-blind rò rỉ danh tính qua `Versions[].FileName` và `SubmissionNotes` (`ReviewsIntegrationTests.DoubleBlind_FileNameAndSubmissionNotesWithAuthorIdentity_CurrentlyLeakedToReviewer`):**
    - **Mức độ:** Cao (High) — **cần BE xác nhận**
    - **Hiện tượng:** `PaperService.MapToPaperDto` (`PaperService.cs:553-566`) trả nguyên `FileName` và `SubmissionNotes` cho Reviewer không che/lọc. Nếu tác giả đặt tên file hoặc ghi chú chứa tên/đơn vị của mình, danh tính bị lộ trực tiếp trong JSON response.
    - **Ghi chú test:** Khi BE che/sanitized các field này cho Reviewer, test trên sẽ phải đảo assertion từ `Contains` sang `DoesNotContain`.

13. **`POST /api/reviews/assignments` không kiểm tra xung đột lợi ích với đồng tác giả hoặc cùng đơn vị (`ReviewsIntegrationTests.AssignReviewer_CoAuthorAndSameOrganization_CurrentlyAllowed`):**
    - **Mức độ:** Trung bình (Medium) — **cần BE xác nhận**
    - **Hiện tượng:** `ReviewService.AssignReviewerAsync` (`ReviewService.cs:138-139`) chỉ chặn `paper.SubmittedByUserId == dto.ReviewerId`. Đồng tác giả (email nằm trong `paper.Authors`) và reviewer cùng `Organization` với tác giả vẫn được phân công (`200 OK`).

14. **`POST /api/reviews/assignments` cho phép phân công trên bài `Withdrawn`/`Rejected`/`Accepted` (`ReviewsIntegrationTests.AssignReviewer_OnWithdrawnRejectedAndAcceptedPapers_CurrentlyAllowed`):**
    - **Mức độ:** Trung bình (Medium) — **cần BE xác nhận**
    - **Hiện tượng:** Service không kiểm tra trạng thái `Paper.Status` trước khi tạo `ReviewAssignment`, nên vẫn tạo được phân công mới (`200 OK`, `Assigned`) cho bài đã rút, bị từ chối hoặc đã chấp nhận.

15. **`GET /api/reports/summary?conferenceId=` với Organizer hội thảo khác trả `200 OK` rỗng và lộ `TotalReviewers` toàn hệ thống (`ReportsIntegrationTests.GetSummary_OrganizerQueryingOtherConference_ReturnsOkWithEmptyStatsAndGlobalReviewerCount`):**
    - **Mức độ:** Trung bình (Medium) — **cần BE xác nhận**
    - **Hiện tượng:** `ReportService.GetSummaryAsync` (`ReportService.cs:38-41, 132-136`) lọc `CreatedBy == currentUserId` thay vì trả `403 Forbidden`, dẫn tới Organizer truyền `conferenceId` của người khác nhận `200 OK` với số liệu rỗng (`TotalConferences = 0, TotalSubmissions = 0`), đồng thời `TotalReviewers` luôn đếm toàn hệ thống.

16. **`POST /api/reviews/assignments` không giới hạn số bài mỗi reviewer (`ReviewsIntegrationTests.AssignReviewer_NoMaxAssignmentsLimitPerReviewer_CurrentlyAllowsManyPapers`):**
    - **Mức độ:** Thấp (Low) — **cần BE xác nhận**
    - **Hiện tượng:** `ActiveAssignmentsCount` chỉ tính để hiển thị ở `GET /api/reviews/reviewers`; không có ngưỡng chặn khi phân công (test phân công 6 bài liên tiếp cho 1 reviewer đều trả `200 OK`).

17. **`POST /api/reviews/assignments` và `submit` chấp nhận `DueDate` đã qua (`ReviewsIntegrationTests.AssignReviewerAndSubmit_WhenDueDateAlreadyPassed_CurrentlyAllowed`):**
    - **Mức độ:** Thấp (Low) — **cần BE xác nhận**
    - **Hiện tượng:** Không kiểm tra `DueDate` phải ở tương lai khi phân công và không chặn nộp phản biện trễ hạn (`DueDate = UtcNow.AddDays(-5)` vẫn trả `200 OK` ở cả assign lẫn submit).

18. **`POST /api/reviews/assignments/{id}/submit` cho phép nộp lại/ghi đè sau khi đã `Completed` (`ReviewsIntegrationTests.SubmitReview_WhenAssigned_AutoAcceptsAndMarksCompleted_AndResubmitUpdatesReview`):**
    - **Mức độ:** Thông tin (Info) — **cần BE xác nhận**
    - **Hiện tượng:** `ReviewService.SubmitReviewAsync` (`ReviewService.cs:274-300`) cập nhật trực tiếp bản ghi `Review` cũ (`Id` giữ nguyên, điểm và nhận xét bị ghi đè) thay vì chặn chỉnh sửa sau `Completed`.

---

## 3. Lỗi payload test đã sửa (Pass trên PostgreSQL)

- `ConferencesIntegrationTests.Deadlines_CreateAndGet_ReturnsOk`: Đã sửa field `title` -> `name` theo đúng `CreateDeadlineDto`, hiện **PASS** trên PostgreSQL.
