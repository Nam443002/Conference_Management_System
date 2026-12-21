using ConferenceAI.Constants.Papers;
using ConferenceAI.Core.Application.Papers.DTOs;

namespace ConferenceAI.Core.Application.Papers.Services;

public interface IPaperService
{
    Task<IReadOnlyList<PaperDto>> GetPapersAsync(
        Guid? conferenceId = null,
        PaperStatus? status = null,
        string? search = null,
        CancellationToken ct = default);

    Task<PaperDto> GetPaperByIdAsync(Guid id, CancellationToken ct = default);

    Task<PaperDto> SubmitPaperAsync(CreatePaperDto dto, CancellationToken ct = default);

    Task<PaperDto> SubmitDraftPaperAsync(Guid id, CancellationToken ct = default);

    Task<PaperDto> UpdatePaperAsync(Guid id, UpdatePaperDto dto, CancellationToken ct = default);

    Task<PaperDto> AddPaperVersionAsync(Guid id, AddPaperVersionDto dto, CancellationToken ct = default);

    Task<PaperDto> WithdrawPaperAsync(Guid id, CancellationToken ct = default);

    Task<PaperDto> UpdateAiAnalysisAsync(Guid id, UpdatePaperAiDto dto, CancellationToken ct = default);

    Task<PaperDto> MakeDecisionAsync(Guid id, MakeDecisionDto dto, CancellationToken ct = default);

    Task<PaperDto> PublishDecisionAsync(Guid id, CancellationToken ct = default);
}
