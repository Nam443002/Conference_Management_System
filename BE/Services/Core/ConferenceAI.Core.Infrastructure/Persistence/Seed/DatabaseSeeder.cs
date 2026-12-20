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
            ?? Environment.GetEnvironmentVariable("Seed__DefaultPassword");

        // ── Seed 4 Tài khoản mẫu (Active) ───────────────────────────
        var seedUsers = new[]
        {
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

        var roles = await dbContext.Roles
            .IgnoreQueryFilters()
            .Where(r => roleNames.Contains(r.Name))
            .ToDictionaryAsync(r => r.Name, cancellationToken);

        var pendingUserRoles = new List<(Guid UserId, string RoleName)>();

        if (!string.IsNullOrWhiteSpace(defaultPassword))
        {
            var passwordHash = passwordHasher.Hash(defaultPassword);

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
        }
        else
        {
            logger?.LogWarning("Seed:DefaultPassword chưa được cấu hình; bỏ qua việc tạo mới tài khoản mẫu.");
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
            .FirstOrDefaultAsync(
                u => u.Email == "partner@conferenceai.vn"
                    || u.Email == "organizer@conference.ai",
                cancellationToken);

        if (organizerUser != null)
        {
            var conferenceExists = await dbContext.Conferences
                .IgnoreQueryFilters()
                .AnyAsync(c => c.Acronym == "ICAI2026", cancellationToken);

            if (!conferenceExists)
            {
                var startDate = DateTime.UtcNow.AddMonths(2);
                var endDate = startDate.AddDays(3);

                var sampleReviewCriteria =
                    "1. Tính mới và đóng góp khoa học (30%)\n" +
                    "2. Cơ sở lý thuyết và phương pháp nghiên cứu (25%)\n" +
                    "3. Kết quả thực nghiệm và tính khả thi (25%)\n" +
                    "4. Bố cục, diễn đạt và trích dẫn (20%)";

                var conference = new Conference(
                    title: "International Conference on Artificial Intelligence & Intelligent Systems 2026",
                    acronym: "ICAI2026",
                    description: "Diễn đàn khoa học quốc tế uy tín về nghiên cứu và ứng dụng Trí tuệ Nhân tạo thế hệ mới trong các lĩnh vực đời sống và công nghệ.",
                    startDate: startDate,
                    endDate: endDate,
                    createdByUserId: organizerUser.Id,
                    theme: "Advancing AI for Sustainable and Resilient Development",
                    location: "Hanoi, Vietnam",
                    reviewCriteria: sampleReviewCriteria);

                conference.Publish(organizerUser.Id);

                conference.Topics.Add(new Topic(
                    conference.Id,
                    "Machine Learning & Deep Learning",
                    "Mô hình nền tảng, học sâu và học tăng cường",
                    TopicStatus.Active,
                    organizerUser.Id));

                conference.Topics.Add(new Topic(
                    conference.Id,
                    "Natural Language Processing & LLMs",
                    "Mô hình ngôn ngữ lớn, dịch máy và xử lý tài liệu thông minh",
                    TopicStatus.Active,
                    organizerUser.Id));

                conference.Topics.Add(new Topic(
                    conference.Id,
                    "Computer Vision & Multimodal AI",
                    "Thị giác máy tính, thị giác kết hợp ngôn ngữ và video analysis",
                    TopicStatus.Active,
                    organizerUser.Id));

                conference.Topics.Add(new Topic(
                    conference.Id,
                    "AI in Civil Engineering & Smart Cities",
                    "Ứng dụng AI trong kết cấu, đô thị thông minh và hạ tầng giao thông",
                    TopicStatus.Active,
                    organizerUser.Id));

                conference.Deadlines.Add(new Deadline(
                    conference.Id,
                    DeadlineType.FullPaperSubmission,
                    "Hạn nộp bản thảo toàn văn (Full Paper)",
                    DateTime.UtcNow.AddMonths(1),
                    "Toàn văn bài báo định dạng chuẩn IEEE/ACM",
                    organizerUser.Id));

                conference.Deadlines.Add(new Deadline(
                    conference.Id,
                    DeadlineType.ReviewDeadline,
                    "Hạn hoàn tất phản biện chuyên gia (Review)",
                    DateTime.UtcNow.AddMonths(1).AddDays(15),
                    "Các phản biện viên hoàn thành form đánh giá",
                    organizerUser.Id));

                conference.Deadlines.Add(new Deadline(
                    conference.Id,
                    DeadlineType.CameraReady,
                    "Hạn nộp bản in cuối cùng (Camera-Ready)",
                    DateTime.UtcNow.AddMonths(1).AddDays(25),
                    "Bản in hoàn chỉnh sau chỉnh sửa theo góp ý phản biện",
                    organizerUser.Id));

                dbContext.Conferences.Add(conference);
                await dbContext.SaveChangesAsync(cancellationToken);

                logger?.LogInformation("Đã khởi tạo hội thảo mẫu ICAI2026 ở trạng thái OpenForSubmission kèm 4 chủ đề và 3 mốc thời hạn.");
            }
        }

        var authorUser = await dbContext.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(
                u => u.Email == "nguyenvanan.dev@gmail.com"
                    || u.Email == "author@conference.ai",
                cancellationToken);

        if (authorUser != null)
        {
            var hasPendingRequest = await dbContext.ReviewerRequests
                .IgnoreQueryFilters()
                .AnyAsync(
                    r => r.UserId == authorUser.Id
                        && r.Status == ReviewerRequestStatus.Pending,
                    cancellationToken);

            if (!hasPendingRequest)
            {
                var reviewerRequest = new ReviewerRequest(
                    authorUser.Id,
                    "Trường Đại học Bách khoa Hà Nội",
                    "Trí tuệ nhân tạo, thị giác máy tính và xử lý ngôn ngữ tự nhiên");

                dbContext.ReviewerRequests.Add(reviewerRequest);
                await dbContext.SaveChangesAsync(cancellationToken);
            }
        }
    }
}