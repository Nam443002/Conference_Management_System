#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BE_DIR="$ROOT_DIR/BE"
RESULTS_DIR="$BE_DIR/TestResults"
REPORT_DIR="$ROOT_DIR/coverage-report"

rm -rf "$RESULTS_DIR" "$REPORT_DIR"

cd "$BE_DIR"
dotnet tool restore
dotnet test HuceConference.sln \
  --configuration Release \
  --logger "console;verbosity=minimal" \
  --collect:"XPlat Code Coverage" \
  --results-directory "$RESULTS_DIR"

dotnet tool run reportgenerator \
  "-reports:$RESULTS_DIR/**/coverage.cobertura.xml" \
  "-targetdir:$REPORT_DIR" \
  "-reporttypes:Html;TextSummary;Cobertura" \
  "-classfilters:-*.Migrations.*;-*.DatabaseSeeder;-Program;-*.DTOs.*"

echo ""
echo "Coverage report generated at: $REPORT_DIR"
cat "$REPORT_DIR/Summary.txt"

