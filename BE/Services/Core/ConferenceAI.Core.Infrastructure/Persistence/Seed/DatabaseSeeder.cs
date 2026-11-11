using ConferenceAI.Constants.Authorization;
using ConferenceAI.Constants.Conferences;
using ConferenceAI.Core.Domain.Conferences;
using ConferenceAI.Core.Domain.Identity;
using ConferenceAI.Utilities.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace ConferenceAI.Core.Infrastructure.Persistence.Seed;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(
        ConferenceDbContext dbContext,
        IPasswordHasherService passwordHasher,
        IConfiguration configuration,
        ILogger? logger = null,
        CancellationToken cancellationToken = default)
    {
        await dbContext.Database.MigrateAsync(cancellationToken);

        // ── Seed 4 Roles chuẩn ───────────────────────────────────────────
        var roleNames = new[]
        {
            RoleNames.Administrator,
            RoleNames.Organizer,
            RoleNames.Author,
            RoleNames.Reviewer
        };

        foreach (var roleName in roleNames)
        {
            var exists = await dbContext.Roles
                .IgnoreQueryFilters()
                .AnyAsync(
                    role => role.Name == roleName,
                    cancellationToken);

            if (!exists)
            {
                dbContext.Roles.Add(new Role(roleName));
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        // ── Resolve seed password ───────────────────────────────────
        var defaultPassword =
            configuration["Seed:DefaultPassword"]
            ?? Environment.GetEnvironmentVariable("Seed__DefaultPassword")
            ?? "Password@123";

        // ── Seed 4 Tài khoản mẫu (Active) ───────────────────────────
        var seedUsers = new[]
        {
            // Tài khoản chuẩn theo domain nội bộ
            (Email: "admin@conference.ai",
             FullName: "Administrator",
             Role: RoleNames.Administrator),

            (Email: "organizer@conference.ai",
             FullName: "Organizer",
             Role: RoleNames.Organizer),

            (Email: "author@conference.ai",
             FullName: "Author",
             Role: RoleNames.Author),

            (Email: "reviewer@conference.ai",
             FullName: "Reviewer",
             Role: RoleNames.Reviewer),

            // Tài khoản phục vụ nút "Đăng nhập nhanh: Admin | BTC | Tác giả" trên Frontend
            (Email: "admin@conferenceai.vn",
             FullName: "Trần Hoàng Nam (Admin)",
             Role: RoleNames.Administrator),

            (Email: "partner@conferenceai.vn",
             FullName: "Lê Thu Hà (BTC)",
             Role: RoleNames.Organizer),

            (Email: "nguyenvanan.dev@gmail.com",
             FullName: "Nguyễn Minh Anh (Tác giả)",
             Role: RoleNames.Author),

            (Email: "reviewer@conferenceai.vn",
             FullName: "Phạm Quốc Dũng (Reviewer)",
             Role: RoleNames.Reviewer)
        };

        var passwordHash = passwordHasher.Hash("password123");

        var roles = await dbContext.Roles
            .IgnoreQueryFilters()
            .Where(r => roleNames.Contains(r.Name))
            .ToDictionaryAsync(r => r.Name, cancellationToken);

        var pendingUserRoles = new List<(Guid UserId, string RoleName)>();

        foreach (var (email, fullName, roleName) in seedUsers)
        {
            var userExists = await dbContext.Users
                .IgnoreQueryFilters()
                .AnyAsync(
                    u => u.Email == email,
                    cancellationToken);

            if (userExists)
            {
                continue;
            }

            var user = new User(
                fullName: fullName,
                email: email,
                passwordHash: passwordHash,
                organization: "ConferenceAI",
                country: "Vietnam");

            user.VerifyEmail();

            dbContext.Users.Add(user);
            pendingUserRoles.Add((user.Id, roleName));
        }

        if (pendingUserRoles.Count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);

            foreach (var (userId, roleName) in pendingUserRoles)
            {
                if (roles.TryGetValue(roleName, out var role))
                {
                    dbContext.UserRoles.Add(new UserRole(userId, role.Id));
                }
            }

            await dbContext.SaveChangesAsync(cancellationToken);
        }

        // ── Seed 1 Hội thảo mẫu kèm 4 Topics và 3 Deadlines (OpenForSubmission) ──
        var organizerUser = await dbContext.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.Email == "partner@conferenceai.vn" || u.Email == "organizer@conference.ai", cancellationToken);

        if (organizerUser != null)
        {
            var conference = await dbContext.Conferences
                .Include(c => c.Topics)
                .Include(c => c.Deadlines)
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(c => c.Acronym == "ICAI2026", cancellationToken);

            var sampleReviewCriteria =
                "1. Tính mới và đóng góp khoa học của công trình (30%)\n" +
                "2. Cơ sở lý thuyết và phương pháp luận nghiên cứu (25%)\n" +
                "3. Kết quả thực nghiệm và tính khả thi áp dụng thực tế (25%)\n" +
                "4. Bố cục, chất lượng diễn đạt và chuẩn trích dẫn khoa học (20%)";

            if (conference == null)
            {
                var startDate = DateTime.UtcNow.AddMonths(2);
                var endDate = startDate.AddDays(3);

                conference = new Conference(
                    title: "Hội nghị Quốc tế về Trí tuệ Nhân tạo và Hệ thống Thông minh 2026",
                    acronym: "ICAI2026",
                    description: "Diễn đàn khoa học quốc tế uy tín về nghiên cứu và ứng dụng Trí tuệ Nhân tạo, Khoa học Dữ liệu và Công nghệ Thông tin thế hệ mới.",
                    startDate: startDate,
                    endDate: endDate,
                    createdByUserId: organizerUser.Id,
                    theme: "Advancing AI for Sustainable and Resilient Development",
                    location: "Trường Đại học Xây dựng Hà Nội",
                    reviewCriteria: sampleReviewCriteria);

                conference.Publish(organizerUser.Id);

                conference.Topics.Add(new Topic(
                    conference.Id,
                    "Trí tuệ nhân tạo và Học máy",
                    "Mô hình nền tảng, học sâu, học tăng cường và ứng dụng AI",
                    TopicStatus.Active,
                    organizerUser.Id));

                conference.Topics.Add(new Topic(
                    conference.Id,
                    "Kỹ thuật phần mềm và Hệ thống phân tán",
                    "Kiến trúc microservices, điện toán đám mây và kỹ nghệ phần mềm hiện đại",
                    TopicStatus.Active,
                    organizerUser.Id));

                conference.Topics.Add(new Topic(
                    conference.Id,
                    "An toàn thông tin và Mạng máy tính",
                    "Mật mã học, an ninh mạng, bảo mật dữ liệu và kiến trúc mạng thế hệ mới",
                    TopicStatus.Active,
                    organizerUser.Id));

                conference.Topics.Add(new Topic(
                    conference.Id,
                    "Khoa học dữ liệu và Đô thị thông minh",
                    "Phân tích dữ liệu lớn, IoT và giải pháp thông minh cho đô thị và công trình",
                    TopicStatus.Active,
                    organizerUser.Id));

                conference.Deadlines.Add(new Deadline(
                    conference.Id,
                    DeadlineType.AbstractSubmission,
                    "Hạn nộp tóm tắt (Abstract Submission)",
                    DateTime.UtcNow.AddDays(15),
                    "Bản tóm tắt đề tài nghiên cứu (khoảng 300-500 từ)",
                    organizerUser.Id));

                conference.Deadlines.Add(new Deadline(
                    conference.Id,
                    DeadlineType.FullPaperSubmission,
                    "Hạn nộp toàn văn (Full Paper Submission)",
                    DateTime.UtcNow.AddDays(30),
                    "Toàn văn bài báo khoa học định dạng chuẩn IEEE/ACM",
                    organizerUser.Id));

                conference.Deadlines.Add(new Deadline(
                    conference.Id,
                    DeadlineType.ReviewDeadline,
                    "Hạn phản biện (Review Deadline)",
                    DateTime.UtcNow.AddDays(45),
                    "Các phản biện viên hoàn thành và nộp phiếu đánh giá bài viết",
                    organizerUser.Id));

                dbContext.Conferences.Add(conference);
                await dbContext.SaveChangesAsync(cancellationToken);

                logger?.LogInformation("Đã khởi tạo hội thảo mẫu ICAI2026 ở trạng thái OpenForSubmission tại Trường Đại học Xây dựng Hà Nội kèm 4 chủ đề và 3 mốc thời hạn.");
            }
            else
            {
                // Cập nhật tiêu chí phản biện và địa điểm nếu chưa có
                if (string.IsNullOrWhiteSpace(conference.ReviewCriteria))
                {
                    conference.UpdateReviewCriteria(sampleReviewCriteria, organizerUser.Id);
                    await dbContext.SaveChangesAsync(cancellationToken);
                }
            }
        }

        // ── Seed 1 Yêu cầu đăng ký làm Người phản biện (ReviewerRequest - Pending) ──
        var authorUser = await dbContext.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.Email == "nguyenvanan.dev@gmail.com" || u.Email == "author@conference.ai", cancellationToken);

        if (authorUser != null)
        {
            var hasPendingRequest = await dbContext.ReviewerRequests
                .IgnoreQueryFilters()
                .AnyAsync(r => r.UserId == authorUser.Id && r.Status == ReviewerRequestStatus.Pending, cancellationToken);

            if (!hasPendingRequest)
            {
                var reviewerRequest = new ReviewerRequest(
                    authorUser.Id,
                    "Trường Đại học Bách khoa Hà Nội",
                    "Trí tuệ nhân tạo, Thị giác máy tính và Xử lý ngôn ngữ tự nhiên");

                dbContext.ReviewerRequests.Add(reviewerRequest);
                await dbContext.SaveChangesAsync(cancellationToken);

                logger?.LogInformation("Đã khởi tạo yêu cầu Reviewer mẫu ở trạng thái Pending cho tài khoản tác giả.");
            }
        }
    }
}
