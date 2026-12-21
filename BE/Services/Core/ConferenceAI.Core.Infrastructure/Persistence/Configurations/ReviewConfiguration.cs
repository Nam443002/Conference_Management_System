using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class ReviewConfiguration : IEntityTypeConfiguration<Review>
{
    public void Configure(EntityTypeBuilder<Review> builder)
    {
        builder.ToTable("Reviews");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Score)
            .HasPrecision(5, 2)
            .IsRequired();

        builder.Property(x => x.EvaluationSummary)
            .HasMaxLength(2000)
            .IsRequired();

        builder.Property(x => x.Strengths)
            .HasMaxLength(4000);

        builder.Property(x => x.Weaknesses)
            .HasMaxLength(4000);

        builder.Property(x => x.DetailedComments)
            .HasMaxLength(8000);

        builder.Property(x => x.ConfidentialCommentsToChair)
            .HasMaxLength(4000);

        builder.Property(x => x.Recommendation)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.Status)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.SubmittedAt);

        builder.Ignore(x => x.DomainEvents);

        builder.HasMany(x => x.CriteriaScores)
            .WithOne(x => x.Review)
            .HasForeignKey(x => x.ReviewId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => x.AssignmentId)
            .IsUnique();

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

