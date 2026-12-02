# client/Dockerfile

# --- stage 1: build React app ---

    FROM node:22.23.4 AS build

    # set working directory
    WORKDIR /client
    
    # add /client/node_modules/.bin to $PATH
    ENV PATH=/client/node_modules/.bin:$PATH
    
    # install app dependencies
    COPY package.json .
    COPY yarn.lock .
    COPY public ./public
    COPY src ./src
    # COPY backend ./backend
    # OIDC client credentials (REACT_APP_*), baked in at build time
    COPY .env .env
    
    RUN yarn config set network-timeout 600000 -g \
    && yarn install --frozen-lockfile
    
    # create the production build
    RUN yarn build
    
    
    # --- stage 2: serve production app with Nginx ---
    
    FROM nginx:1.30.6-alpine
    
    # replace default Nginx configuration with ours
    RUN rm -f /etc/nginx/conf.d/default.conf
    COPY nginx.conf /etc/nginx/conf.d/default.conf
    
    # copy the React production build from stage 1
    COPY --from=build /client/build /usr/share/nginx/html
    
    # ensure runtime config directory exists
    RUN mkdir -p /usr/share/nginx/html/config
    
    EXPOSE 80

    HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
        CMD wget -q --spider http://127.0.0.1/health || exit 1