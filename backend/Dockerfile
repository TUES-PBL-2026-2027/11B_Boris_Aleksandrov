# Built once on the builder's own processor: a jar runs on any.
FROM --platform=$BUILDPLATFORM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY backend/pom.xml backend/
RUN mvn -q -f backend/pom.xml dependency:go-offline
COPY backend/src backend/src
COPY database database
RUN mvn -q -f backend/pom.xml package
FROM eclipse-temurin:21-jre
COPY --from=build /src/backend/target/callnine-1.0.jar /app.jar
USER 10001
ENTRYPOINT ["java","-jar","/app.jar"]
