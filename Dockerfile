# Use a lightweight Node.js base image
FROM node:18-alpine

# Install wget utility
RUN apk add --no-cache wget

# Set the working directory inside the container
WORKDIR /app

# Download the server.js script from your GitHub repository
RUN wget https://raw.githubusercontent.com/jjjm03299-wq/ubiquitous-octo-guacamole/refs/heads/main/server.js -O server.js

# Initialize package.json and install required Baileys dependencies
RUN npm init -y && \
    npm install @whiskeysockets/baileys pino

# Set default environment variable for the port
ENV PORT=3000

# Expose the application port dynamically
EXPOSE ${PORT}

# Command to run the application
CMD ["node", "server.js"]
