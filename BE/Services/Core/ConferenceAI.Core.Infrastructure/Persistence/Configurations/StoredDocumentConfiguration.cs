using ConferenceAI.Core.Domain.Documents;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public sealed class StoredDocumentConfiguration : IEntityTypeConfiguration<StoredDocument>
{
    public void Configure(EntityTypeBuilder<StoredDocument> builder)
    {
        builder.ToTable("StoredDocuments");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.FileId)
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(x => x.OriginalFileName)
            .HasMaxLength(255)
            .IsRequired();

        builder.Property(x => x.ContentType)
            .HasMaxLength(100)
            .IsRequired();

        builder.HasIndex(x => x.FileId)
            .IsUnique();

        builder.HasIndex(x => x.OwnerId);
    }
}
