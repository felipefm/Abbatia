using System.Globalization;
using System.Text;

namespace Scriptorium.API.Calendar;

/// <summary>Um dia do calendário como evento de dia inteiro.</summary>
public sealed record IcsDayEvent(DateOnly Date, string Summary, string? Description);

/// <summary>
/// Gera um arquivo iCalendar (RFC 5545) com eventos de dia inteiro — o
/// formato que Google Agenda, Apple Calendário e Outlook aceitam para
/// importar ou assinar (webcal://). Sem dependência externa: o formato é
/// pequeno o bastante para escrever à mão.
/// </summary>
public static class IcsWriter
{
    public static string Write(string calendarName, string uidSuffix, IEnumerable<IcsDayEvent> events, DateTimeOffset stamp)
    {
        var builder = new StringBuilder();
        void Line(string text) => AppendFolded(builder, text);

        Line("BEGIN:VCALENDAR");
        Line("VERSION:2.0");
        Line("PRODID:-//Abbatia//Scriptorium//PT-BR");
        Line("CALSCALE:GREGORIAN");
        Line("METHOD:PUBLISH");
        Line($"X-WR-CALNAME:{Escape(calendarName)}");
        Line("X-WR-TIMEZONE:America/Sao_Paulo");
        // Sugestão de atualização para quem assina: a cada 12 horas.
        Line("REFRESH-INTERVAL;VALUE=DURATION:PT12H");
        Line("X-PUBLISHED-TTL:PT12H");

        var dtStamp = stamp.UtcDateTime.ToString("yyyyMMdd'T'HHmmss'Z'", CultureInfo.InvariantCulture);
        foreach (var day in events)
        {
            Line("BEGIN:VEVENT");
            Line($"UID:{day.Date:yyyyMMdd}-{uidSuffix}@abbatia");
            Line($"DTSTAMP:{dtStamp}");
            Line($"DTSTART;VALUE=DATE:{day.Date:yyyyMMdd}");
            Line($"DTEND;VALUE=DATE:{day.Date.AddDays(1):yyyyMMdd}");
            Line($"SUMMARY:{Escape(day.Summary)}");
            if (!string.IsNullOrWhiteSpace(day.Description))
            {
                Line($"DESCRIPTION:{Escape(day.Description)}");
            }
            Line("TRANSP:TRANSPARENT");
            Line("END:VEVENT");
        }

        Line("END:VCALENDAR");
        return builder.ToString();
    }

    /// <summary>Escapa os caracteres especiais de um valor de texto (RFC 5545, 3.3.11).</summary>
    public static string Escape(string text) => text
        .Replace("\\", "\\\\", StringComparison.Ordinal)
        .Replace(";", "\\;", StringComparison.Ordinal)
        .Replace(",", "\\,", StringComparison.Ordinal)
        .Replace("\r\n", "\\n", StringComparison.Ordinal)
        .Replace("\n", "\\n", StringComparison.Ordinal);

    /// <summary>
    /// Linhas de no máximo 75 octetos (UTF-8), continuadas com CRLF + espaço,
    /// sem partir um caractere multibyte ao meio (RFC 5545, 3.1).
    /// </summary>
    private static void AppendFolded(StringBuilder builder, string line)
    {
        var octets = 0;
        var limit = 75;
        var index = 0;
        while (index < line.Length)
        {
            var length = char.IsSurrogatePair(line, index) ? 2 : 1;
            var size = Encoding.UTF8.GetByteCount(line.AsSpan(index, length));
            if (octets + size > limit)
            {
                builder.Append("\r\n ");
                octets = 0;
                limit = 74; // o espaço inicial conta
            }
            builder.Append(line, index, length);
            octets += size;
            index += length;
        }
        builder.Append("\r\n");
    }
}
