using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ConferenceAI.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddUserAcademicProof : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AcademicProofFileName",
                table: "Users",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AcademicProofFilePath",
                table: "Users",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AcademicProofFileName",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "AcademicProofFilePath",
                table: "Users");
        }
    }
}
