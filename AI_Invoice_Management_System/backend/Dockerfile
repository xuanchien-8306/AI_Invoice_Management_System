# AI_Invoice_Management_System - Backend Dockerfile (Placeholder for implementation phase)
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app

# Build steps will be finalized once Gradle wrapper and source code are implemented.
COPY build.gradle settings.gradle ./
COPY src ./src

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
EXPOSE 8080

# Entrypoint will be enabled after application packaging is configured.
# COPY --from=build /app/build/libs/*.jar app.jar
# ENTRYPOINT ["java", "-jar", "app.jar"]
