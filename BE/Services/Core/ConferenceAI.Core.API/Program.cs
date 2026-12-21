using System.Text.Json;
using System.Text.Json.Serialization;
using ConferenceAI.Core.API.Middlewares;
using ConferenceAI.Core.Application;
using ConferenceAI.Core.Infrastructure;
using ConferenceAI.Core.Infrastructure.Persistence;
using ConferenceAI.Core.Infrastructure.Persistence.Seed;
using ConferenceAI.Utilities.Security;

var builder = WebApplication.CreateBuilder(args);

builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new FlexibleGuidJsonConverter());
        options.JsonSerializerOptions.Converters.Add(new FlexibleNullableGuidJsonConverter());
    });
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

internal sealed class FlexibleGuidJsonConverter : JsonConverter<Guid>
{
    public override Guid Read(
        ref Utf8JsonReader reader,
        Type typeToConvert,
        JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.String)
        {
            var value = reader.GetString();
            if (Guid.TryParse(value, out var parsed))
            {
                return parsed;
            }
        }

        throw new JsonException("Giá trị Guid không hợp lệ.");
    }

    public override void Write(
        Utf8JsonWriter writer,
        Guid value,
        JsonSerializerOptions options)
    {
        writer.WriteStringValue(value.ToString("D"));
    }
}

internal sealed class FlexibleNullableGuidJsonConverter : JsonConverter<Guid?>
{
    public override Guid? Read(
        ref Utf8JsonReader reader,
        Type typeToConvert,
        JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null)
        {
            return null;
        }

        if (reader.TokenType == JsonTokenType.String)
        {
            var value = reader.GetString();
            if (string.IsNullOrWhiteSpace(value))
            {
                return null;
            }

            if (Guid.TryParse(value, out var parsed))
            {
                return parsed;
            }
        }

        throw new JsonException("Giá trị Guid không hợp lệ.");
    }

    public override void Write(
        Utf8JsonWriter writer,
        Guid? value,
        JsonSerializerOptions options)
    {
        if (value.HasValue)
        {
            writer.WriteStringValue(value.Value.ToString("D"));
        }
        else
        {
            writer.WriteNullValue();
        }
    }
}
