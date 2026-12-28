using ConferenceAI.ApplicationBase.Exceptions;
using ConferenceAI.Core.Application.AIProcessing.Interfaces;
using ConferenceAI.Core.Application.AIProcessing.Models;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.ComponentModel;
using System.Diagnostics;

namespace ConferenceAI.Core.Infrastructure.PdfProcessing;

public sealed class TesseractPdfOcrService : IPdfOcrService
{
    private readonly PdfOcrOptions _options;
    private readonly ILogger<TesseractPdfOcrService> _logger;

    public TesseractPdfOcrService(
        IOptions<PdfOcrOptions> options,
        ILogger<TesseractPdfOcrService> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task<IReadOnlyList<PdfPageText>> ExtractPagesAsync(
        Stream pdfStream,
        IReadOnlyCollection<int> pageNumbers,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(pdfStream);
        ArgumentNullException.ThrowIfNull(pageNumbers);

        var targetPages = pageNumbers
            .Distinct()
            .Order()
            .ToList();

        if (targetPages.Count == 0)
        {
            return [];
        }

        if (targetPages.Any(page => page <= 0))
        {
            throw new ArgumentOutOfRangeException(
                nameof(pageNumbers),
                "Số trang OCR phải lớn hơn 0.");
        }

        if (targetPages.Count > _options.MaxPages)
        {
            throw new UserFriendlyException(
                $"PDF scan có {targetPages.Count} trang cần OCR, vượt giới hạn tối đa {_options.MaxPages} trang.",
                "PDF_OCR_TOO_MANY_PAGES",
                422);
        }

        var tempDir = Path.Combine(
            Path.GetTempPath(),
            $"conferenceai-ocr-{Guid.NewGuid():N}");

        Directory.CreateDirectory(tempDir);

        try
        {
            var inputPdfPath = Path.Combine(tempDir, "input.pdf");
            if (pdfStream.CanSeek)
            {
                pdfStream.Position = 0;
            }

            await using (var output = new FileStream(
                inputPdfPath,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                bufferSize: 81920,
                FileOptions.Asynchronous))
            {
                await pdfStream.CopyToAsync(output, cancellationToken);
            }

            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(
                cancellationToken);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(_options.TimeoutSeconds));

            var results = new List<PdfPageText>();
            _logger.LogInformation(
                "Starting OCR for {PageCount} PDF pages (lang={Languages}, dpi={Dpi}).",
                targetPages.Count,
                _options.Languages,
                _options.Dpi);

            foreach (var pageNumber in targetPages)
            {
                var imagePrefix = Path.Combine(tempDir, $"page-{pageNumber}");
                var imagePath = imagePrefix + ".png";

                try
                {
                    await RunProcessAsync(
                        _options.PdfToPpmPath,
                        [
                            "-png",
                            "-r", _options.Dpi.ToString(),
                            "-f", pageNumber.ToString(),
                            "-l", pageNumber.ToString(),
                            "-singlefile",
                            inputPdfPath,
                            imagePrefix
                        ],
                        cancellationToken,
                        timeoutCts.Token);

                    if (!File.Exists(imagePath))
                    {
                        continue;
                    }

                    var text = (await RunProcessAsync(
                        _options.TesseractPath,
                        [
                            imagePath,
                            "stdout",
                            "-l", _options.Languages,
                            "--psm", "6"
                        ],
                        cancellationToken,
                        timeoutCts.Token)).Trim();

                    if (!string.IsNullOrWhiteSpace(text))
                    {
                        results.Add(new PdfPageText(pageNumber, text));
                    }
                }
                finally
                {
                    TryDeleteFile(imagePath);
                }
            }

            return results;
        }
        finally
        {
            TryDeleteDirectory(tempDir);
        }
    }

    private static async Task<string> RunProcessAsync(
        string fileName,
        IReadOnlyList<string> arguments,
        CancellationToken callerToken,
        CancellationToken linkedToken)
    {
        var startInfo = new ProcessStartInfo
        {
            FileName = fileName,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true
        };

        foreach (var argument in arguments)
        {
            startInfo.ArgumentList.Add(argument);
        }

        using var process = new Process { StartInfo = startInfo };

        try
        {
            process.Start();
        }
        catch (Exception ex) when (ex is Win32Exception or FileNotFoundException)
        {
            throw new UserFriendlyException(
                "Chưa cài đặt công cụ OCR (pdftoppm/tesseract) trên máy chủ để đọc PDF scan.",
                "OCR_UNAVAILABLE",
                503);
        }

        var stdoutTask = process.StandardOutput.ReadToEndAsync(linkedToken);
        var stderrTask = process.StandardError.ReadToEndAsync(linkedToken);

        try
        {
            await process.WaitForExitAsync(linkedToken);
        }
        catch (OperationCanceledException) when (!callerToken.IsCancellationRequested)
        {
            TryKill(process);
            throw new UserFriendlyException(
                "Quá thời gian xử lý OCR cho tài liệu PDF.",
                "PDF_OCR_TIMEOUT",
                504);
        }
        catch
        {
            TryKill(process);
            throw;
        }

        var stdout = await stdoutTask;
        var stderr = await stderrTask;

        if (process.ExitCode != 0)
        {
            throw new UserFriendlyException(
                $"Công cụ OCR trả lỗi (mã {process.ExitCode}): {Limit(stderr.Trim(), 300)}",
                "PDF_OCR_FAILED",
                422);
        }

        return stdout;
    }

    private static void TryKill(Process process)
    {
        try
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
            }
        }
        catch
        {
            // Bỏ qua lỗi khi tiến trình đã thoát.
        }
    }

    private static void TryDeleteFile(string path)
    {
        try
        {
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
        catch
        {
            // Bỏ qua lỗi dọn file tạm.
        }
    }

    private static void TryDeleteDirectory(string path)
    {
        try
        {
            if (Directory.Exists(path))
            {
                Directory.Delete(path, recursive: true);
            }
        }
        catch
        {
            // Bỏ qua lỗi dọn thư mục tạm.
        }
    }

    private static string Limit(string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];
}
