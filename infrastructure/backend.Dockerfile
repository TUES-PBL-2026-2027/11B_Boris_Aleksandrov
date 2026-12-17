FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY database/migrations database/migrations
COPY backend backend
RUN mvn -B -f backend/pom.xml package
FROM eclipse-temurin:21-jre-alpine
COPY --from=build /src/backend/target/callnine-1.0.0.jar /app.jar
USER 10001
ENTRYPOINT ["java","-jar","/app.jar"]
