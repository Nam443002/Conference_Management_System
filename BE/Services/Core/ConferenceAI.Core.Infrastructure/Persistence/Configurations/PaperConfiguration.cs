using ConferenceAI.Core.Domain.Papers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class PaperConfiguration : IEntityTypeConfiguration<Paper>
{
    public void Configure(EntityTypeBuilder<Paper> builder)
    {
        builder.ToTable("Papers");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Code)
            .HasMaxLength(50)
            .IsRequired();

        builder.HasIndex(x => x.Code)
            .IsUnique();

        builder.Property(x => x.Title)
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(x => x.Abstract)
            .HasMaxLength(5000)
            .IsRequired();

        builder.Property(x => x.Keywords)
            .HasMaxLength(500);

        builder.Property(x => x.Status)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.PlagiarismRate)
            .HasPrecision(5, 2);

        builder.Property(x => x.PlagiarismStatus)
            .HasMaxLength(50);

        builder.Property(x => x.AiSummary)
            .HasMaxLength(4000);

        builder.HasOne(x => x.PrimaryTopic)
            .WithMany()
            .HasForeignKey(x => x.PrimaryTopicId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasMany(x => x.Authors)
            .WithOne(x => x.Paper)
            .HasForeignKey(x => x.PaperId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Versions)
            .WithOne(x => x.Paper)
            .HasForeignKey(x => x.PaperId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.ReviewAssignments)
            .WithOne(x => x.Paper)
            .HasForeignKey(x => x.PaperId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Decisions)
            .WithOne(x => x.Paper)
            .HasForeignKey(x => x.PaperId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.StatusHistories)
            .WithOne(x => x.Paper)
            .HasForeignKey(x => x.PaperId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.ConferenceId, x.Status });
        builder.HasIndex(x => x.SubmittedByUserId);

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

