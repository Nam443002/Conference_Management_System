using ConferenceAI.Core.API.Middlewares;
using ConferenceAI.Core.Application;
using ConferenceAI.Core.Infrastructure;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.Core.Infrastructure.Persistence.Seed;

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
                .WithOrigins("http://localhost:5173")
                .AllowAnyHeader()
                .AllowAnyMethod();
        });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// Đặt sớm để bắt lỗi từ middleware và controller phía sau.
app.UseMiddleware<ExceptionHandlingMiddleware>();

// Integration Test chạy HTTP nội bộ nên không chuyển hướng HTTPS.
if (!app.Environment.IsEnvironment("Test"))
{
    app.UseHttpsRedirection();
}

app.UseCors("Frontend");

// Authentication phải đứng trước Authorization.
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Test không tự động migrate hoặc seed database thật.
if (!app.Environment.IsEnvironment("Test"))
{
    using var scope = app.Services.CreateScope();

    var dbContext = scope.ServiceProvider
        .GetRequiredService<ConferenceDbContext>();

    await DatabaseSeeder.SeedAsync(dbContext);
}

app.Run();

// Cho phép WebApplicationFactory<Program> truy cập entry point.
public partial class Program;
