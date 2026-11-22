using ConferenceAI.Core.Domain.Conferences;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class ConferenceConfiguration : IEntityTypeConfiguration<Conference>
{
    public void Configure(EntityTypeBuilder<Conference> builder)
    {
        builder.ToTable("Conferences");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Title)
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(x => x.Acronym)
            .HasMaxLength(50)
            .IsRequired();

        builder.HasIndex(x => x.Acronym)
            .IsUnique();

        builder.Property(x => x.Description)
            .HasMaxLength(4000)
            .IsRequired();

        builder.Property(x => x.Theme)
            .HasMaxLength(300);

        builder.Property(x => x.Location)
            .HasMaxLength(300);

        builder.Property(x => x.ReviewCriteria)
            .HasMaxLength(4000);

        builder.Property(x => x.Status)
            .HasConversion<int>()
            .IsRequired();

        builder.HasMany(x => x.Topics)
            .WithOne(x => x.Conference)
            .HasForeignKey(x => x.ConferenceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Deadlines)
            .WithOne(x => x.Conference)
            .HasForeignKey(x => x.ConferenceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.ReviewCriteriaList)
            .WithOne(x => x.Conference)
            .HasForeignKey(x => x.ConferenceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Papers)
            .WithOne(x => x.Conference)
            .HasForeignKey(x => x.ConferenceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

