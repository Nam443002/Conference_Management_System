using ConferenceAI.Utilities.Security;

namespace ConferenceAI.Application.Tests;

public class PasswordHasherServiceTests
{
    private readonly PasswordHasherService _service =
        new();

    [Fact]
    public void Hash_ReturnsHashDifferentFromPassword()
    {
        const string password =
            "StrongPassword@123";

        var passwordHash =
            _service.Hash(password);

        Assert.NotEmpty(passwordHash);
        Assert.NotEqual(password, passwordHash);
    }

    [Fact]
    public void Hash_SamePassword_ReturnsDifferentHashes()
    {
        const string password =
            "StrongPassword@123";

        var firstHash =
            _service.Hash(password);

        var secondHash =
            _service.Hash(password);

        Assert.NotEqual(firstHash, secondHash);
    }

    [Fact]
    public void Verify_CorrectPassword_ReturnsTrue()
    {
        const string password =
            "StrongPassword@123";

        var passwordHash =
            _service.Hash(password);

        var result = _service.Verify(
            password,
            passwordHash);

        Assert.True(result);
    }

    [Fact]
    public void Verify_IncorrectPassword_ReturnsFalse()
    {
        const string password =
            "StrongPassword@123";

        var passwordHash =
            _service.Hash(password);

        var result = _service.Verify(
            "WrongPassword@123",
            passwordHash);

        Assert.False(result);
    }

    [Fact]
    public void Verify_EmptyHash_ReturnsFalse()
    {
        var result = _service.Verify(
            "StrongPassword@123",
            string.Empty);

        Assert.False(result);
    }

    [Fact]
    public void Hash_EmptyPassword_ThrowsException()
    {
        Assert.Throws<ArgumentException>(
            () => _service.Hash(string.Empty));
    }
}