using ConferenceAI.Core.Domain.Papers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class PaperVersionConfiguration : IEntityTypeConfiguration<PaperVersion>
{
    public void Configure(EntityTypeBuilder<PaperVersion> builder)
    {
        builder.ToTable("PaperVersions");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.FileName)
            .HasMaxLength(255)
            .IsRequired();

        builder.Property(x => x.SubmissionNotes)
            .HasMaxLength(1000);

        builder.HasIndex(x => new { x.PaperId, x.VersionNumber })
            .IsUnique();

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

