# Gradle-built Spring Boot backend (PostgreSQL only; no Firebase)
FROM eclipse-temurin:17-jdk-alpine AS builder

WORKDIR /app

COPY gradlew ./
COPY gradle ./gradle
COPY build.gradle settings.gradle ./
COPY src ./src

RUN chmod +x ./gradlew && ./gradlew clean bootJar -x test

FROM eclipse-temurin:17-jre-alpine

WORKDIR /app

COPY --from=builder /app/build/libs/*.jar app.jar

EXPOSE 3030

ENTRYPOINT ["java", "-jar", "app.jar"]

