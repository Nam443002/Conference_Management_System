$ErrorActionPreference = "Stop"

$RootDir = Resolve-Path (Join-Path $PSScriptRoot "..")
$BeDir = Join-Path $RootDir "BE"
$ResultsDir = Join-Path $BeDir "TestResults"
$ReportDir = Join-Path $RootDir "coverage-report"

if (Test-Path $ResultsDir) { Remove-Item -Recurse -Force $ResultsDir }
if (Test-Path $ReportDir) { Remove-Item -Recurse -Force $ReportDir }

Push-Location $BeDir
try {
    dotnet tool restore
    dotnet test HuceConference.sln `
        --configuration Release `
        --logger "console;verbosity=minimal" `
        --collect:"XPlat Code Coverage" `
        --results-directory $ResultsDir

    dotnet tool run reportgenerator `
        "-reports:$ResultsDir/**/coverage.cobertura.xml" `
        "-targetdir:$ReportDir" `
        "-reporttypes:Html;TextSummary;Cobertura" `
        "-classfilters:-*.Migrations.*;-*.DatabaseSeeder;-Program;-*.DTOs.*"
}
finally {
    Pop-Location
}

Write-Host "`nCoverage report generated at: $ReportDir"
Get-Content (Join-Path $ReportDir "Summary.txt")

