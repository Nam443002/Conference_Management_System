# ConferenceAI — Hệ thống Quản lý Hội thảo Khoa học

**ConferenceAI** là hệ thống Web quản lý hội thảo khoa học, bài báo, phản biện và hỗ trợ xử lý/tóm tắt tài liệu bằng AI (Ollama).

---

## 1. Yêu cầu môi trường (Windows)

- **.NET 10 SDK** (`net10.0`)
- **Node.js 24** (phiên bản đang dùng trên `frontend-ci.yml`)
- **Docker Desktop** (chạy PostgreSQL 17, Backend, Frontend)
- **Git**
- **Ollama** + model `qwen2.5:3b` (chạy ngoài Docker ở port `11434`)

---

## 2. Cài đặt nhanh với Docker Compose

1. Clone repository và vào thư mục dự án:
   ```powershell
   git clone https://github.com/Nam443002/Conference_Management_System.git
   cd Conference_Management_System
   ```
2. Tạo file `.env` từ mẫu và điền giá trị (ít nhất đổi `POSTGRES_PASSWORD`, `Jwt__SecretKey`, `Seed__DefaultPassword`):
   ```powershell
   Copy-Item .env.example .env
   ```
3. Build và khởi chạy toàn bộ stack (`postgres`, `backend`, `frontend`):
   ```powershell
   docker compose up -d --build
   ```
4. Kiểm tra trạng thái container và health endpoint:
   ```powershell
   docker compose ps
   curl.exe -i http://localhost:5070/api/health
   ```

| Service | Cổng (Host -> Container) | URL |
|---|---|---|
| **Frontend (Nginx)** | `3000 -> 80` | http://localhost:3000 |
| **Backend (.NET API)** | `5070 -> 8080` | http://localhost:5070 |
| **PostgreSQL 17** | `5433 -> 5432` | `localhost:5433` |

---

## 3. Chạy BE và FE riêng (không dùng Docker cho app)

### Backend (`BE/`)
```powershell
cd BE
dotnet run --project Services/Core/ConferenceAI.Core.API/ConferenceAI.Core.API.csproj
```
- Cổng mặc định theo `launchSettings.json`: `http://localhost:5070` (profile `https`: `https://localhost:7091;http://localhost:5070`).

### Frontend (`FE/`)
```powershell
cd FE
Copy-Item .env.example .env
npm ci
npm run dev
```
- Lệnh kiểm tra lint và build:
  ```powershell
  npm run lint
  npm run build
  ```

---

## 4. Chạy Test & Đo Coverage

### Chạy với In-Memory DB (`USE_IN_MEMORY_DB=true`)
```powershell
$env:USE_IN_MEMORY_DB="true"
$env:Jwt__Issuer="ConferenceAI.Tests"
$env:Jwt__Audience="ConferenceAI.Tests.Web"
$env:Jwt__SecretKey="test_secret_key_that_has_more_than_32_characters"
$env:Jwt__ExpirationMinutes="60"
dotnet test BE/HuceConference.sln --logger "console;verbosity=minimal"
```
*(Lưu ý: 12 test entries gắn `[PostgresOnlyFact]`/`[PostgresOnlyTheory]` sẽ tự động **skip** ở chế độ InMemory vì phụ thuộc PostgreSQL.)*

### Chạy với PostgreSQL thật (`USE_IN_MEMORY_DB=false`)
Đảm bảo PostgreSQL đang chạy ở `127.0.0.1:5433`:
```powershell
$env:USE_IN_MEMORY_DB="false"
$env:ConnectionStrings__DefaultConnection="Host=127.0.0.1;Port=5433;Database=conference_ai;Username=conference_user;Password=conference_password;SSL Mode=Disable"
$env:Jwt__Issuer="ConferenceAI.Tests"
$env:Jwt__Audience="ConferenceAI.Tests.Web"
$env:Jwt__SecretKey="test_secret_key_that_has_more_than_32_characters"
$env:Jwt__ExpirationMinutes="60"
dotnet test BE/HuceConference.sln --logger "console;verbosity=minimal"
```

### Đo Coverage & Xuất báo cáo HTML
```powershell
./scripts/test-coverage.ps1
```
- Báo cáo HTML và `Summary.txt` được xuất vào thư mục `coverage-report/` (mở `coverage-report/index.html` trên trình duyệt).

---

## 5. Cấu trúc thư mục

```text
Conference_Management_System/
├── BE/
│   ├── Library/                    # Thư viện nền dùng chung
│   ├── Services/Core/              # API, Application, Domain, Infrastructure
│   ├── Services/Shared/            # Constants dùng chung
│   ├── Tests/                      # Domain, Application, Infrastructure, API.IntegrationTests
│   ├── Dockerfile
│   ├── dotnet-tools.json
│   └── HuceConference.sln
├── FE/                             # React + TypeScript + Vite
├── scripts/                        # Script đo coverage (test-coverage.ps1 / .sh)
├── .github/
│   ├── workflows/                  # backend-ci.yml, frontend-ci.yml
│   └── PULL_REQUEST_TEMPLATE.md
├── BUG_REPORT.md                   # Danh sách bug/hạn chế phát hiện khi kiểm thử
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 6. Quy ước nhánh & Pull Request

- Nhánh chính là `main`.
- Tạo nhánh mới theo dạng `feature/<tên-tính-năng>` trước khi làm việc.
- Mở Pull Request vào `main` và đảm bảo cả **Backend CI** (`build-and-test`, `test-postgres`) và **Frontend CI** (`lint`, `build`) đều xanh trước khi merge.

---

## 7. Troubleshooting

- **`VITE_API_BASE_URL` không đổi khi sửa `.env`:** Biến `VITE_*` được nhúng vào bundle tại **build-time**. Sau khi đổi, phải build lại container: `docker compose up -d --build frontend`.
- **AI Jobs báo lỗi kết nối Ollama:** Đảm bảo Ollama đang chạy trên máy host và `Ollama__BaseUrl` trong Docker trỏ đúng `http://host.docker.internal:11434`.
- **Lỗi xung đột cổng (`3000`, `5070`, `5433`):** Kiểm tra tiến trình đang chiếm cổng hoặc đổi port mapping trong `docker-compose.yml`.
- **Reset sạch Database Docker:** Chạy `docker compose down -v` rồi `docker compose up -d --build`.

---

## 8. Trạng thái tính năng (Đối chiếu FE/BE)

- **Đã có & hoạt động trên BE:** Xác thực (`AuthController`), Quản lý người dùng (`UsersController`), Hội thảo/Chủ đề/Deadline (`ConferencesController`, `TopicsController`, `DeadlinesController`), Yêu cầu làm reviewer (`ReviewerRequestsController`), Upload/tải/xóa PDF (`DocumentsController`), AI Jobs (`AIController`), Audit Logs (`AuditLogsController`), Health Check (`HealthController`).
- **Chưa nối API hoàn chỉnh trên FE:**
  - **Nộp bài (`AuthorCreateSubmissionView.tsx`):** Wizard 4 bước hiện chỉ lưu state local; `SubmissionsPage.tsx` gọi `/api/papers` chưa có ở BE.
  - **Phản biện (`ReviewersPage.tsx`):** Gọi `/api/reviews/*` chưa có ở BE.
  - **Tóm tắt AI từ UI (`PaperDetailPage.tsx`):** Vẫn gọi `/api/ai/summarize` thay vì async job `/api/ai/jobs`.

---

## 9. Báo lỗi và Bug đã biết

Xem chi tiết các bug và hạn chế phát hiện trong quá trình kiểm thử tại [BUG_REPORT.md](BUG_REPORT.md).
