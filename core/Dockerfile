# core/Dockerfile
# Java Spring Boot 服务镜像

FROM maven:3.9-eclipse-temurin-17 AS builder

WORKDIR /app

# 复制 pom.xml
COPY pom.xml .

# 下载依赖（利用缓存）
RUN mvn dependency:go-offline -B

# 复制源代码
COPY src ./src

# 构建 JAR
RUN mvn package -DskipTests

# 生产镜像
FROM eclipse-temurin:17-jre-alpine

WORKDIR /app

# 从构建阶段复制 JAR
COPY --from=builder /app/target/*.jar app.jar

EXPOSE 8081

# JVM 参数优化
ENTRYPOINT ["java", "-Xms256m", "-Xmx512m", "-jar", "app.jar"]
