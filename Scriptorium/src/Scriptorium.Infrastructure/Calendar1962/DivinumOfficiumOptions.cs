namespace Scriptorium.Infrastructure.Calendar1962;

/// <summary>Serviço interno divinum-officium (ver DivinumOfficium/README.md na raiz do repositório).</summary>
public sealed class DivinumOfficiumOptions
{
    public const string SectionName = "DivinumOfficium";

    /// <summary>Endereço do serviço na rede do Docker Compose.</summary>
    public string BaseUrl { get; set; } = "http://divinum-officium:8080";

    public int TimeoutSeconds { get; set; } = 30;
}
