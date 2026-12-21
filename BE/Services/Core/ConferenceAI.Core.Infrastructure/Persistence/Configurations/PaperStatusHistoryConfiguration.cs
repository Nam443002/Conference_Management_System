using ConferenceAI.Core.Domain.Papers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class PaperStatusHistoryConfiguration : IEntityTypeConfiguration<PaperStatusHistory>
{
    public void Configure(EntityTypeBuilder<PaperStatusHistory> builder)
    {
        builder.ToTable("PaperStatusHistories");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.FromStatus)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.ToStatus)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.ChangedByUserId)
            .IsRequired();

        builder.Property(x => x.ChangedAt)
            .IsRequired();

        builder.Property(x => x.Note)
            .HasMaxLength(1000);

        builder.HasIndex(x => new { x.PaperId, x.ChangedAt });
    }
}

