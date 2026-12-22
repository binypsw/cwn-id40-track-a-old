# Playwright E2E runner for SiteGate (track A / problem 7). Build context = hw/test/e2e
FROM mcr.microsoft.com/playwright:v1.49.1-jammy
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg gifsicle && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
# sources (tests, lib, config, scripts) are bind-mounted at run time, see docker-compose.e2e.yml
ENV BASE_URL=http://host.docker.internal:3440
CMD ["npx", "playwright", "test"]
