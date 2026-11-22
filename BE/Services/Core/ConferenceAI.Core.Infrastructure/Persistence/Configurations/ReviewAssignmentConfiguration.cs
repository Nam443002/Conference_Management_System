using ConferenceAI.Core.Domain.Reviews;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class ReviewAssignmentConfiguration : IEntityTypeConfiguration<ReviewAssignment>
{
    public void Configure(EntityTypeBuilder<ReviewAssignment> builder)
    {
        builder.ToTable("ReviewAssignments");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Status)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.InvitationNote)
            .HasMaxLength(1000);

        builder.Property(x => x.ResponseReason)
            .HasMaxLength(1000);

        builder.HasOne(x => x.Review)
            .WithOne(x => x.Assignment)
            .HasForeignKey<Review>(x => x.AssignmentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new { x.PaperId, x.ReviewerId })
            .IsUnique();

        builder.HasIndex(x => x.ReviewerId);

        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

