using Scriptorium.Domain.Enums;

namespace Scriptorium.Application.Calendar1962;

/// <summary>
/// Festa PRÓPRIA de uma camada do calendário de 1962 (Brasil ou FSSPX), vinda
/// de <c>Scriptorium/data/calendario-1962/camadas.json</c> (importação única
/// do Ordo — ver PROVENIENCIA.md lá). A data-base é fixa
/// (<see cref="MonthDay"/>) ou relativa à Páscoa (<see cref="DaysFromEaster"/>);
/// em que dia ela realmente é celebrada num ano (ou se é transferida) é
/// decidido por <see cref="LayerPrecedence"/>.
/// </summary>
public sealed record LayerFeast(
    string Layer,
    int OrdoId,
    string Name,
    string? Title,
    int Rank,
    LiturgicalColor Color,
    (int Month, int Day)? MonthDay,
    int? DaysFromEaster)
{
    /// <summary>Nome completo para exibição: "Santa Rosa de Lima, Virgem".</summary>
    public string DisplayName => string.IsNullOrWhiteSpace(Title) ? Name : $"{Name}, {Title}";

    /// <summary>Data-base da festa no ano dado (null se não existir nele — ex.: 29/02 em ano comum).</summary>
    public DateOnly? BaseDate(int year)
    {
        if (DaysFromEaster is int offset)
        {
            return LiturgicalDates.Easter(year).AddDays(offset);
        }

        if (MonthDay is (int month, int day) && day <= DateTime.DaysInMonth(year, month))
        {
            return new DateOnly(year, month, day);
        }

        return null;
    }
}

/// <summary>Camadas de calendário além do universal.</summary>
public static class CalendarLayers
{
    public const string Universal = "universal";
    public const string Brasil = "brasil";
    public const string Fsspx = "fsspx";

    /// <summary>Ordem de exibição/desempate entre camadas próprias.</summary>
    public static readonly IReadOnlyList<string> Proper = [Brasil, Fsspx];
}
