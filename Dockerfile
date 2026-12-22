FROM node:24-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY . .
RUN mkdir data && chown node data
USER node
CMD ["sh", "-c", "node src/seed.js && node src/server.js"]
