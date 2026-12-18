using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using FamilyCalendar.Api.Email;

namespace FamilyCalendar.Api.Tests.Infrastructure;

public sealed class FakeEmailSender : IEmailSender
{
    private readonly ConcurrentQueue<EmailMessage> _sent = new();

    public bool IsDown { get; set; }

    public IReadOnlyList<EmailMessage> Sent => [.. _sent];

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        if (IsDown)
        {
            throw new EmailNotSentException(new IOException("The mail server is down."));
        }

        _sent.Enqueue(message);
        return Task.CompletedTask;
    }
}

public static partial class LoginEmail
{
    public static string Code(this EmailMessage message) => CodePattern().Match(message.Text).Value;

    public static string LinkToken(this EmailMessage message) => LinkPattern().Match(message.Text).Groups[1].Value;

    [GeneratedRegex(@"\b\d{6}\b")]
    private static partial Regex CodePattern();

    [GeneratedRegex(@"http://localhost:8080/login/link#(\S+)")]
    private static partial Regex LinkPattern();
}
