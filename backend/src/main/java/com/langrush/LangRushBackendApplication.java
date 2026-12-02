package com.langrush;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class LangRushBackendApplication {

    public static void main(String[] args) {
        SpringApplication.run(LangRushBackendApplication.class, args);
    }
}