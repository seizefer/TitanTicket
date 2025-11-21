// core/src/main/java/com/titanticket/TitanTicketApplication.java
// Spring Boot 应用主入口

package com.titanticket;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.transaction.annotation.EnableTransactionManagement;

@SpringBootApplication
@EnableTransactionManagement
@EnableScheduling
@MapperScan("com.titanticket.mapper")
public class TitanTicketApplication {
    public static void main(String[] args) {
        SpringApplication.run(TitanTicketApplication.class, args);
    }
}
