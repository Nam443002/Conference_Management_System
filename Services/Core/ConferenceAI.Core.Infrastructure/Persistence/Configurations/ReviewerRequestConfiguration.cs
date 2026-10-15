using ConferenceAI.Core.Domain.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ConferenceAI.Core.Infrastructure.Persistence.Configurations;

public class ReviewerRequestConfiguration :
    IEntityTypeConfiguration<ReviewerRequest>
{
    public void Configure(
        EntityTypeBuilder<ReviewerRequest> builder)
    {
        builder.ToTable("ReviewerRequests");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Institution)
            .HasMaxLength(300)
            .IsRequired();

        builder.Property(x => x.Expertise)
            .HasMaxLength(1000)
            .IsRequired();

        builder.Property(x => x.Status)
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.RejectionReason)
            .HasMaxLength(1000);

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => new
        {
            x.UserId,
            x.Status
        });

        builder.HasQueryFilter(
            x => !x.IsDeleted &&
                !x.User.IsDeleted);
    }
}