# Generic multi-stage build for any QuickBite Spring Boot service.
# Build arg SERVICE selects which module to build.
FROM eclipse-temurin:21-jdk AS build
ARG SERVICE
WORKDIR /workspace
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
COPY common-events common-events
COPY ${SERVICE} ${SERVICE}
RUN chmod +x gradlew && ./gradlew :${SERVICE}:bootJar -x test --no-daemon

FROM eclipse-temurin:21-jre AS runtime
ARG SERVICE
WORKDIR /app
COPY --from=build /workspace/${SERVICE}/build/libs/*.jar app.jar
ENTRYPOINT ["java", "-jar", "app.jar"]
