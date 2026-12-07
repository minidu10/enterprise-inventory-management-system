FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Optional demo-server settings, read by Vite at build time (see LoginPage.tsx).
ARG VITE_SHOW_DEMO_LOGINS=false
ARG VITE_DEMO_USER_PASSWORD=
ARG VITE_DEMO_ADMIN_PASSWORD=
RUN npm run build

FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
