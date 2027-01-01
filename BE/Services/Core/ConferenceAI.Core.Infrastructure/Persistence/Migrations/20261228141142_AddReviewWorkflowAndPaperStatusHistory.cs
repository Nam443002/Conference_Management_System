using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ConferenceAI.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddReviewWorkflowAndPaperStatusHistory : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "Reviews",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "SubmittedAt",
                table: "Reviews",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsPublished",
                table: "Decisions",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTime>(
                name: "PublishedAt",
                table: "Decisions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "PublishedByUserId",
                table: "Decisions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "PaperStatusHistories",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PaperId = table.Column<Guid>(type: "uuid", nullable: false),
                    FromStatus = table.Column<int>(type: "integer", nullable: false),
                    ToStatus = table.Column<int>(type: "integer", nullable: false),
                    ChangedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ChangedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PaperStatusHistories", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PaperStatusHistories_Papers_PaperId",
                        column: x => x.PaperId,
                        principalTable: "Papers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PaperStatusHistories_PaperId_ChangedAt",
                table: "PaperStatusHistories",
                columns: new[] { "PaperId", "ChangedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PaperStatusHistories");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "SubmittedAt",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "IsPublished",
                table: "Decisions");

            migrationBuilder.DropColumn(
                name: "PublishedAt",
                table: "Decisions");

            migrationBuilder.DropColumn(
                name: "PublishedByUserId",
                table: "Decisions");
        }
    }
}
