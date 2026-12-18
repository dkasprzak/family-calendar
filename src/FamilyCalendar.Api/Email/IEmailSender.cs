namespace FamilyCalendar.Api.Email;

public sealed record EmailMessage(string To, string Subject, string Text);

public interface IEmailSender
{
    /// <exception cref="EmailNotSentException">The mail server did not accept the message.</exception>
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken);
}

public sealed class EmailNotSentException(Exception inner) : Exception("The email could not be sent.", inner);
