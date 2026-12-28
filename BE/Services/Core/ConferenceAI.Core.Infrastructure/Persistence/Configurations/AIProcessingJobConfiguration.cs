using ConferenceAI.Core.Domain.Documents;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public sealed class AIProcessingJobConfiguration : IEntityTypeConfiguration<AIProcessingJob>
{
    public void Configure(EntityTypeBuilder<AIProcessingJob> builder)
    {
        builder.ToTable("AIProcessingJobs");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.DocumentId)
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(x => x.Status)
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(x => x.Message)
            .HasMaxLength(AIProcessingJob.MaxMessageLength)
            .IsRequired();

        builder.Property(x => x.ErrorCode)
            .HasMaxLength(100);

        builder.HasIndex(x => new { x.OwnerId, x.DocumentId });

        builder.HasIndex(x => new { x.Status, x.UpdatedAtUtc });
    }
}
