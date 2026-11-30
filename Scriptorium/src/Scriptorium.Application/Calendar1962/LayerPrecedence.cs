namespace Scriptorium.Application.Calendar1962;

/// <summary>O que importa do dia no calendário UNIVERSAL para decidir a precedência.</summary>
/// <param name="Rank">Classe (1 a 4).</param>
/// <param name="IsSunday">Domingo.</param>
/// <param name="IsPrivileged">Féria privilegiada, oitava ou vigília (ex.: férias da Quaresma e de 17 a 24/12,
/// oitava do Natal): num empate de classe, ganha da festa própria.</param>
public sealed record UniversalDay(int Rank, bool IsSunday, bool IsPrivileged);

/// <summary>Festa própria de uma camada num dia: se prevalece sobre o universal ou se fica impedida.</summary>
public sealed record LayerOutcome(LayerFeast Feast, bool Prevails, DateOnly? TransferredFrom);

/// <summary>
/// Precedência entre uma festa própria (Brasil/FSSPX) e o dia do calendário
/// universal, segundo as rubricas de 1960, de forma simplificada:
///
/// <list type="bullet">
/// <item>classes diferentes: vence a de classe mais alta (número menor);</item>
/// <item>empate: vence o universal se for de 1.ª classe, domingo ou féria/oitava/vigília
///   privilegiada; senão vence a festa própria (o próprio tem precedência sobre o
///   universal da mesma classe);</item>
/// <item>festa própria de 1.ª classe impedida é TRANSFERIDA para o primeiro dia
///   seguinte de 3.ª ou 4.ª classe em que nenhuma outra festa da mesma camada
///   prevaleça (ex.: Guadalupe 12/12/2027, domingo do Advento → 13/12; Sete Dores
///   19/03/2027, São José → 20/03). As de 2.ª e 3.ª classe impedidas ficam só
///   registradas como impedidas.</item>
/// </list>
///
/// Validada contra o Ordo em todos os dias de 2026 a 2030 (teste
/// LayerPrecedenceTests, fixture precedencia-ordo-2026-2030.json).
/// </summary>
public static class LayerPrecedence
{
    /// <summary>Quantos dias para frente uma festa de 1.ª classe impedida pode ser transferida.</summary>
    public const int TransferWindowDays = 10;

    public static bool Prevails(int feastRank, UniversalDay universal) =>
        feastRank < universal.Rank
        || (feastRank == universal.Rank && universal.Rank > 1 && !universal.IsSunday && !universal.IsPrivileged);

    public static IEnumerable<LayerFeast> OnBaseDate(IEnumerable<LayerFeast> feasts, DateOnly date) =>
        feasts.Where(feast => feast.BaseDate(date.Year) == date);

    /// <summary>
    /// A festa própria da camada que vale em <paramref name="date"/> (Prevails = true),
    /// ou a impedida do dia (Prevails = false), ou null se a camada não tem nada nele.
    /// </summary>
    public static LayerOutcome? Resolve(IReadOnlyList<LayerFeast> layerFeasts, DateOnly date, Func<DateOnly, UniversalDay> universalFor)
    {
        var universal = universalFor(date);
        var outcomes = new List<LayerOutcome>();

        foreach (var feast in OnBaseDate(layerFeasts, date))
        {
            outcomes.Add(new LayerOutcome(feast, Prevails(feast.Rank, universal), TransferredFrom: null));
        }

        foreach (var (feast, from) in TransferredInto(layerFeasts, date, universalFor))
        {
            outcomes.Add(new LayerOutcome(feast, Prevails: true, TransferredFrom: from));
        }

        // Uma festa de 1.ª classe impedida HOJE será transferida — não aparece hoje
        // como "impedida", aparece no dia de destino.
        outcomes.RemoveAll(outcome => !outcome.Prevails && outcome.Feast.Rank == 1
                                      && FirstFreeDay(layerFeasts, date, universalFor) is not null);

        return outcomes
            .OrderByDescending(outcome => outcome.Prevails)
            .ThenBy(outcome => outcome.Feast.Rank)
            .FirstOrDefault();
    }

    /// <summary>Datas de cujo ano/janela o cálculo de <paramref name="date"/> pode precisar (para pré-carregar o universal).</summary>
    public static IEnumerable<DateOnly> DatesNeeded(IEnumerable<LayerFeast> feasts, DateOnly date)
    {
        yield return date;
        var firstClass = feasts.Where(feast => feast.Rank == 1).ToList();
        for (var back = 1; back <= TransferWindowDays; back++)
        {
            var origin = date.AddDays(-back);
            if (OnBaseDate(firstClass, origin).Any())
            {
                for (var d = origin; d < date; d = d.AddDays(1))
                {
                    yield return d;
                }
            }
        }

        if (OnBaseDate(firstClass, date).Any())
        {
            for (var ahead = 1; ahead <= TransferWindowDays; ahead++)
            {
                yield return date.AddDays(ahead);
            }
        }
    }

    private static IEnumerable<(LayerFeast Feast, DateOnly From)> TransferredInto(
        IReadOnlyList<LayerFeast> layerFeasts, DateOnly date, Func<DateOnly, UniversalDay> universalFor)
    {
        for (var back = 1; back <= TransferWindowDays; back++)
        {
            var origin = date.AddDays(-back);
            foreach (var feast in OnBaseDate(layerFeasts, origin).Where(feast => feast.Rank == 1))
            {
                if (!Prevails(feast.Rank, universalFor(origin)) && FirstFreeDay(layerFeasts, origin, universalFor) == date)
                {
                    yield return (feast, origin);
                }
            }
        }
    }

    private static DateOnly? FirstFreeDay(IReadOnlyList<LayerFeast> layerFeasts, DateOnly from, Func<DateOnly, UniversalDay> universalFor)
    {
        for (var ahead = 1; ahead <= TransferWindowDays; ahead++)
        {
            var candidate = from.AddDays(ahead);
            var universal = universalFor(candidate);
            if (universal.Rank >= 3 && !OnBaseDate(layerFeasts, candidate).Any(other => Prevails(other.Rank, universal)))
            {
                return candidate;
            }
        }

        return null;
    }
}
