using ConferenceAI.Constants.Authorization;
using ConferenceAI.Core.Domain.Identity;

namespace ConferenceAI.Domain.Tests;

public class UserDomainTests
{
    [Fact]
    public void Constructor_ValidInputs_CreatesUserWithPendingVerification()
    {
        var user = new User(
            "Nguyen Van A",
            "Author@huce.edu.vn",
            "hashed_secret",
            "HUCE",
            "Vietnam");

        Assert.Equal("Nguyen Van A", user.FullName);
        Assert.Equal("author@huce.edu.vn", user.Email); // Lowercase
        Assert.Equal(UserStatus.PendingVerification, user.Status);
        Assert.Null(user.EmailVerifiedAt);
    }

    [Fact]
    public void VerifyEmail_ActivatesUser()
    {
        var user = new User("Name", "email@test.com", "hash", "Org", "Country");
        user.VerifyEmail();

        Assert.Equal(UserStatus.Active, user.Status);
        Assert.NotNull(user.EmailVerifiedAt);
    }

    [Fact]
    public void LockAndUnlock_ChangesStatus()
    {
        var user = new User("Name", "email@test.com", "hash", "Org", "Country");
        user.VerifyEmail();
        Assert.Equal(UserStatus.Active, user.Status);

        user.Lock();
        Assert.Equal(UserStatus.Locked, user.Status);

        user.Unlock();
        Assert.Equal(UserStatus.Active, user.Status);
    }

    [Fact]
    public void ChangePassword_ValidHash_UpdatesPasswordHash()
    {
        var user = new User("Name", "email@test.com", "old_hash", "Org", "Country");
        user.ChangePassword("new_hashed_password");

        Assert.Equal("new_hashed_password", user.PasswordHash);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void ChangePassword_InvalidHash_ThrowsArgumentException(string? invalidHash)
    {
        var user = new User("Name", "email@test.com", "old_hash", "Org", "Country");
        Assert.Throws<ArgumentException>(() => user.ChangePassword(invalidHash!));
    }
}
