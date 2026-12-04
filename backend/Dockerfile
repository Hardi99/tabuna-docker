FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./

FROM base AS dev
RUN npm install
COPY . .
USER node
CMD ["npm", "run", "dev"]
EXPOSE 3000

FROM base AS prod
RUN npm install --omit=dev
COPY . .
USER node
CMD ["node", "src/index.js"]
EXPOSE 3000