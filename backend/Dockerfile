# Kitchen: has all the tools (Maven) and cooks the program. Its tests run here too.
# It cooks once, on the builder's own processor, because a jar runs on any.
FROM --platform=$BUILDPLATFORM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY backend/pom.xml backend/
# Libraries first: Docker remembers this step, so changing our code does not download them again.
RUN mvn -q -f backend/pom.xml dependency:go-offline
COPY backend/src backend/src
COPY database database
RUN mvn -q -f backend/pom.xml package

# Plate: only the finished program and Java to run it. No tools, so it is small and safer.
FROM eclipse-temurin:21-jre
COPY --from=build /src/backend/target/callnine-1.0.jar /app.jar
# An ordinary user, not the all-powerful root.
USER 10001
ENTRYPOINT ["java","-jar","/app.jar"]
