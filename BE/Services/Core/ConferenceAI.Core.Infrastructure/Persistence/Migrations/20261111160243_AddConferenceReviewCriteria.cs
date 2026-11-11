using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ConferenceAI.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddConferenceReviewCriteria : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ReviewCriteria",
                table: "Conferences",
                type: "character varying(4000)",
                maxLength: 4000,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ReviewCriteria",
                table: "Conferences");
        }
    }
}
