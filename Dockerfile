# ==========================================
# MediAI - Production Docker image
# Node 24 includes the built-in node:sqlite module,
# so no native build toolchain is required.
# ==========================================

FROM node:24-alpine

WORKDIR /app

# Install only production dependencies first (better layer caching)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy the rest of the application
COPY . .

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080

CMD ["node", "server/server.js"]
