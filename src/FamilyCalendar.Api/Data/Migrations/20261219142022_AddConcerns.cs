using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FamilyCalendar.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddConcerns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddUniqueConstraint(
                name: "AK_Members_FamilyId_Id",
                table: "Members",
                columns: new[] { "FamilyId", "Id" });

            migrationBuilder.AddUniqueConstraint(
                name: "AK_Events_FamilyId_Id",
                table: "Events",
                columns: new[] { "FamilyId", "Id" });

            migrationBuilder.CreateTable(
                name: "Concerns",
                columns: table => new
                {
                    EventId = table.Column<Guid>(type: "uuid", nullable: false),
                    MemberId = table.Column<Guid>(type: "uuid", nullable: false),
                    FamilyId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Concerns", x => new { x.EventId, x.MemberId });
                    table.ForeignKey(
                        name: "FK_Concerns_Events_FamilyId_EventId",
                        columns: x => new { x.FamilyId, x.EventId },
                        principalTable: "Events",
                        principalColumns: new[] { "FamilyId", "Id" },
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Concerns_Members_FamilyId_MemberId",
                        columns: x => new { x.FamilyId, x.MemberId },
                        principalTable: "Members",
                        principalColumns: new[] { "FamilyId", "Id" });
                });

            migrationBuilder.CreateIndex(
                name: "IX_Concerns_FamilyId_EventId",
                table: "Concerns",
                columns: new[] { "FamilyId", "EventId" });

            migrationBuilder.CreateIndex(
                name: "IX_Concerns_FamilyId_MemberId",
                table: "Concerns",
                columns: new[] { "FamilyId", "MemberId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Concerns");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_Members_FamilyId_Id",
                table: "Members");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_Events_FamilyId_Id",
                table: "Events");
        }
    }
}
