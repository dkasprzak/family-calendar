using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FamilyCalendar.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddTextSize : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "TextSize",
                table: "Accounts",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Standard");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TextSize",
                table: "Accounts");
        }
    }
}
