using ConferenceAI.Utilities.Security;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace ConferenceAI.API.IntegrationTests;

public class PasswordHasherDependencyTests
{
    [Fact]
    public void PasswordHasherService_IsRegistered()
    {
        using var factory =
            new WebApplicationFactory<Program>()
                .WithWebHostBuilder(builder =>
                {
                    builder.UseEnvironment("Test");
                });

        using var scope =
            factory.Services.CreateScope();

        var service =
            scope.ServiceProvider
                .GetService<IPasswordHasherService>();

        Assert.NotNull(service);
        Assert.IsType<PasswordHasherService>(service);
    }
}