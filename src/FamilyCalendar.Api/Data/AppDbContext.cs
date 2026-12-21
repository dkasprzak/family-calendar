using FamilyCalendar.Api.Accounts;
using FamilyCalendar.Api.Events;
using FamilyCalendar.Api.Families;
using FamilyCalendar.Api.Login;
using FamilyCalendar.Api.Sessions;
using Microsoft.EntityFrameworkCore;

namespace FamilyCalendar.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Account> Accounts => Set<Account>();

    public DbSet<Family> Families => Set<Family>();

    public DbSet<Member> Members => Set<Member>();

    /// <summary>For writing. To show Events, read <see cref="EventVisibility.EventsVisibleTo"/>.</summary>
    public DbSet<Event> Events => Set<Event>();

    public DbSet<Concern> Concerns => Set<Concern>();

    public DbSet<Invite> Invites => Set<Invite>();

    public DbSet<LoginRequest> LoginRequests => Set<LoginRequest>();

    public DbSet<Session> Sessions => Set<Session>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Account>(account =>
        {
            account.Property(a => a.Email).HasMaxLength(EmailAddress.MaxLength);
            account.HasIndex(a => a.Email).IsUnique();
            account.Property(a => a.TextSize).HasConversion<string>().HasMaxLength(20);
        });

        model.Entity<Family>(family => family.Property(f => f.Name).HasMaxLength(Family.MaxNameLength));

        model.Entity<Member>(member =>
        {
            member.Property(m => m.Name).HasMaxLength(Member.MaxNameLength);
            member.Property(m => m.Role).HasConversion<string>().HasMaxLength(20);
            member.HasOne<Family>().WithMany().HasForeignKey(m => m.FamilyId).OnDelete(DeleteBehavior.Cascade);
            member.HasOne<Account>().WithMany().HasForeignKey(m => m.AccountId).OnDelete(DeleteBehavior.SetNull);
            member.HasIndex(m => new { m.FamilyId, m.AccountId }).IsUnique();
            member.HasIndex(m => new { m.FamilyId, m.Position }).IsUnique();
        });

        model.Entity<Event>(calendarEvent =>
        {
            calendarEvent.Property(e => e.Title).HasMaxLength(Event.MaxTitleLength);
            calendarEvent.Property(e => e.Place).HasMaxLength(Event.MaxPlaceLength);
            calendarEvent.Property(e => e.Note).HasMaxLength(Event.MaxNoteLength);
            calendarEvent.HasOne<Family>().WithMany().HasForeignKey(e => e.FamilyId).OnDelete(DeleteBehavior.Cascade);
            calendarEvent.HasOne<Member>().WithMany().HasForeignKey(e => e.AuthorId).OnDelete(DeleteBehavior.NoAction);
            calendarEvent.HasIndex(e => new { e.FamilyId, e.Date });
        });

        model.Entity<Concern>(concern =>
        {
            concern.HasKey(c => new { c.EventId, c.MemberId });
            concern.HasOne<Event>().WithMany(e => e.Concerns)
                .HasForeignKey(c => new { c.FamilyId, c.EventId })
                .HasPrincipalKey(e => new { e.FamilyId, e.Id })
                .OnDelete(DeleteBehavior.Cascade);
            // Deleting a Member must not quietly turn their Events into ones of the whole Family.
            concern.HasOne(c => c.Member).WithMany()
                .HasForeignKey(c => new { c.FamilyId, c.MemberId })
                .HasPrincipalKey(m => new { m.FamilyId, m.Id })
                .OnDelete(DeleteBehavior.NoAction);
        });

        model.Entity<Invite>(invite =>
        {
            invite.HasIndex(i => i.TokenHash).IsUnique();
            // Both point into the Family of the Invite, so that it cannot hand out a Member of another one.
            invite.HasOne<Member>().WithMany()
                .HasForeignKey(i => new { i.FamilyId, i.MemberId })
                .HasPrincipalKey(m => new { m.FamilyId, m.Id })
                .OnDelete(DeleteBehavior.Cascade);
            invite.HasOne<Member>().WithMany()
                .HasForeignKey(i => new { i.FamilyId, i.InvitedById })
                .HasPrincipalKey(m => new { m.FamilyId, m.Id })
                .OnDelete(DeleteBehavior.NoAction);
            // At most one Invite of a Member can be used; a new one replaces the one before.
            invite.HasIndex(i => i.MemberId).IsUnique().HasFilter("\"UsedAt\" IS NULL AND \"RevokedAt\" IS NULL");
        });

        model.Entity<LoginRequest>(login =>
        {
            login.Property(l => l.Email).HasMaxLength(EmailAddress.MaxLength);
            login.HasIndex(l => l.Email);
            login.HasIndex(l => l.LinkTokenHash).IsUnique();
        });

        model.Entity<Session>(session =>
        {
            session.Property(s => s.Email).HasMaxLength(EmailAddress.MaxLength);
            session.HasIndex(s => s.Email);
            session.HasIndex(s => s.TokenHash).IsUnique();
            session.HasOne<Account>().WithMany().HasForeignKey(s => s.AccountId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
