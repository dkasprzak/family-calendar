FROM node:24-alpine AS web
WORKDIR /web
COPY src/FamilyCalendar.Web/package.json src/FamilyCalendar.Web/package-lock.json ./
RUN npm ci
COPY src/FamilyCalendar.Web/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /repo
COPY Directory.Build.props ./
COPY src/FamilyCalendar.Api/FamilyCalendar.Api.csproj src/FamilyCalendar.Api/
RUN dotnet restore src/FamilyCalendar.Api
COPY src/FamilyCalendar.Api/ src/FamilyCalendar.Api/
RUN dotnet publish src/FamilyCalendar.Api --no-restore -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=api /out ./
COPY --from=web /web/dist ./wwwroot
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "FamilyCalendar.Api.dll"]
