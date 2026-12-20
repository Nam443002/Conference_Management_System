# ConferenceAI

Hệ thống Web quản lý hội thảo khoa học, bài báo, phản biện và hỗ trợ xử lý tài liệu bằng AI.

## 1. Công nghệ sử dụng

### Backend

- .NET 10
- ASP.NET Core Web API
- Entity Framework Core
- PostgreSQL 17
- JWT Bearer Authentication
- xUnit

### Frontend

- React
- TypeScript
- Vite
- React Router
- Axios
- ESLint

### Hạ tầng và quy trình

- Docker Compose
- Git và GitHub
- GitHub Actions

---

# 2. Cấu trúc repository

```text
CDTH/
├── FE/                              # React + Vite Frontend
├── Library/                         # Thư viện nền dùng chung
│   ├── ConferenceAI.ApplicationBase/
│   ├── ConferenceAI.EntitiesBase/
│   ├── ConferenceAI.InfrastructureBase/
│   ├── ConferenceAI.Utilities/
│   └── ConferenceAI.WebAPIBase/
├── Services/
│   ├── Core/
│   │   ├── ConferenceAI.Core.API/
│   │   ├── ConferenceAI.Core.Application/
│   │   ├── ConferenceAI.Core.Domain/
│   │   └── ConferenceAI.Core.Infrastructure/
│   └── Shared/
│       └── ConferenceAI.Constants/
├── Tests/
│   ├── ConferenceAI.API.IntegrationTests/
│   ├── ConferenceAI.Application.Tests/
│   ├── ConferenceAI.Domain.Tests/
│   └── ConferenceAI.Infrastructure.Tests/
├── .github/
│   ├── workflows/
│   └── PULL_REQUEST_TEMPLATE.md
├── .env.example
├── .gitignore
├── Directory.Build.props
├── docker-compose.yml
├── dotnet-tools.json
├── HuceConference.sln
└── README.md
```

## 2.1. Giải thích file và thư mục

| File/thư mục | Chức năng |
|---|---|
| `FE/` | Ứng dụng giao diện người dùng React, TypeScript và Vite. |
| `FE/public/` | Tài nguyên tĩnh được phục vụ trực tiếp, không cần import từ mã nguồn. |
| `FE/src/` | Mã nguồn chính của frontend. |
| `FE/src/api/` | Axios client và các hàm gọi API backend. |
| `FE/src/assets/` | Hình ảnh, biểu tượng và tài nguyên được import trong giao diện. |
| `FE/src/components/` | Các thành phần giao diện có thể tái sử dụng; `common/` dành cho thành phần dùng chung. |
| `FE/src/features/` | Mã nguồn nhóm theo chức năng nghiệp vụ: AI, authentication, conferences, decisions, papers và reviews. |
| `FE/src/layouts/` | Bố cục dùng chung cho các trang, chẳng hạn header, menu và vùng nội dung. |
| `FE/src/pages/` | Các trang gắn với route; ví dụ trang chủ và đăng nhập. |
| `FE/src/routes/` | Khai báo và điều hướng giữa các route của ứng dụng. |
| `FE/src/types/` | Các kiểu TypeScript dùng chung, như cấu trúc response từ API. |
| `FE/src/utils/` | Hàm tiện ích dùng chung, như lưu và đọc access token. |
| `FE/src/App.tsx` | Component gốc của frontend, kết nối router với ứng dụng. |
| `FE/src/main.tsx` | Điểm khởi chạy React và render ứng dụng vào trang HTML. |
| `FE/src/index.css`, `FE/src/App.css` | CSS toàn cục và CSS giao diện ứng dụng. |
| `FE/.env.example` | Mẫu biến môi trường frontend; dùng làm tham khảo khi thiết lập môi trường. |
| `FE/.env.development` | Cấu hình frontend khi chạy local ở chế độ development. |
| `FE/package.json` | Khai báo scripts và các package npm frontend sử dụng. |
| `FE/package-lock.json` | Khóa phiên bản dependency để các lần cài đặt npm nhất quán. |
| `FE/vite.config.ts` | Cấu hình công cụ Vite. |
| `FE/tsconfig*.json` | Cấu hình TypeScript cho ứng dụng, Node và cấu hình chung. |
| `FE/eslint.config.js` | Quy tắc kiểm tra chất lượng mã frontend. |
| `FE/index.html` | HTML gốc mà Vite dùng để nạp ứng dụng React. |
| `Library/` | Các thư viện .NET dùng chung, hỗ trợ nhiều service trong hệ thống. |
| `Library/ConferenceAI.ApplicationBase/` | Thành phần nền dùng chung cho tầng Application, như authorization, common utilities, exceptions và localization. |
| `Library/ConferenceAI.EntitiesBase/` | Entity cơ sở và interface dùng chung cho các entity. |
| `Library/ConferenceAI.InfrastructureBase/` | Thành phần nền hạ tầng dùng chung, như lưu trữ file và truy cập HTTP context. |
| `Library/ConferenceAI.Utilities/` | Tiện ích dùng chung; `Security/` chứa các thành phần bảo mật như password hasher. |
| `Library/ConferenceAI.WebAPIBase/` | Thành phần nền cho Web API, gồm controller cơ sở, filter và response chuẩn. |
| `Services/Core/` | Các project tạo thành ứng dụng nghiệp vụ lõi theo các tầng kiến trúc. |
| `Services/Core/ConferenceAI.Core.API/` | Điểm vào HTTP của backend: cấu hình ứng dụng, middleware, controller và endpoint. |
| `Services/Core/ConferenceAI.Core.Application/` | Luồng nghiệp vụ ứng dụng, abstraction/interface và model trao đổi giữa các tầng. |
| `Services/Core/ConferenceAI.Core.Domain/` | Entity, quy tắc và khái niệm cốt lõi của nghiệp vụ hội nghị. |
| `Services/Core/ConferenceAI.Core.Infrastructure/` | Cài đặt truy cập cơ sở dữ liệu và tích hợp kỹ thuật như JWT, email, persistence. |
| `Services/Shared/ConferenceAI.Constants/` | Hằng số dùng chung giữa các project, chẳng hạn role, permission và trạng thái. |
| `Tests/ConferenceAI.API.IntegrationTests/` | Kiểm thử tích hợp API và cấu hình dependency của ứng dụng. |
| `Tests/ConferenceAI.Application.Tests/` | Kiểm thử tầng Application và các nghiệp vụ liên quan. |
| `Tests/ConferenceAI.Domain.Tests/` | Kiểm thử entity và quy tắc nghiệp vụ của Domain. |
| `Tests/ConferenceAI.Infrastructure.Tests/` | Kiểm thử các dịch vụ hạ tầng, như JWT và gửi email. |
| `.github/workflows/` | Các workflow tự động trên GitHub Actions, ví dụ build và test. |
| `.github/PULL_REQUEST_TEMPLATE.md` | Mẫu nội dung cần điền khi tạo Pull Request. |
| `.env.example` | Mẫu cấu hình môi trường ở cấp repository; không chứa giá trị bí mật dùng thật. |
| `.gitignore` | Danh sách file và thư mục Git không theo dõi, như output build hoặc cấu hình local. |
| `Directory.Build.props` | Cấu hình MSBuild được áp dụng chung cho các project .NET trong repository. |
| `docker-compose.yml` | Khai báo các service phục vụ chạy local bằng Docker Compose, bao gồm PostgreSQL 17, Backend Web API và Frontend React SPA. |
| `BE/Dockerfile` | Dockerfile build và đóng gói Backend ASP.NET Core (.NET 10). |
| `FE/Dockerfile` | Dockerfile build Vite React và phục vụ qua Nginx Alpine. |
| `dotnet-tools.json` | Danh sách .NET CLI tools cục bộ của repository, ví dụ Entity Framework CLI. |
| `HuceConference.sln` | Solution tổng hợp các project .NET để restore, build và test cùng nhau. |
| `README.md` | Tài liệu công nghệ, thiết lập môi trường, cách chạy, kiểm thử và quy trình làm việc của repository. |

> `bin/`, `obj/`, `FE/node_modules/` và `FE/dist/` là thư mục sinh ra khi restore, build hoặc cài dependency; thông thường không chỉnh sửa trực tiếp hay commit các thư mục này.

---

# 3. Yêu cầu môi trường

Mỗi thành viên cần cài:

- Git
- .NET SDK 10
- Node.js 24 hoặc phiên bản tương thích với Vite
- npm
- Docker Desktop
- Visual Studio 2026 hoặc Visual Studio Code với C# Dev Kit

Kiểm tra:

```powershell
git --version
dotnet --version
node --version
npm --version
docker --version
docker compose version
```

---

# 4. Thiết lập dự án lần đầu

## 4.1. Clone repository

```powershell
git clone <repository-url>
cd CDTH
```

Không làm việc trực tiếp trên `main` hoặc `develop`.

## 4.2. Khôi phục .NET local tools

```powershell
dotnet tool restore
```

Kiểm tra EF Core CLI:

```powershell
dotnet tool run dotnet-ef --version
```

## 4.3. Khôi phục Backend

```powershell
dotnet restore .\HuceConference.sln
dotnet build .\HuceConference.sln
```

Kết quả cần có:

```text
Build succeeded
```

## 4.4. Khôi phục Frontend

```powershell
cd .\FE
npm ci
npm run lint
npm run build
cd ..
```

Không commit `node_modules`, `dist` hoặc `.env.development`.

---

# 5. Cấu hình môi trường local

## 5.1. PostgreSQL

`docker-compose.yml` hiện khai báo cấu hình PostgreSQL dùng cho local. File
`.env.example` ở thư mục gốc là tài liệu tham khảo; hiện tại Docker Compose và
ASP.NET Core không tự động nạp file `.env` này. Backend cần nhận connection
string qua cấu hình ASP.NET Core, chẳng hạn biến môi trường trong phiên chạy.

Không đưa credential dùng thật vào repository.

## 5.2. JWT

Thiết lập JWT cho phiên PowerShell hiện tại:

```powershell
$env:Jwt__Issuer = "ConferenceAI"
$env:Jwt__Audience = "ConferenceAI.Web"
$env:Jwt__SecretKey = "local_development_secret_key_123456789"
$env:Jwt__ExpirationMinutes = "60"
```

`Jwt__SecretKey` phải có ít nhất 32 ký tự. Không commit secret thật vào Git.

## 5.3. Connection string

Khi PostgreSQL dùng cổng Windows `5433`:

```powershell
$env:ConnectionStrings__DefaultConnection = "Host=127.0.0.1;Port=5433;Database=conference_ai;Username=conference_user;Password=<POSTGRES_PASSWORD>;SSL Mode=Disable"
```

Có thể thay thông tin local, nhưng không commit mật khẩu thật.

## 5.4. Frontend environment

Tạo file:

```text
FE/.env.development
```

Nội dung:

```env
VITE_API_BASE_URL=http://localhost:5070/api
```

File này không được commit. File `FE/.env.example` được commit để làm mẫu.

---

# 6. Chạy hệ thống

## 6.1. Chạy toàn bộ hệ thống bằng Docker Compose (Full-stack)

Tại thư mục gốc:

```powershell
docker compose up --build -d
docker compose ps
```

Kết quả khởi chạy 3 container:
- **Database (PostgreSQL 17)**: `localhost:5433` (trong mạng Docker: `postgres:5432`)
- **Backend API (.NET 10)**: `http://localhost:5070`
- **Frontend SPA (React + Nginx)**: `http://localhost:3000`

Xem logs toàn bộ hệ thống:

```powershell
docker compose logs -f
```

Xem log riêng của service Backend hoặc Frontend:

```powershell
docker compose logs backend --tail 50
docker compose logs frontend --tail 50
```

Dừng toàn bộ hệ thống:

```powershell
docker compose down
```

## 6.2. Chạy riêng PostgreSQL qua Docker (Dành cho Dev local)

Nếu muốn phát triển và debug trực tiếp trên máy host, chỉ cần bật PostgreSQL:

```powershell
docker compose up -d postgres
docker compose ps
```

Kết quả cần thấy container `conference-postgres` ở trạng thái `Running` hoặc `Up`.

Xem log:

```powershell
docker compose logs postgres --tail 50
```

Dừng dịch vụ:

```powershell
docker compose stop postgres
```

Không dùng `docker compose down -v` nếu không muốn xóa dữ liệu database local.

## 6.3. Chạy Backend local (khi đã bật PostgreSQL)

Tại thư mục gốc:

```powershell
dotnet run --project .\Services\Core\ConferenceAI.Core.API\ConferenceAI.Core.API.csproj
```

Địa chỉ mặc định:

```text
http://localhost:5070
```

Health API:

```text
http://localhost:5070/api/health
```

Database Health API:

```text
http://localhost:5070/api/health/database
```

OpenAPI:

```text
http://localhost:5070/openapi/v1.json
```

Dừng Backend bằng `Ctrl + C` trước khi build lại để tránh khóa file DLL.

## 6.4. Chạy Frontend local

Mở terminal khác:

```powershell
cd .\FE
npm run dev
```

Địa chỉ mặc định:

```text
http://localhost:5173
```

Các route khung:

```text
/
/login
```

---

# 7. Database và migration

## 7.1. Tạo migration mới

Chỉ người phụ trách database được tạo migration sau khi các thay đổi Entity và Configuration đã được thống nhất.

```powershell
dotnet tool run dotnet-ef migrations add <MigrationName> `
  --project .\Services\Core\ConferenceAI.Core.Infrastructure\ConferenceAI.Core.Infrastructure.csproj `
  --startup-project .\Services\Core\ConferenceAI.Core.API\ConferenceAI.Core.API.csproj `
  --context ConferenceDbContext `
  --output-dir Persistence\Migrations
```

## 7.2. Áp dụng migration

```powershell
dotnet tool run dotnet-ef database update `
  --project .\Services\Core\ConferenceAI.Core.Infrastructure\ConferenceAI.Core.Infrastructure.csproj `
  --startup-project .\Services\Core\ConferenceAI.Core.API\ConferenceAI.Core.API.csproj `
  --context ConferenceDbContext
```

## 7.3. Nguyên tắc migration

- Migration phải được commit.
- Không sửa thủ công migration đã được merge nếu không có lý do rõ ràng.
- Không để nhiều người tạo migration song song trên cùng model snapshot.
- Pull Request có thay đổi database phải mô tả Entity, Configuration và Migration liên quan.

---

# 8. Build, lint và test

## 8.1. Backend

```powershell
Get-Process ConferenceAI.Core.API -ErrorAction SilentlyContinue |
Stop-Process -Force

dotnet build .\HuceConference.sln
dotnet test .\HuceConference.sln --no-build
```

Yêu cầu trước khi tạo Pull Request:

```text
Build succeeded
failed: 0
```

## 8.2. Frontend

```powershell
cd .\FE
npm run lint
npm run build
cd ..
```

## 8.3. Các project test

- `ConferenceAI.Domain.Tests`: kiểm thử quy tắc và hành vi Domain (Conference, Paper, Review, User, v.v.).
- `ConferenceAI.Application.Tests`: kiểm thử Application Service và use case.
- `ConferenceAI.Infrastructure.Tests`: kiểm thử JWT, email development, lưu file, Ollama analyzer và tích hợp ngoài.
- `ConferenceAI.API.IntegrationTests`: kiểm thử routing, middleware, xác thực/phân quyền, DI và HTTP endpoint thông qua `CustomWebApplicationFactory`.

## 8.4. Kiểm thử với CustomWebApplicationFactory

Project `ConferenceAI.API.IntegrationTests` sử dụng `CustomWebApplicationFactory` kế thừa từ `WebApplicationFactory<Program>`, hỗ trợ:
- Môi trường cô lập (`Test` environment, mock JWT options, tắt HTTPS redirection).
- Khả năng cấu hình connection string riêng biệt (`WithConnectionString(...)` hoặc biến môi trường `TEST_CONNECTION_STRING`).
- Tùy chọn database InMemory độc lập (`WithInMemoryDb()` hoặc biến môi trường `USE_IN_MEMORY_DB=true`).
- Tiện ích sinh `HttpClient` đã gắn Bearer JWT token hợp lệ với các quyền tương ứng: `CreateAuthenticatedClient(new[] { RoleNames.Administrator })`.

## 8.5. Đo độ bao phủ mã nguồn (Code Coverage)

Chạy kiểm thử và thu thập dữ liệu độ bao phủ:

```powershell
dotnet test .\HuceConference.sln `
  --configuration Release `
  --collect:"XPlat Code Coverage" `
  --results-directory .\TestResults
```

Báo cáo coverage định dạng Cobertura XML sẽ được lưu trữ tại `TestResults/**/coverage.cobertura.xml` và được workflow GitHub Actions tự động upload thành artifact sau mỗi lần chạy CI.

---

# 9. Kiến trúc và quy tắc phụ thuộc

```text
API → Application
API → Infrastructure
Application → Domain
Infrastructure → Application
Infrastructure → Domain
Domain → EntitiesBase + Constants
```

Không được tạo các phụ thuộc sau:

```text
Domain → Infrastructure
Domain → API
Application → API
Application → Infrastructure implementation
Controller → DbContext trực tiếp
```

Quy tắc chung:

- Domain chứa Entity và quy tắc nghiệp vụ.
- Application chứa interface, DTO, use case và Application Service.
- Infrastructure chứa EF Core, JWT, email, file storage, PDF, Ollama local và triển khai interface.
- API chứa Controller, middleware và cấu hình request pipeline.
- Frontend gọi Backend qua Axios và không chứa secret.

---

# 10. Quy trình Git

## 10.1. Các nhánh chính

- `main`: phiên bản ổn định.
- `develop`: nhánh tích hợp chung.
- `feature/*`: phát triển tính năng.
- `fix/*`: sửa lỗi.
- `test/*`: bổ sung kiểm thử.
- `devops/*`: Docker, CI/CD và triển khai.

## 10.2. Tạo branch làm việc

```powershell
git switch develop
git pull origin develop
git switch -c feature/<ten-chuc-nang>
```

Ví dụ:

```powershell
git switch -c feature/conference-management
```

## 10.3. Trước khi commit

```powershell
git status
git diff --check
```

Chạy build/test/lint tương ứng trước khi commit.

## 10.4. Commit convention

```text
feat: thêm tính năng
fix: sửa lỗi
refactor: tái cấu trúc
chore: cấu hình hoặc công việc phụ
ci: thay đổi workflow CI
test: thêm hoặc sửa test
docs: cập nhật tài liệu
```

Ví dụ:

```powershell
git add .
git commit -m "feat: add conference creation service"
```

## 10.5. Push và Pull Request

```powershell
git push -u origin feature/<ten-chuc-nang>
```

Tạo Pull Request vào `develop`, điền đầy đủ template và chỉ merge khi:

- Backend build/test thành công.
- Frontend lint/build thành công nếu có thay đổi FE.
- CI thành công.
- Có người review.
- Migration đã được kiểm tra nếu thay đổi database.

Không push trực tiếp lên `main` hoặc `develop`.

---

# 11. Phân công và phạm vi file theo thành viên

> Các thành viên ưu tiên làm trong phạm vi được giao. Nếu cần sửa file thuộc module khác, cần trao đổi trước để tránh xung đột.

## 11.1. Trần Minh Tuấn: Nhóm trưởng, Business Analyst và kiến trúc

### Phạm vi sở hữu/chủ trì

```text
HuceConference.sln
Directory.Build.props
README.md
Services/Core/ConferenceAI.Core.API/Program.cs
Services/Core/ConferenceAI.Core.API/Middlewares/
Services/Core/ConferenceAI.Core.Application/DependencyInjection.cs
Services/Core/ConferenceAI.Core.Infrastructure/DependencyInjection.cs
```

Các file thuộc module nghiệp vụ vẫn do thành viên phụ trách module đó sở hữu.
Các thay đổi kiến trúc hoặc file dùng chung cần trao đổi với người đang phụ trách
trước khi sửa. Tuấn điều phối thay đổi kiến trúc/CI chung; Chu Trần Đức trực tiếp
duy trì `.github/workflows/` và Pull Request template. README được hai người
phối hợp: Tuấn phụ trách yêu cầu/kiến trúc, Chu phụ trách hướng dẫn chạy và vận
hành.

### Công việc

- Thu thập, phân tích và chuẩn hóa yêu cầu nghiệp vụ.
- Viết hoặc thống nhất Use Case, quy tắc nghiệp vụ và tiêu chí nghiệm thu với
  thành viên phụ trách từng module.
- Thống nhất API contract giữa Backend và Frontend.
- Quản lý kiến trúc và hướng phụ thuộc giữa các project.
- Chủ trì các thay đổi dùng chung về API response, exception middleware,
  Dependency Injection và request pipeline.
- Phối hợp review API contract, Entity và migration; không tự ý thay đổi nghiệp
  vụ hoặc tạo migration thay cho người phụ trách module.
- Tích hợp các branch vào `develop`.
- Điều phối phạm vi công việc và xử lý xung đột giữa các module.
- Xác nhận chức năng đáp ứng yêu cầu trước khi merge.

## 11.2. Nguyễn Văn Nam: Backend .NET, Authentication và quản lý người dùng

Nam phụ trách các nền tảng Backend dùng chung và module Authentication/Identity.
Các tính năng Backend nghiệp vụ hội thảo, bài báo, phản biện và database của
những tính năng đó thuộc phạm vi của Bùi Duy Hải.

### Phạm vi hiện có và dự kiến

```text
Library/ConferenceAI.Utilities/Security/
Services/Shared/ConferenceAI.Constants/Authorization/
Services/Core/ConferenceAI.Core.Domain/Identity/
Services/Core/ConferenceAI.Core.Application/Authentication/
Services/Core/ConferenceAI.Core.Application/Common/Interfaces/IEmailSender.cs
Services/Core/ConferenceAI.Core.Application/Common/Interfaces/ITokenService.cs
Services/Core/ConferenceAI.Core.Application/Common/Interfaces/ICurrentUserService.cs
Services/Core/ConferenceAI.Core.Infrastructure/Authentication/
Services/Core/ConferenceAI.Core.Infrastructure/Email/
Services/Core/ConferenceAI.Core.API/Controllers/AuthenticationController.cs (dự kiến)
```

`AuthenticationController.cs` chưa có trong repository; đây là phạm vi dự kiến,
không phải file đã được triển khai. Đăng ký dịch vụ Authentication trong
`Services/Core/ConferenceAI.Core.Infrastructure/DependencyInjection.cs` và các
thay đổi `Program.cs` phải phối hợp với Trần Minh Tuấn; đây là file tích hợp
dùng chung, không phải phạm vi sở hữu riêng của Nam.

### Phạm vi kiểm thử

```text
Tests/ConferenceAI.Domain.Tests/ (các test Identity)
Tests/ConferenceAI.Application.Tests/ (các test Authentication)
Tests/ConferenceAI.Infrastructure.Tests/ (các test bảo mật/email/JWT)
Tests/ConferenceAI.API.IntegrationTests/ (các test API Authentication/Identity)
```

### Công việc

- Duy trì nền tảng Backend .NET và các thành phần bảo mật dùng chung trong phạm vi
  được thống nhất.
- Hoàn thiện đăng ký tài khoản, đăng nhập và phát hành JWT.
- Băm và xác minh mật khẩu; tích hợp gửi email xác minh.
- Cung cấp current user, role claims và các luồng Identity/Reviewer.
- Viết unit test và integration test cho Authentication/Identity.

### Không làm

- Không đặt logic đăng nhập trực tiếp trong Controller.
- Không lưu mật khẩu dạng rõ.
- Không commit JWT secret hoặc email credential thật.
- Không tự sửa `Program.cs`, `DependencyInjection.cs` hoặc migration dùng chung
  mà chưa thống nhất với người phụ trách tích hợp/database.

## 11.3. Bùi Duy Hải: hội thảo, bài báo và phản biện

Hải phụ trách Backend nghiệp vụ và mô hình dữ liệu cho các chức năng hội thảo,
bài báo, phản biện và quyết định. Các thư mục feature bên dưới hiện đã được tạo
nhưng chưa có mã nguồn; đây là phạm vi triển khai dự kiến.

### Phạm vi Domain và Constants

```text
Services/Core/ConferenceAI.Core.Domain/Conferences/
Services/Core/ConferenceAI.Core.Domain/Papers/
Services/Core/ConferenceAI.Core.Domain/Reviews/
Services/Shared/ConferenceAI.Constants/Conferences/
Services/Shared/ConferenceAI.Constants/Papers/
Services/Shared/ConferenceAI.Constants/Reviews/
```

### Phạm vi Application và Infrastructure

```text
Services/Core/ConferenceAI.Core.Application/Conferences/
Services/Core/ConferenceAI.Core.Application/Papers/
Services/Core/ConferenceAI.Core.Application/Reviews/
Services/Core/ConferenceAI.Core.Infrastructure/Persistence/Configurations/
```

### Phạm vi API dự kiến

```text
Services/Core/ConferenceAI.Core.API/Controllers/ConferencesController.cs (dự kiến)
Services/Core/ConferenceAI.Core.API/Controllers/PapersController.cs (dự kiến)
Services/Core/ConferenceAI.Core.API/Controllers/ReviewsController.cs (dự kiến)
```

Các controller trên chưa có trong repository. `ConferenceDbContext` và migration
là tài nguyên dùng chung với Identity; cần phối hợp với Tuấn và Nam để tránh
xung đột.

### Công việc

- Conference, ConferenceTopic và ReviewCriterion.
- Paper, PaperVersion và trạng thái bài báo.
- ReviewAssignment, Review và Decision.
- DTO, service interface và Application Service tương ứng.
- EF Core Configuration và cập nhật model dữ liệu cho Entity nghiệp vụ được giao.
- Unit test cho Domain và Application.

### Lưu ý database

- Hải chịu trách nhiệm tính đúng đắn của model và Configuration nghiệp vụ.
- Thống nhất thay đổi `ConferenceDbContext` với các module dùng chung.
- Chỉ tạo migration sau khi thống nhất người thực hiện và thứ tự tích hợp với
  Tuấn; không để nhiều người cùng sửa model snapshot hoặc tạo migration song song.

## 11.4. Đặng Xuân Đồng: PDF, lưu file và Ollama local/AI

Mô-đun do Đồng phụ trách đã có nền tảng xử lý PDF và AI chạy local. Phần này
không gửi nội dung tài liệu đến dịch vụ AI bên ngoài và không xử lý audio.

### Phạm vi Application và lưu trữ dùng chung

```text
Services/Core/ConferenceAI.Core.Application/AIProcessing/
Library/ConferenceAI.InfrastructureBase/FileStorage/IFileStorageService.cs
Library/ConferenceAI.InfrastructureBase/FileStorage/LocalFileStorageService.cs
```

### Phạm vi Infrastructure

```text
Services/Core/ConferenceAI.Core.Infrastructure/FileStorage/
Services/Core/ConferenceAI.Core.Infrastructure/PdfProcessing/
Services/Core/ConferenceAI.Core.Infrastructure/Ollama/
Services/Core/ConferenceAI.Core.Infrastructure/AIProcessing/
```

### API hiện có

```text
POST   /api/documents                 Upload một file PDF
GET    /api/documents/{documentId}    Tải PDF thuộc tài khoản hiện tại
DELETE /api/documents/{documentId}    Xóa PDF thuộc tài khoản hiện tại
POST   /api/ai/jobs                   Tạo job phân tích từ documentId
GET    /api/ai/jobs/{jobId}           Xem trạng thái và kết quả job
```

Tất cả endpoint đều yêu cầu JWT. File và job được cô lập theo người dùng hiện
tại; một người dùng không thể đọc tài liệu hoặc job của người dùng khác.

### Công việc

- Lưu trữ file PDF local.
- Kiểm tra phần mở rộng, chữ ký `%PDF-`, kích thước và đường dẫn an toàn.
- Trích xuất văn bản theo từng trang bằng PdfPig.
- Phân tích toàn văn bằng Ollama local; tài liệu dài được chia phần rồi tổng hợp.
- Schema JSON gồm loại tài liệu, ngôn ngữ, tóm tắt, chủ đề, ý chính, quyết định,
  việc cần làm và rủi ro.
- Hàng đợi nền, trạng thái, tiến độ, mã lỗi và logging không chứa nội dung PDF.
- Test bằng mock, không gọi Ollama thật trong unit test.

### Cấu hình local

Sao chép `.env.example` thành `.env`, sau đó điều chỉnh nếu cần:

```text
FileStorage__RootPath=storage/uploads
FileStorage__MaxPdfBytes=26214400
Ollama__BaseUrl=http://127.0.0.1:11434
Ollama__Model=qwen2.5:3b
Ollama__TimeoutSeconds=180
Ollama__MaxChunkCharacters=12000
```

`Ollama__BaseUrl` chỉ chấp nhận địa chỉ HTTP loopback để bảo đảm dữ liệu luôn
được xử lý local. Trước khi chạy API, cài Ollama và tải model đã cấu hình, ví dụ:

```powershell
ollama pull qwen2.5:3b
ollama serve
```

Giới hạn hiện tại: PdfPig chỉ đọc PDF có lớp văn bản; PDF scan cần bổ sung OCR.
Trạng thái job đang lưu trong bộ nhớ và sẽ mất khi API khởi động lại.

### Không commit

```text
File PDF thật
Kết quả tạm trong storage/temp
Nội dung tài liệu nhạy cảm
Model Ollama hoặc dữ liệu model
```

## 11.5. Nguyễn Đức Thiện: Frontend React

Thiện phụ trách giao diện người dùng và trải nghiệm (UX) trên Frontend.

### Phạm vi sở hữu/chủ trì

```text
FE/src/api/
FE/src/components/
FE/src/features/
FE/src/layouts/
FE/src/pages/
FE/src/routes/
FE/src/types/
FE/src/utils/
FE/src/App.tsx
FE/src/index.css
FE/src/App.css
FE/index.html
```

### Công việc

- Thiết kế luồng sử dụng, bố cục và điều hướng nhất quán với yêu cầu nghiệp vụ.
- Triển khai giao diện responsive, trạng thái loading/error/empty và validation.
- Trang đăng ký, đăng nhập và xác minh email sau khi API Backend tương ứng sẵn sàng.
- Trang hội thảo, bài báo, Reviewer và Organizer.
- Axios API modules theo từng feature.
- Protected route và role-based route.
- Không viết URL API trực tiếp trong component; dùng `axiosClient`.
- Không lưu API key hoặc JWT secret trong Frontend.
- Trao đổi API contract với Tuấn và người phụ trách Backend trước khi tích hợp
  luồng chức năng.

### Quy ước feature

```text
FE/src/features/authentication/
FE/src/features/conferences/
FE/src/features/papers/
FE/src/features/reviews/
FE/src/features/decisions/
FE/src/features/ai/
```

Mỗi feature nên có thể gồm:

```text
api/
components/
pages/
types/
validation/
```

## 11.6. Chu Trần Đức: Testing, DevOps và tài liệu vận hành

### Phạm vi sở hữu/chủ trì

```text
Tests/
docker-compose.yml
.github/workflows/
.github/PULL_REQUEST_TEMPLATE.md
README.md
.env.example
FE/.env.example
```

### Công việc

- Thiết kế và bổ sung unit/integration test cho các luồng quan trọng, phối hợp
  với thành viên sở hữu module.
- Tạo `CustomWebApplicationFactory` khi integration test cần host hoặc database
  riêng.
- Duy trì workflow Backend CI và Frontend CI trong `.github/workflows/`.
- Phụ trách Docker/DevOps; hiện `docker-compose.yml` mới cấu hình PostgreSQL,
  chưa định nghĩa service container cho Backend hoặc Frontend.
- Theo dõi test report và coverage khi có cấu hình tương ứng.
- Cập nhật README khi lệnh chạy hoặc cấu hình thay đổi.
- Không đưa secret thật vào workflow hoặc repository.

---

# 12. Quy tắc sở hữu file và xử lý xung đột

Các file dễ xung đột, chỉ sửa khi cần và phải thông báo nhóm:

```text
HuceConference.sln
Directory.Build.props
Program.cs
DependencyInjection.cs
ConferenceDbContext.cs
ConferenceDbContextModelSnapshot.cs
appsettings.json
package.json
package-lock.json
AppRouter.tsx
README.md
docker-compose.yml
```

Quy trình khi cần sửa file chung:

1. Thông báo trong nhóm.
2. Pull `develop` mới nhất.
3. Sửa tối thiểu trong phạm vi cần thiết.
4. Mô tả rõ trong Pull Request.
5. Không tự giải quyết conflict bằng cách xóa code của thành viên khác.

---

# 13. Kiểm tra trước Pull Request

## Backend checklist

```text
[ ] dotnet build thành công
[ ] dotnet test thành công
[ ] Không vi phạm hướng phụ thuộc
[ ] Không có secret thật
[ ] Có test cho nghiệp vụ mới
[ ] Migration hợp lệ nếu có thay đổi database
```

## Frontend checklist

```text
[ ] npm run lint thành công
[ ] npm run build thành công
[ ] Không commit node_modules hoặc dist
[ ] Không hard-code API base URL
[ ] Có loading/error state
[ ] Route và component đúng feature
```

## Git checklist

```text
[ ] Branch được tạo từ develop mới nhất
[ ] Commit message đúng convention
[ ] Không commit .env local
[ ] Pull Request điền đầy đủ template
[ ] CI thành công
```

---

# 14. Xử lý lỗi thường gặp

## File DLL bị khóa khi build

Dừng Backend:

```powershell
Get-Process ConferenceAI.Core.API -ErrorAction SilentlyContinue |
Stop-Process -Force
```

Sau đó build lại.

## PostgreSQL sai mật khẩu hoặc nhầm cổng

Kiểm tra container:

```powershell
docker compose ps
docker compose logs postgres --tail 50
```

Kiểm tra cổng trong connection string. Dự án hiện dùng cổng Windows `5433` trỏ tới cổng container `5432`.

## JWT config không hợp lệ

Kiểm tra:

```powershell
$env:Jwt__Issuer
$env:Jwt__Audience
$env:Jwt__SecretKey
$env:Jwt__ExpirationMinutes
```

Secret phải có ít nhất 32 ký tự.

## Frontend không gọi được Backend

Kiểm tra:

```text
FE/.env.development
VITE_API_BASE_URL=http://localhost:5070/api
```

Đồng thời kiểm tra CORS trong Backend cho phép:

```text
http://localhost:5173
```

## PowerShell xuất hiện dấu `>>`

Nhấn `Ctrl + C`, sau đó nhập lại lệnh. Dấu `>>` nghĩa là PowerShell đang chờ hoàn tất câu lệnh.

---

# 15. Trạng thái base hiện tại

```text
[✓] Clean Architecture base
[✓] PostgreSQL và EF Core
[✓] Migration và role seeder
[✓] ApiResponse và exception middleware
[✓] PasswordHasherService
[✓] Development EmailSender
[✓] JWT options, token service và middleware xác thực đã được cấu hình
[ ] Luồng đăng ký/đăng nhập API hoàn chỉnh
[✓] CurrentUserService
[✓] React + Vite base, React Router và Axios client
[ ] Các luồng giao diện/nghiệp vụ Frontend hoàn chỉnh
[✓] Có các project và một số unit/integration test
[?] Chưa xác nhận toàn bộ Backend test pass trên revision hiện tại
[✓] Có workflow Backend CI và Frontend CI
[✓] Có Pull Request template
[✓] Có README hướng dẫn thiết lập và làm việc nhóm
```

Trong danh sách này, `[✓]` nghĩa là đã có cấu hình hoặc mã nguồn nền tương ứng,
không khẳng định toàn bộ sản phẩm đã hoàn thiện hay mọi test đều đang pass.
`[ ]` nghĩa là chức năng chưa được triển khai; `[?]` nghĩa là chưa xác nhận kết
quả trên revision hiện tại. Các thư mục feature rỗng chỉ thể hiện vị trí dự kiến
triển khai, không phải chức năng đã làm xong.

Sau khi clone và thiết lập theo tài liệu này, mỗi thành viên tạo branch từ `develop` và chỉ làm trong phạm vi module được giao.
