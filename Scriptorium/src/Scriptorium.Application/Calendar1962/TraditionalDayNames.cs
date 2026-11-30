using Scriptorium.Application.DTOs;

namespace Scriptorium.Application.Calendar1962;

/// <summary>
/// Nome do DIA no calendário de 1962. Quase sempre é o nome da missa; a
/// exceção são as férias que repetem a missa de outro dia, para as quais o
/// motor devolve só "Feria":
/// <list type="bullet">
/// <item>no Temporal, o nome vem pronto no campo tempora ("Terça-feira depois do Domingo in Albis");</item>
/// <item>no tempo do Natal (missas do Oitavário do Natal e da Epifania repetidas), o dia
///   é nomeado pela data ("4 de janeiro"), como faz o Ordo.</item>
/// </list>
/// Regras validadas contra o Ordo em 693 de 694 férias de 2026 a 2030 (ver
/// Scriptorium/data/calendario-1962/PROVENIENCIA.md).
/// </summary>
public static class TraditionalDayNames
{
    private const string GenericFeria = "Feria";

    private static readonly string[] Months =
    [
        "janeiro", "fevereiro", "março", "abril", "maio", "junho",
        "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
    ];

    public static string DayName(DateOnly date, TraditionalMassResult mass)
    {
        if (!string.Equals(mass.Title, GenericFeria, StringComparison.OrdinalIgnoreCase))
        {
            return mass.Title;
        }

        if (!string.IsNullOrWhiteSpace(mass.TemporaTitle))
        {
            return mass.TemporaTitle!;
        }

        if (mass.MassId.StartsWith("sancti:01-01", StringComparison.Ordinal)
            || mass.MassId.StartsWith("sancti:01-06", StringComparison.Ordinal))
        {
            return $"{date.Day} de {Months[date.Month - 1]}";
        }

        return "Féria";
    }

    /// <summary>"1.ª classe", "2.ª classe"…</summary>
    public static string RankLabel(int rank) => $"{rank}.ª classe";
}
