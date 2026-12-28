FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy solution and project files for restore caching
COPY HuceConference.sln Directory.Build.props ./
COPY Library/ConferenceAI.ApplicationBase/ConferenceAI.ApplicationBase.csproj Library/ConferenceAI.ApplicationBase/
COPY Library/ConferenceAI.EntitiesBase/ConferenceAI.EntitiesBase.csproj Library/ConferenceAI.EntitiesBase/
COPY Library/ConferenceAI.InfrastructureBase/ConferenceAI.InfrastructureBase.csproj Library/ConferenceAI.InfrastructureBase/
COPY Library/ConferenceAI.Utilities/ConferenceAI.Utilities.csproj Library/ConferenceAI.Utilities/
COPY Library/ConferenceAI.WebAPIBase/ConferenceAI.WebAPIBase.csproj Library/ConferenceAI.WebAPIBase/
COPY Services/Core/ConferenceAI.Core.API/ConferenceAI.Core.API.csproj Services/Core/ConferenceAI.Core.API/
COPY Services/Core/ConferenceAI.Core.Application/ConferenceAI.Core.Application.csproj Services/Core/ConferenceAI.Core.Application/
COPY Services/Core/ConferenceAI.Core.Domain/ConferenceAI.Core.Domain.csproj Services/Core/ConferenceAI.Core.Domain/
COPY Services/Core/ConferenceAI.Core.Infrastructure/ConferenceAI.Core.Infrastructure.csproj Services/Core/ConferenceAI.Core.Infrastructure/
COPY Services/Shared/ConferenceAI.Constants/ConferenceAI.Constants.csproj Services/Shared/ConferenceAI.Constants/

# Restore only production projects (exclude test projects)
RUN dotnet restore Services/Core/ConferenceAI.Core.API/ConferenceAI.Core.API.csproj

# Copy everything and build
COPY . .
RUN dotnet publish Services/Core/ConferenceAI.Core.API/ConferenceAI.Core.API.csproj \
    --configuration Release \
    --output /app/publish \
    --no-restore

# --- Runtime stage ---
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    poppler-utils \
    tesseract-ocr \
    tesseract-ocr-vie \
    tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /app/storage/uploads

COPY --from=build /app/publish .

EXPOSE 8080
ENTRYPOINT ["dotnet", "ConferenceAI.Core.API.dll"]
