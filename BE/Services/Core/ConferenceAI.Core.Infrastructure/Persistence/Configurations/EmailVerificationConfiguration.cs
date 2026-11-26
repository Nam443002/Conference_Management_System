using ConferenceAI.Core.Domain.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class EmailVerificationConfiguration :
    IEntityTypeConfiguration<EmailVerification>
{
    public void Configure(
        EntityTypeBuilder<EmailVerification> builder)
    {
        builder.ToTable("EmailVerifications");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.TokenHash)
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(x => x.CreatedAt)
            .IsRequired();

        builder.Property(x => x.ExpiresAt)
            .IsRequired();

        builder.Property(x => x.Purpose)
            .HasDefaultValue(EmailVerificationPurpose.EmailVerification)
            .IsRequired();

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new
        {
            x.UserId,
            x.TokenHash
        });

        builder.HasQueryFilter(
            x => !x.User.IsDeleted);
    }
}