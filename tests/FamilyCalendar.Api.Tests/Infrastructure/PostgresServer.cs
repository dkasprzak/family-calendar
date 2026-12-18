using FamilyCalendar.Api.Tests.Infrastructure;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(PostgresServer))]

namespace FamilyCalendar.Api.Tests.Infrastructure;

/// <summary>One real PostgreSQL server shared by the whole test run.</summary>
public sealed class PostgresServer : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:18-alpine").Build();

    public async ValueTask InitializeAsync() => await _container.StartAsync();

    public async ValueTask DisposeAsync() => await _container.DisposeAsync();

    /// <summary>A connection string to a database nobody else uses; the app creates it on startup.</summary>
    public string NewDatabase() =>
        new Npgsql.NpgsqlConnectionStringBuilder(_container.GetConnectionString())
        {
            Database = $"test_{Guid.NewGuid():N}",
            // Idle connections of finished tests would otherwise add up to the server's limit.
            Pooling = false,
        }.ConnectionString;
}
