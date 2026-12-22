# Rehearsal / Playwright runner image (same base as hw/test/e2e). Used for BOTH the dashboard+capture and the fake rented machine (sshd).
FROM mcr.microsoft.com/playwright:v1.49.1-jammy
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg gifsicle openssh-server openssh-client python3 git \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY . .
ENV DASH_STATE_DIR=/app/.state
CMD ["node", "dashboard_server.mjs", "--mock"]
