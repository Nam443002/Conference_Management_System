using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class ReviewCriteriaScoreConfiguration : IEntityTypeConfiguration<ReviewCriteriaScore>
{
    public void Configure(EntityTypeBuilder<ReviewCriteriaScore> builder)
    {
        builder.ToTable("ReviewCriteriaScores");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Score)
            .HasPrecision(5, 2)
            .IsRequired();

        builder.Property(x => x.Comments)
            .HasMaxLength(1000);

        builder.HasOne(x => x.ReviewCriterion)
            .WithMany()
            .HasForeignKey(x => x.ReviewCriterionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.ReviewId, x.ReviewCriterionId })
            .IsUnique();
    }
}

