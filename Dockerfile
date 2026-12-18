FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY *.html *.css *.js favicon.svg sitemap.xml ./
COPY server.mjs intake.mjs intelligence.mjs desk.mjs backup-desk.mjs ./
COPY media/ ./media/
USER node
ENV HOSTED=yes PORT=8080 STUDIO_DB=/data/studio.sqlite
EXPOSE 8080
CMD ["node","server.mjs"]



