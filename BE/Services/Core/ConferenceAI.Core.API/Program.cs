using ConferenceAI.Core.API.Middlewares;
using ConferenceAI.Core.Application;
using ConferenceAI.Core.Infrastructure;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.Core.Infrastructure.Persistence.Seed;
using ConferenceAI.Utilities.Security;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddOpenApi();

builder.Services.AddCoreApplication();

builder.Services.AddCoreInfrastructure(
    builder.Configuration,
    builder.Environment);

builder.Services.AddCors(options =>
{
    options.AddPolicy(
        "Frontend",
        policy =>
        {
            policy
                .WithOrigins(
                    "http://localhost:5173",
                    "http://localhost:3000")
                .AllowAnyHeader()
                .AllowAnyMethod();
        });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// Đặt sớm để bắt lỗi từ những middleware và controller phía sau.
app.UseMiddleware<ExceptionHandlingMiddleware>();

// Integration Test chạy HTTP nội bộ nên không chuyển hướng HTTPS.
if (!app.Environment.IsEnvironment("Test"))
{
    app.UseHttpsRedirection();
}

app.UseCors("Frontend");

app.UseAuthentication();

app.UseAuthorization();

app.MapControllers();

// Test không được tự động migrate hoặc seed database thật.
if (!app.Environment.IsEnvironment("Test"))
{
    using var scope = app.Services.CreateScope();

    var dbContext = scope.ServiceProvider
        .GetRequiredService<ConferenceDbContext>();

    var passwordHasher = scope.ServiceProvider
        .GetRequiredService<IPasswordHasherService>();

    var configuration = scope.ServiceProvider
        .GetRequiredService<IConfiguration>();

    var loggerFactory = scope.ServiceProvider
        .GetRequiredService<ILoggerFactory>();

    var seederLogger = loggerFactory
        .CreateLogger("DatabaseSeeder");

    await DatabaseSeeder.SeedAsync(
        dbContext,
        passwordHasher,
        configuration,
        seederLogger);
}

app.Run();

// Cho phép WebApplicationFactory<Program> truy cập entry point.
public partial class Program;
