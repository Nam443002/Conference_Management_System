using ConferenceAI.Core.Domain.Conferences;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class ReviewCriterionConfiguration : IEntityTypeConfiguration<ReviewCriterion>
{
    public void Configure(EntityTypeBuilder<ReviewCriterion> builder)
    {
        builder.ToTable("ReviewCriteria");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Name)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(x => x.Description)
            .HasMaxLength(1000);

        builder.Property(x => x.Weight)
            .HasPrecision(5, 2)
            .IsRequired();

        builder.Property(x => x.MaxScore)
            .HasPrecision(5, 2)
            .IsRequired();

        builder.HasIndex(x => new { x.ConferenceId, x.Name });

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

