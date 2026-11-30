namespace Scriptorium.Infrastructure.Calendar1962;

/// <summary>Configuração do serviço interno Calendario1962 (seção "Calendario1962" do appsettings).</summary>
public sealed class Calendario1962Options
{
    public const string SectionName = "Calendario1962";

    /// <summary>Endereço do serviço na rede do Docker Compose.</summary>
    public string BaseUrl { get; set; } = "http://calendario-1962:8080";

    public int TimeoutSeconds { get; set; } = 15;
}
