using ConferenceAI.Core.Domain.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class UserConfiguration :
    IEntityTypeConfiguration<User>
{
    public void Configure(
        EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Users");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.FullName)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(x => x.Email)
            .HasMaxLength(255)
            .IsRequired();

        builder.HasIndex(x => x.Email)
            .IsUnique();

        builder.Property(x => x.PasswordHash)
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(x => x.Organization)
            .HasMaxLength(300)
            .IsRequired();

        builder.Property(x => x.Country)
            .HasMaxLength(100)
            .IsRequired();

        // UC-11: Extended profile fields
        builder.Property(x => x.AcademicTitle)
            .HasMaxLength(100);

        builder.Property(x => x.Department)
            .HasMaxLength(300);

        builder.Property(x => x.PhoneNumber)
            .HasMaxLength(30);

        builder.Property(x => x.Orcid)
            .HasMaxLength(50);

        builder.Property(x => x.ResearchFields)
            .HasMaxLength(1000);

        builder.Property(x => x.ProfileUrl)
            .HasMaxLength(500);

        builder.Property(x => x.AvatarUrl)
            .HasMaxLength(500);

        builder.Property(x => x.AcademicProofFileName)
            .HasMaxLength(255);

        builder.Property(x => x.AcademicProofFilePath)
            .HasMaxLength(500);

        builder.Property(x => x.Status)
            .HasConversion<int>()
            .IsRequired();

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}