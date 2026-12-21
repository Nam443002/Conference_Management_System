using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class DecisionConfiguration : IEntityTypeConfiguration<Decision>
{
    public void Configure(EntityTypeBuilder<Decision> builder)
    {
        builder.ToTable("Decisions");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.DecisionType)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.CommentsToAuthor)
            .HasMaxLength(4000);

        builder.Property(x => x.InternalNotes)
            .HasMaxLength(4000);

        builder.Property(x => x.IsPublished)
            .IsRequired();

        builder.Property(x => x.PublishedAt);

        builder.Property(x => x.PublishedByUserId);

        builder.HasIndex(x => x.PaperId);
        builder.HasIndex(x => x.DecidedByUserId);

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

